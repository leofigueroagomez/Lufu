// Pasos 4–5 — Congelar/publicar picks, capturar momio de cierre (CLV) y liquidar resultados.
import type { LeagueId } from "@/lib/catalog";
import { env } from "@/lib/env";
import { clvOf, profitUnits, settle, type Market, type Selection } from "@/lib/model/odds";
import { fetchScores } from "@/lib/providers/oddsApi";
import { loadLigaMxHistory, loadNflHistory } from "@/lib/providers/historical";
import { cdmxHour, getSetting, teamIndex, type Db } from "./db";
import { latestQuotes } from "./model";

const H = 3600_000;
export const PUBLISH_HOUR_CDMX = 10;

/**
 * Congela los candidatos: a las 10:00 CDMX los partidos de las próximas 30 h, y en cualquier
 * momento los que arrancan en menos de 2 h (partidos que aparecieron tarde).
 * En modo sombra quedan como 'shadow' (registrados con hora, no visibles); en vivo, 'published'.
 */
export async function lockPicks(db: Db, now = new Date()) {
  const mode = await getSetting<string>(db, "publish_mode", "shadow");
  const status = mode === "live" ? "published" : "shadow";
  const horizon = cdmxHour(now) >= PUBLISH_HOUR_CDMX ? 30 * H : 2 * H;
  const { data: cands, error } = await db
    .from("picks")
    .select("id, best_price, matches!inner(kickoff)")
    .eq("status", "candidate")
    .eq("source", "live")
    .gt("matches.kickoff", now.toISOString())
    .lt("matches.kickoff", new Date(now.getTime() + horizon).toISOString());
  if (error) throw error;
  if (!cands?.length) return { locked: 0, mode };
  for (const p of cands) {
    const { error: e } = await db
      .from("picks")
      .update({ status, published_at: now.toISOString(), taken_price: p.best_price })
      .eq("id", p.id)
      .eq("status", "candidate");
    if (e) throw e;
  }
  return { locked: cands.length, mode, lockedIds: cands.map((c) => c.id) };
}

/** Momio de cierre = mejor precio vigente justo antes del inicio. Calcula CLV. */
export async function captureClosing(db: Db, now = new Date()) {
  const { data: picks, error } = await db
    .from("picks")
    .select("id, match_id, market, selection, taken_price, matches!inner(kickoff)")
    .in("status", ["shadow", "published"])
    .is("closing_price", null)
    .lte("matches.kickoff", now.toISOString())
    .gte("matches.kickoff", new Date(now.getTime() - 7 * 24 * H).toISOString());
  if (error) throw error;
  let updated = 0;
  // Agrupa por partido para consultar momios antes de su inicio
  const byMatch = new Map<number, typeof picks>();
  for (const p of picks ?? []) {
    if (!byMatch.has(p.match_id)) byMatch.set(p.match_id, []);
    byMatch.get(p.match_id)!.push(p);
  }
  for (const [matchId, list] of byMatch) {
    const kickoff = new Date((list[0].matches as unknown as { kickoff: string }).kickoff);
    const q = (await latestQuotes(db, [matchId], kickoff)).get(matchId) ?? {};
    for (const p of list) {
      const offers = q[`${p.market as Market}:${p.selection as Selection}`] ?? [];
      if (!offers.length) continue;
      const closing = Math.max(...offers.map((o) => o.price));
      await db.from("picks").update({
        closing_price: closing,
        clv: p.taken_price ? Math.round(clvOf(Number(p.taken_price), closing) * 1e5) / 1e5 : null,
      }).eq("id", p.id);
      // El tracker de cada usuario hereda el cierre para calcular su propio CLV
      await db.from("user_bets").update({ closing_odds: closing }).eq("pick_id", p.id).is("closing_odds", null);
      updated++;
    }
  }
  return { closingCaptured: updated };
}

interface ScoreUpdate { matchId: number; home: number; away: number }

