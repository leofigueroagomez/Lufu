// Precarga histórico (entrena el modelo) y genera el backtest del Apertura 2026 / temporada NFL 2026.
// Uso: npx tsx scripts/backfill.ts [--since 2023-07-01] [--backtest-from 2026-07-01] [--no-backtest]
//
// Honestidad del backtest:
//  - Solo ML: las fuentes abiertas traen momios de cierre 1X2 (Liga MX) y moneyline (NFL); no traen Over 2.5 ni BTTS.
//  - Se "apuesta" al momio promedio de cierre: es el escenario más difícil (el cierre es el precio más eficiente).
//  - Cada partido se predice solo con datos anteriores a su fecha (walk-forward). Sin mirar el futuro.
//  - Se guarda como source='backtest' y NO se muestra al público salvo que se active en /admin.
import "./_env";
import { adminDb } from "@/lib/supabase/admin";
import { cdmxDate, matchSlug, seedTeams, teamIndex, getSetting, type Db } from "@/lib/pipeline/db";
import { loadLigaMxHistory, loadNflHistory } from "@/lib/providers/historical";
import { fitDixonColes, predictMatch, type MatchResult } from "@/lib/model/dixonColes";
import { fitElo, predictNfl, type NflGame } from "@/lib/model/elo";
import { buildCandidates, DEFAULT_RANKING, rankDay, type Candidate } from "@/lib/model/ranking";
import { profitUnits, settle } from "@/lib/model/odds";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};
const since = new Date(arg("since", "2023-07-01"));
const btFrom = new Date(arg("backtest-from", "2026-07-01"));
const doBacktest = !process.argv.includes("--no-backtest");

async function chunked<T>(rows: T[], size: number, fn: (c: T[]) => Promise<void>) {
  for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size));
}

async function upsertMatches(db: Db, rows: Array<Record<string, unknown>>) {
  const ids = new Map<string, number>();
  await chunked(rows, 500, async (c) => {
    const { data, error } = await db.from("matches").upsert(c, { onConflict: "slug" }).select("id, slug");
    if (error) throw error;
    for (const r of data ?? []) ids.set(r.slug, r.id);
  });
  return ids;
}

async function insertBacktest(db: Db, league: "ligamx" | "nfl", ranked: Array<Candidate & { dayRank: number; isFeatured: boolean }>, results: Map<number, [number, number]>) {
  const rows = ranked.map((r) => {
    const [h, a] = results.get(r.matchId)!;
    const result = league === "nfl" && h === a ? "push" : settle(r.market, r.selection, h, a);
    return {
      match_id: r.matchId, league_id: league, market: r.market, selection: r.selection, source: "backtest",
      pick_date: cdmxDate(r.kickoff), model_prob: +r.modelProb.toFixed(5), market_prob: r.marketProb === null ? null : +r.marketProb.toFixed(5),
      best_price: r.bestPrice, best_book: r.bestBook, implied_prob: +r.impliedProb.toFixed(5), edge: +r.edge.toFixed(5), ev: +r.ev.toFixed(5),
      tier: r.tier, is_featured: r.isFeatured, day_rank: r.dayRank, anomaly_flags: r.anomalyFlags,
      status: "published", published_at: r.kickoff.toISOString(), taken_price: r.bestPrice,
      closing_price: r.bestPrice, clv: null, result, profit_units: +profitUnits(result, r.bestPrice).toFixed(3),
    };
  });
  await chunked(rows, 500, async (c) => {
    const { error } = await db.from("picks").upsert(c, { onConflict: "match_id,market,selection,source" });
    if (error) throw error;
  });
  return rows;
}

