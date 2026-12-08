"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { setSetting } from "@/lib/pipeline/db";
import { runJob, type JobName } from "@/lib/pipeline/tick";
import { sendTelegram } from "@/lib/notify";
import { env } from "@/lib/env";

export async function saveSettings(form: FormData) {
  await requireAdmin();
  const db = adminDb();
  await setSetting(db, "publish_mode", form.get("publish_mode") === "live" ? "live" : "shadow");
  await setSetting(db, "auto_approve_content", form.get("auto_approve_content") === "on");
  const blend = Math.min(0.9, Math.max(0, Number(form.get("market_blend") ?? 0.5)));
  await setSetting(db, "market_blend", blend);
  await setSetting(db, "public_history_sources", form.get("show_backtest") === "on" ? ["live", "backtest"] : ["live"]);
  revalidatePath("/admin");
}

export async function runJobAction(form: FormData) {
  await requireAdmin();
  const job = String(form.get("job")) as JobName;
  await runJob(adminDb(), job, new Date(), { force: true });
  revalidatePath("/admin");
}

export async function reviewContent(form: FormData) {
  const { user } = await requireAdmin();
  const db = adminDb();
  const id = Number(form.get("id"));
  const decision = String(form.get("decision"));
  const body = form.get("body") ? String(form.get("body")) : undefined;
  const status = decision === "approve" ? "approved" : "rejected";
  const { data: item } = await db
    .from("content_items")
    .update({ status, approved_by: user.id, approved_at: new Date().toISOString(), ...(body ? { body } : {}) })
    .eq("id", id)
    .select("kind, channel, body")
    .single();
  // Publicación automática del post de Telegram al aprobarlo
  if (status === "approved" && item?.kind === "social_post" && item.channel === "telegram" && env.telegramPublicChannel()) {
    const r = await sendTelegram(env.telegramPublicChannel()!, item.body, { buttonText: "Prueba 7 días", buttonUrl: `${env.siteUrl()}/?utm_source=telegram&utm_medium=canal&utm_campaign=post` });
    if (r.ok) await db.from("content_items").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
  }
  revalidatePath("/admin");
}

export async function approveAllContent() {
  const { user } = await requireAdmin();
  await adminDb().from("content_items").update({ status: "approved", approved_by: user.id, approved_at: new Date().toISOString() }).eq("status", "pending").eq("guardrail_flags", "{}");
  revalidatePath("/admin");
}

export async function voidPick(form: FormData) {
  await requireAdmin();
  await adminDb().from("picks").update({ status: "void", result: "void", profit_units: 0 }).eq("id", Number(form.get("id")));
  revalidatePath("/admin");
}

export async function clearAnomaly(form: FormData) {
  await requireAdmin();
  await adminDb().from("picks").update({ anomaly_flags: [] }).eq("id", Number(form.get("id")));
  revalidatePath("/admin");
}

/** CSV: match_id,market,selection,prob — p. ej. probabilidades de tu modelo BTTS propio. */
export async function uploadOverrides(form: FormData) {
  await requireAdmin();
  const rows = String(form.get("csv") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim().split(","))
    .filter((c) => c.length >= 4 && /^\d+$/.test(c[0]))
    .map(([match_id, market, selection, prob]) => ({ match_id: Number(match_id), market, selection, prob: Number(prob), source: "csv" }))
    .filter((r) => ["ml", "ou25", "btts"].includes(r.market) && r.prob > 0 && r.prob < 1);
  if (rows.length) await adminDb().from("model_overrides").upsert(rows);
  revalidatePath("/admin");
}

/** Pasa el historial registrado en sombra a público (registrado con hora, así que es auditable). */
export async function promoteShadow() {
  await requireAdmin();
  await adminDb().from("picks").update({ status: "published" }).eq("status", "shadow");
  revalidatePath("/admin");
}
