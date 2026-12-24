// Paso 1 — Datos: calendario + momios desde The Odds API, con cadencia adaptativa para cuidar créditos.
import { LEAGUES as LEAGUE_IDS, ODDS_SPORT_KEY } from "@/lib/catalog";
import { fetchEventBtts, fetchOdds, flattenQuotes, type FlatQuote, type Quota } from "@/lib/providers/oddsApi";
import { env } from "@/lib/env";
import { findMatch, matchSlug, teamIndex, type Db } from "./db";

// Solo las ligas con fuente de momios configurada.
const LEAGUES = LEAGUE_IDS.flatMap((id) => {
  const sportKey = ODDS_SPORT_KEY[id];
  return sportKey ? [{ id, sportKey, soccer: true }] : [];
});

const H = 3600_000;

/** ¿Toca consultar momios? Cada 3 h en general; cada 30 min si hay partido en los próximos 90 min (para capturar el cierre). */
export function oddsDue(lastCheck: Date | null, nextKickoff: Date | null, now: Date): boolean {
  if (!lastCheck) return true;
  const age = now.getTime() - lastCheck.getTime();
  if (nextKickoff && nextKickoff.getTime() - now.getTime() < 1.5 * H && nextKickoff > now) return age >= 25 * 60_000;
  return age >= 3 * H - 5 * 60_000;
}

export async function ingestOdds(db: Db, now = new Date(), force = false) {
  if (!env.oddsApiKey()) return { skipped: true, reason: "ODDS_API_KEY no configurada" };
  const summary: Record<string, unknown> = {};
  const unknownTeams = new Set<string>();
  let quota: Quota | null = null;

  for (const L of LEAGUES) {
    const { data: upcoming } = await db
      .from("matches")
      .select("kickoff, odds_checked_at")
      .eq("league_id", L.id)
      .eq("status", "scheduled")
      .gte("kickoff", now.toISOString())
      .order("kickoff")
      .limit(1);
    const { data: last } = await db
      .from("matches")
      .select("odds_checked_at")
      .eq("league_id", L.id)
      .not("odds_checked_at", "is", null)
      .order("odds_checked_at", { ascending: false })
      .limit(1);
    const lastCheck = last?.[0]?.odds_checked_at ? new Date(last[0].odds_checked_at) : null;
    const nextKick = upcoming?.[0]?.kickoff ? new Date(upcoming[0].kickoff) : null;
    if (!force && !oddsDue(lastCheck, nextKick, now)) {
      summary[L.id] = "al día";
      continue;
    }

    const teams = await teamIndex(db, L.id);
    const res = await fetchOdds(L.sportKey, L.soccer);
    quota = res.quota;
    let matchesUpserted = 0, inserted = 0, bttsCalls = 0;

    for (const ev of res.data) {
      const home = teams.resolve(ev.home_team), away = teams.resolve(ev.away_team);
      if (!home || !away) {
        if (!home) unknownTeams.add(`${L.id}:${ev.home_team}`);
        if (!away) unknownTeams.add(`${L.id}:${ev.away_team}`);
        continue;
      }
      const kickoff = new Date(ev.commence_time);
      if (kickoff.getTime() - now.getTime() > 8 * 24 * H) continue; // solo próximos 8 días

      // Upsert del partido: por id del proveedor o reconciliando con uno existente
      let matchId: number | null = null;
      const { data: byEvent } = await db.from("matches").select("id, btts_checked_at").eq("odds_event_id", ev.id).maybeSingle();
      let bttsChecked: string | null = byEvent?.btts_checked_at ?? null;
      if (byEvent) {
        matchId = byEvent.id;
        await db.from("matches").update({ kickoff: kickoff.toISOString(), odds_checked_at: now.toISOString() }).eq("id", matchId);
      } else {
        const existing = await findMatch(db, L.id, home.id, away.id, kickoff);
        if (existing) {
          matchId = existing.id;
          await db.from("matches").update({ odds_event_id: ev.id, kickoff: kickoff.toISOString(), odds_checked_at: now.toISOString() }).eq("id", matchId);
        } else {
          const { data: created, error } = await db
            .from("matches")
            .insert({
              league_id: L.id,
              kickoff: kickoff.toISOString(),
              home_team_id: home.id,
              away_team_id: away.id,
              odds_event_id: ev.id,
              slug: matchSlug(home.slug, away.slug, kickoff, L.id),
              odds_checked_at: now.toISOString(),
            })
            .select("id")
            .single();
          if (error) throw error;
          matchId = created.id;
          bttsChecked = null;
        }
      }
      matchesUpserted++;

      let quotes: FlatQuote[] = flattenQuotes(ev, now);
      // BTTS: mercado adicional, 1 llamada por evento. Solo dentro de 48 h y con cadencia propia.
      const hoursToKick = (kickoff.getTime() - now.getTime()) / H;
      const bttsAge = bttsChecked ? (now.getTime() - new Date(bttsChecked).getTime()) / H : Infinity;
      if (L.soccer && hoursToKick > 0 && hoursToKick < 48 && (bttsAge > 6 || (hoursToKick < 1.5 && bttsAge > 0.4))) {
        try {
          const b = await fetchEventBtts(L.sportKey, ev.id);
          quota = b.quota;
          quotes = quotes.concat(flattenQuotes(b.data, now));
          bttsCalls++;
          await db.from("matches").update({ btts_checked_at: now.toISOString() }).eq("id", matchId);
        } catch (e) {
          summary[`btts_error_${ev.id}`] = e instanceof Error ? e.message : String(e);
        }
      }
      inserted += await insertChangedSnapshots(db, matchId!, quotes, now);
    }
    summary[L.id] = { events: res.data.length, matchesUpserted, snapshotsInserted: inserted, bttsCalls };
  }

  return { ...summary, quota, unknownTeams: [...unknownTeams] };
}

/** Inserta solo los momios que cambiaron respecto al último registro (mantiene la tabla ligera). */
export async function insertChangedSnapshots(db: Db, matchId: number, quotes: FlatQuote[], now: Date): Promise<number> {
  if (!quotes.length) return 0;
  const { data: prev } = await db
    .from("odds_snapshots")
    .select("bookmaker, market, selection, price, captured_at")
    .eq("match_id", matchId)
    .order("captured_at", { ascending: false })
    .limit(2000);
  const latest = new Map<string, number>();
  for (const p of prev ?? []) {
    const k = `${p.bookmaker}|${p.market}|${p.selection}`;
    if (!latest.has(k)) latest.set(k, Number(p.price));
  }
  const rows = quotes
    .filter((q) => latest.get(`${q.book}|${q.market}|${q.selection}`) !== q.price)
    .map((q) => ({ match_id: matchId, bookmaker: q.book, market: q.market, selection: q.selection, price: q.price, captured_at: now.toISOString() }));
  if (!rows.length) return 0;
  const { error } = await db.from("odds_snapshots").insert(rows);
  if (error) throw error;
  return rows.length;
}