function report(label: string, rows: Array<{ result: string; profit_units: number; is_featured: boolean }>) {
  const s = (xs: typeof rows) => {
    const n = xs.length, u = xs.reduce((a, r) => a + r.profit_units, 0), w = xs.filter((r) => r.result === "win").length;
    return `${n} picks · acierto ${n ? ((w / n) * 100).toFixed(1) : "—"}% · ${u >= 0 ? "+" : ""}${u.toFixed(2)}u · ROI ${n ? ((u / n) * 100).toFixed(1) : "—"}%`;
  };
  console.log(`  ${label} — todos: ${s(rows)}`);
  console.log(`  ${label} — destacados: ${s(rows.filter((r) => r.is_featured))}`);
}

async function ligaMx(db: Db, blend: number) {
  console.log("Liga MX: descargando football-data.co.uk…");
  const teams = await teamIndex(db, "ligamx");
  const all = (await loadLigaMxHistory()).filter((r) => r.homeGoals !== null && r.date >= new Date(since.getTime() - 3 * 365 * 86400_000));
  const unknown = new Set<string>();
  const rows = all.flatMap((r) => {
    const h = teams.resolve(r.home), a = teams.resolve(r.away);
    if (!h) unknown.add(r.home);
    if (!a) unknown.add(r.away);
    if (!h || !a) return [];
    return [{ r, h, a }];
  });
  if (unknown.size) console.warn(`  ⚠ equipos sin alias: ${[...unknown].join(", ")}`);
  const toStore = rows.filter((x) => x.r.date >= since);
  const ids = await upsertMatches(db, toStore.map(({ r, h, a }) => ({
    league_id: "ligamx", season: r.season, kickoff: r.date.toISOString(), home_team_id: h.id, away_team_id: a.id,
    home_score: r.homeGoals, away_score: r.awayGoals, status: "final", source_key: r.sourceKey, slug: matchSlug(h.slug, a.slug, r.date),
  })));
  console.log(`  ${ids.size} partidos guardados desde ${since.toISOString().slice(0, 10)}`);
  if (!doBacktest) return;

  // Walk-forward: el modelo de cada fecha usa solo partidos anteriores (ventana de 3 años en memoria)
  const hist: MatchResult[] = rows.map(({ r, h, a }) => ({ home: String(h.id), away: String(a.id), homeGoals: r.homeGoals!, awayGoals: r.awayGoals!, date: r.date }));
  const window = toStore.filter((x) => x.r.date >= btFrom && x.r.closing.some((c) => c.book === "avg_close"));
  const byDay = new Map<string, typeof window>();
  for (const x of window) {
    const d = cdmxDate(x.r.date);
    byDay.set(d, [...(byDay.get(d) ?? []), x]);
  }
  const results = new Map<number, [number, number]>();
  const ranked: Array<Candidate & { dayRank: number; isFeatured: boolean }> = [];
  const snapshots: Array<Record<string, unknown>> = [];
  for (const [day, list] of [...byDay.entries()].sort()) {
    const asOf = new Date(`${day}T06:00:00Z`);
    const params = fitDixonColes(hist, asOf);
    const cands: Candidate[] = [];
    for (const { r, h, a } of list) {
      const id = ids.get(matchSlug(h.slug, a.slug, r.date))!;
      results.set(id, [r.homeGoals!, r.awayGoals!]);
      const p = predictMatch(params, String(h.id), String(a.id));
      const avg = r.closing.find((c) => c.book === "avg_close")!;
      const at = new Date(r.date.getTime() - 60_000);
      for (const c of r.closing) for (const [sel, price] of [["home", c.home], ["draw", c.draw], ["away", c.away]] as const)
        snapshots.push({ match_id: id, bookmaker: c.book, market: "ml", selection: sel, price, captured_at: at.toISOString(), is_closing: true });
      cands.push(...buildCandidates(id, r.date, { "ml:home": p.home, "ml:draw": p.draw, "ml:away": p.away }, {
        "ml:home": [{ book: "avg_close", price: avg.home, capturedAt: at }],
        "ml:draw": [{ book: "avg_close", price: avg.draw, capturedAt: at }],
        "ml:away": [{ book: "avg_close", price: avg.away, capturedAt: at }],
      }, at, { ...DEFAULT_RANKING, marketBlend: blend }));
    }
    ranked.push(...rankDay(cands, { ...DEFAULT_RANKING, marketBlend: blend }));
  }
  await db.from("odds_snapshots").delete().in("match_id", [...results.keys()]).eq("is_closing", true);
  await chunked(snapshots, 1000, async (c) => { const { error } = await db.from("odds_snapshots").insert(c); if (error) throw error; });
  const saved = await insertBacktest(db, "ligamx", ranked, results);
  console.log(`  Backtest ML Liga MX desde ${btFrom.toISOString().slice(0, 10)} (${byDay.size} fechas):`);
  report("Liga MX ML", saved);
}

