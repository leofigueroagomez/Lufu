// Orquestador idempotente: se llama cada 15 min (GitHub Actions / Vercel Cron) y decide qué toca.
import { notifyAdmin } from "@/lib/notify";
import { cdmxHour, logged, type Db } from "./db";
import { ingestOdds } from "./ingest";
import { runModel } from "./model";
import { captureClosing, lockPicks, PUBLISH_HOUR_CDMX, settleResults } from "./lifecycle";
import { generateContent, sendAlerts } from "./publish";

export type JobName = "ingest" | "model" | "lock" | "closing" | "settle" | "content" | "alerts" | "health";

export async function runJob(db: Db, job: JobName, now = new Date(), opts: { force?: boolean } = {}) {
  switch (job) {
    case "ingest": return logged(db, job, () => ingestOdds(db, now, opts.force));
    case "model": return logged(db, job, () => runModel(db, now));
    case "lock": return logged(db, job, () => lockPicks(db, now));
    case "closing": return logged(db, job, () => captureClosing(db, now));
    case "settle": return logged(db, job, () => settleResults(db, now));
    case "content": return logged(db, job, () => generateContent(db, now));
    case "alerts": return logged(db, job, () => sendAlerts(db, now));
    case "health": return logged(db, job, () => healthCheck(db, now));
  }
}

/** Secuencia completa. Cada paso falla de forma aislada y se reporta al admin. */
export async function tick(db: Db, now = new Date()) {
  const results: Record<string, unknown> = {};
  const order: JobName[] = ["ingest", "model", "lock", "closing", "settle"];
  if (cdmxHour(now) >= PUBLISH_HOUR_CDMX) order.push("content");
  order.push("alerts");
  if (now.getUTCMinutes() < 15 && cdmxHour(now) === 8) order.push("health");

  for (const job of order) {
    const r = await runJob(db, job, now);
    results[job] = r;
    if (!r.ok) await notifyAdmin(`❌ Falló <b>${job}</b>: ${String(r.error).slice(0, 500)}`);
    const unknown = (r as { unknownTeams?: string[] }).unknownTeams;
    if (unknown?.length) await notifyAdmin(`⚠️ Equipos sin alias en el catálogo: ${unknown.join(", ")}`);
  }
  return results;
}

/** Resumen diario de salud para los ~30 min de supervisión. */
export async function healthCheck(db: Db, now = new Date()) {
  const since = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const { data: runs } = await db.from("pipeline_runs").select("job, status").gte("started_at", since);
  const errors = (runs ?? []).filter((r) => r.status === "error");
  const { count: anomalies } = await db.from("picks").select("id", { count: "exact", head: true }).eq("result", "pending").neq("anomaly_flags", "{}");
  const { count: pendingContent } = await db.from("content_items").select("id", { count: "exact", head: true }).eq("status", "pending");
  const { count: subs } = await db.from("subscriptions").select("id", { count: "exact", head: true }).in("status", ["trialing", "active"]);
  const msg = `Resumen 24 h: ${runs?.length ?? 0} ejecuciones, ${errors.length} errores.\nPicks con anomalía: ${anomalies ?? 0} · Contenido por aprobar: ${pendingContent ?? 0} · Suscriptores activos: ${subs ?? 0}`;
  await notifyAdmin(msg);
  return { runs: runs?.length ?? 0, errors: errors.length, anomalies, pendingContent, subs };
}
