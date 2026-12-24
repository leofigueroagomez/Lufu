// Consultas de lectura para las páginas. Se ejecutan en el servidor con la llave secreta
// y el control de acceso se hace aquí (quién ve qué), además de RLS para el acceso directo.
import { adminDb } from "@/lib/supabase/admin";
import { cdmxDate, getSetting } from "@/lib/pipeline/db";
import { PICK_VIEW_SELECT } from "@/lib/pipeline/publish";
import type { PickRow } from "@/components/picks";

export async function publishMode(): Promise<"shadow" | "live"> {
  return (await getSetting<string>(adminDb(), "publish_mode", "shadow")) === "live" ? "live" : "shadow";
}

export async function publicHistorySources(): Promise<string[]> {
  return getSetting<string[]>(adminDb(), "public_history_sources", ["live"]);
}

/** Picks vigentes (partidos aún no iniciados) agrupados por día, de mayor a menor edge. */
export async function upcomingPicks(opts: { admin: boolean }): Promise<{ date: string | null; picks: PickRow[]; mode: string }> {
  const db = adminDb();
  const mode = await publishMode();
  const statuses = opts.admin ? ["candidate", "shadow", "published"] : mode === "live" ? ["candidate", "published"] : [];
  if (!statuses.length) return { date: null, picks: [], mode };
  const { data, error } = await db
    .from("picks")
    .select(PICK_VIEW_SELECT)
    .eq("source", "live")
    .in("status", statuses)
    .eq("result", "pending")
    .gt("matches.kickoff", new Date().toISOString())
    .gte("pick_date", cdmxDate(new Date()))
    .order("pick_date")
    .order("edge", { ascending: false })
    .limit(400);
  if (error) throw error;
  const rows = (data ?? []) as unknown as PickRow[];
  const date = rows[0]?.pick_date ?? null;
  const picks = rows.filter((r) => r.pick_date === date).sort((a, b) => Number(b.edge) - Number(a.edge));
  return { date, picks: picks.map((p, i) => ({ ...p, day_rank: i + 1 })), mode };
}

/** Teaser público: cuántos picks hay y el edge más alto, sin revelar selecciones. */
export async function todayTeaser() {
  const db = adminDb();
  const mode = await publishMode();
  const { data } = await db
    .from("picks")
    .select("edge, tier, pick_date, matches!inner(kickoff)")
    .eq("source", "live")
    .in("status", mode === "live" ? ["candidate", "published"] : ["candidate", "shadow"])
    .gt("matches.kickoff", new Date().toISOString())
    .order("pick_date")
    .limit(400);
  const first = data?.[0]?.pick_date;
  const day = (data ?? []).filter((p) => p.pick_date === first);
  return {
    date: first ?? null,
    count: day.length,
    topEdge: day.length ? Math.max(...day.map((p) => Number(p.edge))) : null,
    maxSignals: day.filter((p) => p.tier === "max").length,
  };
}

export interface TrackRow {
  league_id: string; market: string; source: string; is_featured: boolean;
  settled: number; wins: number; losses: number; units: number; roi: number | null; avg_clv: number | null; beat_close_rate: number | null;
}

export async function trackRecord(sources?: string[], statuses: string[] = ["published"]): Promise<TrackRow[]> {
  const src = sources ?? (await publicHistorySources());
  const { data, error } = await adminDb().from("track_record").select("*").in("source", src).in("status", statuses);
  if (error) throw error;
  return (data ?? []) as TrackRow[];
}

export function summarize(rows: TrackRow[]) {
  const settled = rows.reduce((a, r) => a + Number(r.settled), 0);
  const wins = rows.reduce((a, r) => a + Number(r.wins), 0);
  const units = rows.reduce((a, r) => a + Number(r.units), 0);
  const clvN = rows.filter((r) => r.avg_clv !== null);
  const clvW = clvN.reduce((a, r) => a + Number(r.settled), 0);
  const avgClv = clvW ? clvN.reduce((a, r) => a + Number(r.avg_clv) * Number(r.settled), 0) / clvW : null;
  const beat = clvW ? clvN.reduce((a, r) => a + Number(r.beat_close_rate ?? 0) * Number(r.settled), 0) / clvW : null;
  return { settled, wins, units, roi: settled ? units / settled : null, hitRate: settled ? wins / settled : null, avgClv, beatClose: beat };
}

export async function recentSettled(sources: string[], limit = 100): Promise<PickRow[]> {
  const { data, error } = await adminDb()
    .from("picks")
    .select(PICK_VIEW_SELECT)
    .eq("status", "published")
    .in("source", sources)
    .neq("result", "pending")
    .order("pick_date", { ascending: false })
    .order("edge", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as PickRow[];
}
