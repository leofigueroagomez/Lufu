// Paso 2 — Modelo: ajusta el motor (1 vez al día por liga), calcula edge y ordena el ranking.
import { LEAGUES, type LeagueId } from "@/lib/catalog";
import { DC_VERSION, fitDixonColes, predictMatch, type DCParams, type MatchResult } from "@/lib/model/dixonColes";
import { buildCandidates, DEFAULT_RANKING, rankDay, type Candidate, type ModelProbs, type PriceQuote } from "@/lib/model/ranking";
import type { Market, Selection } from "@/lib/model/odds";
import { cdmxDate, getSetting, type Db } from "./db";

const DAY = 86_400_000;

interface MatchRow {
  id: number;
  league_id: LeagueId;
  season: string | null;
  kickoff: string;
  home_team_id: number;
  away_team_id: number;
  home_score: number | null;
  away_score: number | null;
  odds_checked_at: string | null;
}

async function finishedMatches(db: Db, league: LeagueId, since: Date): Promise<MatchRow[]> {
  const out: MatchRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("matches")
      .select("id, league_id, season, kickoff, home_team_id, away_team_id, home_score, away_score, odds_checked_at")
      .eq("league_id", league)
      .eq("status", "final")
      .gte("kickoff", since.toISOString())
      .order("kickoff")
      .range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as MatchRow[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Mínimo de partidos para ajustar un modelo confiable (≈ 2 torneos). */
const MIN_MATCHES = 120;

/** Devuelve los parámetros del modelo de hoy (los reutiliza si ya se ajustó hoy). */
export async function getOrFitModel(db: Db, league: LeagueId, now = new Date()): Promise<{ id: number; params: DCParams }> {
  const { data: last } = await db
    .from("model_runs")
    .select("id, params, fitted_at")
    .eq("league_id", league)
    .order("fitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && cdmxDate(new Date(last.fitted_at)) === cdmxDate(now)) return { id: last.id, params: last.params };

  const rows = await finishedMatches(db, league, new Date(now.getTime() - 3 * 365 * DAY));
  if (rows.length < MIN_MATCHES) throw new Error(`histórico insuficiente (${rows.length}/${MIN_MATCHES} partidos)`);
  const data: MatchResult[] = rows.map((r) => ({
    home: String(r.home_team_id), away: String(r.away_team_id),
    homeGoals: r.home_score!, awayGoals: r.away_score!, date: new Date(r.kickoff),
  }));
  const params = fitDixonColes(data, now);
  const { data: run, error } = await db
    .from("model_runs")
    .insert({ league_id: league, version: DC_VERSION, as_of: now.toISOString(), n_matches: params.nMatches, params })
    .select("id")
    .single();
  if (error) throw error;
  return { id: run.id, params };
}

export function probsFor(params: DCParams, homeId: number, awayId: number): ModelProbs {
  const p = predictMatch(params, String(homeId), String(awayId));
  return {
    "ml:home": p.home, "ml:draw": p.draw, "ml:away": p.away,
    "ou25:over": p.over25, "ou25:under": p.under25,
    "btts:yes": p.bttsYes, "btts:no": p.bttsNo,
  };
}

/** Últimos momios por casa/selección para un conjunto de partidos. */
export async function latestQuotes(db: Db, matchIds: number[], before?: Date) {
  const res = new Map<number, Partial<Record<`${Market}:${Selection}`, PriceQuote[]>>>();
  for (let i = 0; i < matchIds.length; i += 50) {
    const chunk = matchIds.slice(i, i + 50);
    let q = db
      .from("odds_snapshots")
      .select("match_id, bookmaker, market, selection, price, captured_at")
      .in("match_id", chunk)
      .order("captured_at", { ascending: false })
      .limit(20000);
    if (before) q = q.lt("captured_at", before.toISOString());
    const { data, error } = await q;
    if (error) throw error;
    const seen = new Set<string>();
    for (const r of data ?? []) {
      const k = `${r.match_id}|${r.bookmaker}|${r.market}|${r.selection}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (!res.has(r.match_id)) res.set(r.match_id, {});
      const m = res.get(r.match_id)!;
      const key = `${r.market}:${r.selection}` as `${Market}:${Selection}`;
      (m[key] ??= []).push({ book: r.bookmaker, price: Number(r.price), capturedAt: new Date(r.captured_at) });
    }
  }
  return res;
}

/** Recalcula los picks candidatos (no congelados) de los próximos 7 días. */
export async function runModel(db: Db, now = new Date()) {
  const blend = Number(await getSetting(db, "market_blend", 0.5));
  const cfg = { ...DEFAULT_RANKING, marketBlend: blend };
  const summary: Record<string, unknown> = {};

  for (const league of LEAGUES) {
    const { data: upcoming, error } = await db
      .from("matches")
      .select("id, league_id, season, kickoff, home_team_id, away_team_id, home_score, away_score, odds_checked_at")
      .eq("league_id", league)
      .eq("status", "scheduled")
      .gt("kickoff", now.toISOString())
      .lt("kickoff", new Date(now.getTime() + 7 * DAY).toISOString());
    if (error) throw error;
    if (!upcoming?.length) { summary[league] = "sin partidos próximos"; continue; }

    let model;
    try {
      model = await getOrFitModel(db, league, now);
    } catch (e) {
      summary[league] = `modelo no disponible: ${e instanceof Error ? e.message : e}`;
      continue;
    }

    const ids = upcoming.map((m) => m.id);
    const quotes = await latestQuotes(db, ids);
    const { data: overrides } = await db.from("model_overrides").select("match_id, market, selection, prob").in("match_id", ids);
    const { data: locked } = await db.from("picks").select("match_id, market, selection").in("match_id", ids).eq("source", "live").neq("status", "candidate");
    const lockedKeys = new Set((locked ?? []).map((p) => `${p.match_id}|${p.market}|${p.selection}`));

    const candidates: Candidate[] = [];
    for (const m of upcoming as MatchRow[]) {
      const probs = probsFor(model.params, m.home_team_id, m.away_team_id);
      for (const o of overrides ?? []) if (o.match_id === m.id) probs[`${o.market}:${o.selection}` as keyof ModelProbs] = Number(o.prob);
      // La frescura del momio = última vez que consultamos (aunque el precio no haya cambiado)
      const q = quotes.get(m.id) ?? {};
      const checked = m.odds_checked_at ? new Date(m.odds_checked_at) : null;
      if (checked) for (const list of Object.values(q)) for (const x of list ?? []) x.capturedAt = checked > x.capturedAt ? checked : x.capturedAt;
      candidates.push(...buildCandidates(m.id, new Date(m.kickoff), probs, q, now, cfg));
    }

    // Agrupa por día CDMX y ordena
    const byDay = new Map<string, Candidate[]>();
    for (const c of candidates) {
      const d = cdmxDate(c.kickoff);
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d)!.push(c);
    }
    let upserts = 0;
    const keep = new Set<string>();
    for (const [day, list] of byDay) {
      for (const r of rankDay(list, cfg)) {
        const key = `${r.matchId}|${r.market}|${r.selection}`;
        keep.add(key);
        if (lockedKeys.has(key)) continue;
        const { error: e } = await db.from("picks").upsert(
          {
            match_id: r.matchId, league_id: league, market: r.market, selection: r.selection, source: "live",
            model_run_id: model.id, pick_date: day,
            model_prob: round(r.modelProb, 5), market_prob: r.marketProb === null ? null : round(r.marketProb, 5),
            best_price: r.bestPrice, best_book: r.bestBook, implied_prob: round(r.impliedProb, 5),
            edge: round(r.edge, 5), ev: round(r.ev, 5), tier: r.tier,
            is_featured: r.isFeatured, day_rank: r.dayRank, anomaly_flags: r.anomalyFlags, status: "candidate",
          },
          { onConflict: "match_id,market,selection,source" },
        );
        if (e) throw e;
        upserts++;
      }
    }
    // Candidatos que perdieron su valor se eliminan (los congelados nunca se tocan)
    const { data: existing } = await db.from("picks").select("id, match_id, market, selection").in("match_id", ids).eq("source", "live").eq("status", "candidate");
    const stale = (existing ?? []).filter((p) => !keep.has(`${p.match_id}|${p.market}|${p.selection}`)).map((p) => p.id);
    if (stale.length) await db.from("picks").delete().in("id", stale);

    summary[league] = { matches: upcoming.length, candidates: candidates.length, upserts, removed: stale.length, modelRun: model.id };
  }
  return summary;
}

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