/** Obtiene marcadores: The Odds API (rápido) y, si no hay llave, las fuentes históricas abiertas. */
async function collectScores(db: Db, league: LeagueId, pending: Array<{ id: number; odds_event_id: string | null; kickoff: string; home_team_id: number; away_team_id: number }>): Promise<ScoreUpdate[]> {
  const out: ScoreUpdate[] = [];
  const sportKey = league === "ligamx" ? "soccer_mexico_ligamx" : "americanfootball_nfl";
  if (env.oddsApiKey() && pending.some((p) => p.odds_event_id)) {
    const { data } = await fetchScores(sportKey, 3);
    const byId = new Map(data.filter((s) => s.completed && s.scores).map((s) => [s.id, s]));
    for (const p of pending) {
      const s = p.odds_event_id ? byId.get(p.odds_event_id) : undefined;
      if (!s?.scores) continue;
      const hs = s.scores.find((x) => x.name === s.home_team), as = s.scores.find((x) => x.name === s.away_team);
      if (hs && as) out.push({ matchId: p.id, home: Number(hs.score), away: Number(as.score) });
    }
  }
  const missing = pending.filter((p) => !out.some((o) => o.matchId === p.id));
  if (!missing.length) return out;
  // Respaldo: CSV públicos (football-data / nflverse)
  const teams = await teamIndex(db, league);
  if (league === "ligamx") {
    const rows = await loadLigaMxHistory();
    for (const p of missing) {
      const r = rows.find((x) => x.homeGoals !== null && teams.resolve(x.home)?.id === p.home_team_id && teams.resolve(x.away)?.id === p.away_team_id && Math.abs(x.date.getTime() - new Date(p.kickoff).getTime()) < 36 * H);
      if (r) out.push({ matchId: p.id, home: r.homeGoals!, away: r.awayGoals! });
    }
  } else {
    const rows = await loadNflHistory();
    for (const p of missing) {
      const r = rows.find((x) => x.homeScore !== null && teams.resolve(x.home)?.id === p.home_team_id && teams.resolve(x.away)?.id === p.away_team_id && Math.abs(x.date.getTime() - new Date(p.kickoff).getTime()) < 36 * H);
      if (r) out.push({ matchId: p.id, home: r.homeScore!, away: r.awayScore! });
    }
  }
  return out;
}

export async function settleResults(db: Db, now = new Date()) {
  const summary: Record<string, unknown> = {};
  for (const league of ["ligamx", "nfl"] as LeagueId[]) {
    const { data: pending, error } = await db
      .from("matches")
      .select("id, odds_event_id, kickoff, home_team_id, away_team_id")
      .eq("league_id", league)
      .in("status", ["scheduled", "live"])
      .lt("kickoff", new Date(now.getTime() - (league === "nfl" ? 3.5 : 2.2) * H).toISOString())
      .gt("kickoff", new Date(now.getTime() - 10 * 24 * H).toISOString());
    if (error) throw error;
    if (!pending?.length) { summary[league] = "nada pendiente"; continue; }
    const scores = await collectScores(db, league, pending);
    let picksSettled = 0, betsSettled = 0;
    for (const s of scores) {
      await db.from("matches").update({ home_score: s.home, away_score: s.away, status: "final" }).eq("id", s.matchId);
      const { data: picks } = await db.from("picks").select("id, market, selection, taken_price, best_price, status").eq("match_id", s.matchId).eq("result", "pending");
      for (const p of picks ?? []) {
        if (p.status === "candidate") { await db.from("picks").delete().eq("id", p.id); continue; }
        const result = league === "nfl" && p.market === "ml" && s.home === s.away ? "push" : settle(p.market as Market, p.selection as Selection, s.home, s.away);
        const price = Number(p.taken_price ?? p.best_price);
        await db.from("picks").update({ result, profit_units: Math.round(profitUnits(result, price) * 1000) / 1000 }).eq("id", p.id);
        picksSettled++;
        // Apuestas del tracker ligadas a este pick
        const { data: bets } = await db.from("user_bets").select("id, odds, stake").eq("pick_id", p.id).eq("result", "pending");
        for (const b of bets ?? []) {
          const profit = result === "win" ? Number(b.stake) * (Number(b.odds) - 1) : result === "loss" ? -Number(b.stake) : 0;
          await db.from("user_bets").update({ result, profit: Math.round(profit * 100) / 100 }).eq("id", b.id);
          betsSettled++;
        }
      }
    }
    summary[league] = { pending: pending.length, scored: scores.length, picksSettled, betsSettled };
  }
  return summary;
}
