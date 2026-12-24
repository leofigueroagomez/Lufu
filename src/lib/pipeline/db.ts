// Helpers de base de datos compartidos por el pipeline y los scripts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveTeamSlug, TEAMS, type LeagueId } from "@/lib/catalog";

export type Db = SupabaseClient;

export interface TeamIndex {
  bySlug: Map<string, { id: number; name: string }>;
  byId: Map<number, { slug: string; name: string; short: string | null }>;
  resolve: (providerName: string) => { id: number; slug: string } | null;
}

export async function teamIndex(db: Db, league: LeagueId): Promise<TeamIndex> {
  const { data, error } = await db.from("teams").select("id, slug, name, short_name").eq("league_id", league);
  if (error) throw error;
  const bySlug = new Map<string, { id: number; name: string }>();
  const byId = new Map<number, { slug: string; name: string; short: string | null }>();
  for (const t of data ?? []) {
    bySlug.set(t.slug, { id: t.id, name: t.name });
    byId.set(t.id, { slug: t.slug, name: t.name, short: t.short_name });
  }
  return {
    bySlug,
    byId,
    resolve(name) {
      const slug = resolveTeamSlug(league, name);
      const t = slug ? bySlug.get(slug) : undefined;
      return t && slug ? { id: t.id, slug } : null;
    },
  };
}

/** Upsert idempotente del catálogo de equipos. */
export async function seedTeams(db: Db) {
  for (const league of Object.keys(TEAMS) as LeagueId[]) {
    const rows = TEAMS[league].map((t) => ({ league_id: league, name: t.name, short_name: t.short, slug: t.slug, aliases: t.aliases }));
    const { error } = await db.from("teams").upsert(rows, { onConflict: "league_id,slug" });
    if (error) throw error;
  }
}

/** Fecha (YYYY-MM-DD) en horario de la Ciudad de México. */
export function cdmxDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function cdmxHour(d: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hourCycle: "h23" }).format(d));
}

/** Varonil y femenil comparten clubes (y a veces fecha): el femenil lleva prefijo para no chocar. */
export function matchSlug(homeSlug: string, awaySlug: string, kickoff: Date, league: LeagueId = "ligamx"): string {
  const prefix = league === "ligamx_femenil" ? "femenil-" : "";
  return `${prefix}${homeSlug}-vs-${awaySlug}-${cdmxDate(kickoff)}`;
}

export async function getSetting<T>(db: Db, key: string, fallback: T): Promise<T> {
  const { data } = await db.from("app_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function setSetting(db: Db, key: string, value: unknown) {
  const { error } = await db.from("app_settings").upsert({ key, value });
  if (error) throw error;
}

/** Busca un partido existente por equipos y fecha cercana (±36 h) para reconciliar fuentes. */
export async function findMatch(db: Db, league: LeagueId, homeId: number, awayId: number, kickoff: Date) {
  const from = new Date(kickoff.getTime() - 36 * 3600_000).toISOString();
  const to = new Date(kickoff.getTime() + 36 * 3600_000).toISOString();
  const { data } = await db
    .from("matches")
    .select("id, odds_event_id, kickoff, status")
    .eq("league_id", league)
    .eq("home_team_id", homeId)
    .eq("away_team_id", awayId)
    .gte("kickoff", from)
    .lte("kickoff", to)
    .limit(1)
    .maybeSingle();
  return data;
}

/** Ejecuta un trabajo registrando inicio, fin, detalles y errores en pipeline_runs. */
export async function logged<T extends Record<string, unknown>>(db: Db, job: string, fn: () => Promise<T>): Promise<T & { ok: boolean; error?: string }> {
  const { data: run } = await db.from("pipeline_runs").insert({ job }).select("id").single();
  try {
    const details = await fn();
    const status = details.skipped ? "skipped" : "ok";
    if (run) await db.from("pipeline_runs").update({ status, details, finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ...details, ok: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    if (run) await db.from("pipeline_runs").update({ status: "error", error, finished_at: new Date().toISOString() }).eq("id", run.id);
    return { ok: false, error } as T & { ok: boolean; error?: string };
  }
}