async function nfl(db: Db, blend: number) {
  console.log("NFL: descargando nflverse…");
  const teams = await teamIndex(db, "nfl");
  const all = (await loadNflHistory()).filter((r) => r.date >= new Date(since.getTime() - 2 * 365 * 86400_000));
  const rows = all.flatMap((r) => {
    const h = teams.resolve(r.home), a = teams.resolve(r.away);
    return h && a ? [{ r, h, a }] : [];
  });
  const stored = rows.filter((x) => x.r.date >= since);
  const ids = await upsertMatches(db, stored.map(({ r, h, a }) => ({
    league_id: "nfl", season: String(r.season), kickoff: r.date.toISOString(), home_team_id: h.id, away_team_id: a.id,
    home_score: r.homeScore, away_score: r.awayScore, status: r.homeScore === null ? "scheduled" : "final",
    source_key: r.sourceKey, slug: matchSlug(h.slug, a.slug, r.date),
  })));
  console.log(`  ${ids.size} partidos NFL guardados`);
  if (!doBacktest) return;

  const games: NflGame[] = rows.filter((x) => x.r.homeScore !== null).map(({ r, h, a }) => ({
    season: r.season, date: r.date, home: String(h.id), away: String(a.id), homeScore: r.homeScore!, awayScore: r.awayScore!, neutral: r.neutral,
  }));
  const window = stored.filter((x) => x.r.date >= btFrom && x.r.homeScore !== null && x.r.homeMl && x.r.awayMl);
  const results = new Map<number, [number, number]>();
  const byDay = new Map<string, typeof window>();
  for (const x of window) byDay.set(cdmxDate(x.r.date), [...(byDay.get(cdmxDate(x.r.date)) ?? []), x]);
  const ranked: Array<Candidate & { dayRank: number; isFeatured: boolean }> = [];
  for (const [day, list] of [...byDay.entries()].sort()) {
    const params = fitElo(games, new Date(`${day}T06:00:00Z`));
    const cands: Candidate[] = [];
    for (const { r, h, a } of list) {
      const id = ids.get(matchSlug(h.slug, a.slug, r.date))!;
      results.set(id, [r.homeScore!, r.awayScore!]);
      const p = predictNfl(params, String(h.id), String(a.id), r.season, r.neutral);
      const at = new Date(r.date.getTime() - 60_000);
      cands.push(...buildCandidates(id, r.date, { "ml:home": p.home, "ml:away": p.away }, {
        "ml:home": [{ book: "nflverse_close", price: r.homeMl!, capturedAt: at }],
        "ml:away": [{ book: "nflverse_close", price: r.awayMl!, capturedAt: at }],
      }, at, { ...DEFAULT_RANKING, marketBlend: blend }));
    }
    ranked.push(...rankDay(cands, { ...DEFAULT_RANKING, marketBlend: blend }));
  }
  const saved = await insertBacktest(db, "nfl", ranked, results);
  console.log(`  Backtest NFL ML desde ${btFrom.toISOString().slice(0, 10)}:`);
  report("NFL ML", saved);
}

const db = adminDb();
await seedTeams(db);
const blend = Number(await getSetting(db, "market_blend", 0.5));
await ligaMx(db, blend);
await nfl(db, blend);
console.log("\nListo. Revisa /admin → Backtest. Para mostrarlo en /historial activa “Mostrar backtest”.");
