// Pasos 3–4 — Contenido con IA y distribución (alertas a suscriptores, canal público, aviso al admin).
import { env } from "@/lib/env";
import { generateDailyContent, guardrailFlags, CONTENT_MODEL, type PickForContent } from "@/lib/ai/content";
import { formatAmerican, TIER_LABEL, type Market, type Selection, type Tier } from "@/lib/model/odds";
import { fmtKickoff, fmtPct, LEAGUE_LABEL, MARKET_LABEL, selectionLabel } from "@/lib/labels";
import { escapeHtml, notifyAdmin, sendEmail, sendTelegram, sendWhatsAppTemplate } from "@/lib/notify";
import { cdmxDate, getSetting, type Db } from "./db";

export interface PickView {
  id: number;
  match_id: number;
  league_id: string;
  market: Market;
  selection: Selection;
  pick_date: string;
  model_prob: number;
  implied_prob: number;
  edge: number;
  tier: Tier;
  best_price: number;
  taken_price: number | null;
  is_featured: boolean;
  day_rank: number | null;
  status: string;
  matches: {
    kickoff: string;
    slug: string;
    home: { name: string; short_name: string | null };
    away: { name: string; short_name: string | null };
  };
}

export const PICK_VIEW_SELECT =
  "id, match_id, league_id, market, selection, pick_date, model_prob, implied_prob, edge, tier, best_price, taken_price, closing_price, clv, result, profit_units, is_featured, day_rank, status, anomaly_flags, published_at, matches!inner(kickoff, slug, home_score, away_score, home:teams!matches_home_team_id_fkey(name, short_name), away:teams!matches_away_team_id_fkey(name, short_name))";

/** Genera el contenido del día para los destacados congelados que aún no tienen análisis. */
export async function generateContent(db: Db, now = new Date()) {
  if (!env.anthropicConfigured()) return { skipped: true, reason: "ANTHROPIC_API_KEY no configurada" };
  const today = cdmxDate(now);
  const { data: picks, error } = await db
    .from("picks")
    .select(PICK_VIEW_SELECT)
    .eq("pick_date", today)
    .in("status", ["shadow", "published"])
    .order("edge", { ascending: false });
  if (error) throw error;
  const featured = ((picks ?? []) as unknown as PickView[]).filter((p) => p.is_featured);
  if (!featured.length) return { skipped: true, reason: "sin destacados congelados hoy" };

  const { data: existing } = await db.from("content_items").select("id").eq("content_date", today).eq("kind", "daily_summary").limit(1);
  if (existing?.length) return { skipped: true, reason: "contenido de hoy ya generado" };

  const items: PickForContent[] = featured.map((p) => ({
    id: p.id,
    league: LEAGUE_LABEL[p.league_id] ?? p.league_id,
    match: `${p.matches.home.name} vs ${p.matches.away.name}`,
    kickoffLocal: fmtKickoff(p.matches.kickoff),
    marketLabel: MARKET_LABEL[p.market],
    selectionLabel: selectionLabel(p.market, p.selection, p.matches.home.name, p.matches.away.name),
    price: Number(p.taken_price ?? p.best_price),
    american: formatAmerican(Number(p.taken_price ?? p.best_price)),
    modelProb: Number(p.model_prob),
    impliedProb: Number(p.implied_prob),
    edge: Number(p.edge),
    tierLabel: TIER_LABEL[p.tier],
    context: "",
  }));
  const out = await generateDailyContent(today, items, picks!.length);
  const autoApprove = (await getSetting(db, "auto_approve_content", false)) === true;

  const rows = [
    ...out.analyses
      .filter((a) => featured.some((f) => f.id === a.pick_id))
      .map((a) => ({ kind: "pick_analysis", pick_id: a.pick_id, title: a.title, body: a.body, channel: "web" })),
    { kind: "daily_summary", pick_id: null, title: out.daily_summary.title, body: out.daily_summary.body, channel: "web" },
    ...out.social_posts.map((s) => ({ kind: "social_post", pick_id: null, title: null, body: s.body, channel: s.channel })),
  ].map((r) => {
    const flags = guardrailFlags(`${r.title ?? ""} ${r.body}`);
    return {
      ...r,
      content_date: today,
      model: CONTENT_MODEL,
      guardrail_flags: flags,
      status: autoApprove && flags.length === 0 ? "approved" : "pending",
      approved_at: autoApprove && flags.length === 0 ? now.toISOString() : null,
    };
  });
  const { error: e } = await db.from("content_items").insert(rows);
  if (e) throw e;
  const pending = rows.filter((r) => r.status === "pending").length;
  if (pending) await notifyAdmin(`Hay ${pending} piezas de contenido por aprobar para ${today}.\n${env.siteUrl()}/admin`);
  return { generated: rows.length, pending };
}

async function activeSubscribers(db: Db) {
  const { data } = await db
    .from("subscriptions")
    .select("user_id")
    .in("status", ["trialing", "active"]);
  const ids = [...new Set((data ?? []).map((s) => s.user_id))];
  if (!ids.length) return [];
  const { data: profiles } = await db
    .from("profiles")
    .select("id, email, alert_channel, telegram_chat_id, whatsapp_number")
    .in("id", ids)
    .neq("alert_channel", "none");
  return profiles ?? [];
}

async function broadcast(db: Db, text: string, plain: string, url: string) {
  let sent = 0;
  for (const p of await activeSubscribers(db)) {
    let r: { ok: boolean } = { ok: false };
    if (p.alert_channel === "telegram" && p.telegram_chat_id) r = await sendTelegram(p.telegram_chat_id, text, { buttonText: "Ver tabla", buttonUrl: url });
    else if (p.alert_channel === "whatsapp" && p.whatsapp_number) r = await sendWhatsAppTemplate(p.whatsapp_number, [plain.slice(0, 900), url]);
    else if (p.alert_channel === "email" && p.email) r = await sendEmail(p.email, "Alerta Ludópatas Funcionales", `<p>${escapeHtml(plain)}</p><p><a href="${url}">Ver tabla</a></p><p style="color:#666;font-size:12px">+18 · Juega con responsabilidad.</p>`);
    if (r.ok) sent++;
  }
  return sent;
}

/** Inserta una alerta con clave única; si ya existía, no se reenvía. */
async function claimAlert(db: Db, dedupeKey: string, kind: string, pickId: number | null, payload: Record<string, unknown>) {
  const { data, error } = await db.from("alerts").insert({ dedupe_key: dedupeKey, kind, pick_id: pickId, payload }).select("id").maybeSingle();
  if (error) return null; // duplicado
  return data?.id as number | undefined;
}

/**
 * Alertas (solo en modo 'live'):
 *  - Señal máxima recién publicada.
 *  - La línea se movió a favor ≥5% respecto al momio publicado (aún se puede tomar mejor).
 *  - Aviso del ranking del día en el canal público (sin revelar picks).
 */
export async function sendAlerts(db: Db, now = new Date()) {
  const mode = await getSetting<string>(db, "publish_mode", "shadow");
  if (mode !== "live") return { skipped: true, reason: "modo sombra: sin alertas a usuarios" };
  const url = `${env.siteUrl()}/hoy`;
  const { data, error } = await db
    .from("picks")
    .select(PICK_VIEW_SELECT)
    .eq("status", "published")
    .eq("result", "pending")
    .gt("matches.kickoff", now.toISOString());
  if (error) throw error;
  const picks = (data ?? []) as unknown as PickView[];
  let alerts = 0, recipients = 0;

  const { latestQuotes } = await import("./model");
  const quotes = await latestQuotes(db, [...new Set(picks.map((p) => p.match_id))]);

  for (const p of picks) {
    const label = `${p.matches.home.name} vs ${p.matches.away.name} — ${selectionLabel(p.market, p.selection, p.matches.home.name, p.matches.away.name)}`;
    if (p.tier === "max" && p.is_featured) {
      const id = await claimAlert(db, `${p.id}:new_max`, "new_max", p.id, { edge: p.edge });
      if (id) {
        const text = `🟢 <b>Señal máxima</b>\n${escapeHtml(label)}\nEdge ${fmtPct(p.edge, 1, true)} · momio ${formatAmerican(Number(p.taken_price))}\n<i>+18 · Probabilidad, no certeza.</i>`;
        const n = await broadcast(db, text, `Señal máxima: ${label}. Edge ${fmtPct(p.edge, 1, true)}.`, url);
        await db.from("alerts").update({ recipients: n }).eq("id", id);
        alerts++; recipients += n;
      }
    }
    const offers = quotes.get(p.match_id)?.[`${p.market}:${p.selection}`] ?? [];
    const best = offers.length ? Math.max(...offers.map((o) => o.price)) : null;
    if (best && p.taken_price && best >= Number(p.taken_price) * 1.05) {
      const bucket = Math.floor((best / Number(p.taken_price) - 1) * 20); // un aviso por cada +5%
      const id = await claimAlert(db, `${p.id}:move:${bucket}`, "line_move", p.id, { from: p.taken_price, to: best });
      if (id) {
        const text = `📈 <b>La línea se movió a favor</b>\n${escapeHtml(label)}\nPublicado ${formatAmerican(Number(p.taken_price))} → ahora ${formatAmerican(best)}\n<i>+18 · Juega con responsabilidad.</i>`;
        const n = await broadcast(db, text, `Línea a favor: ${label}. ${formatAmerican(Number(p.taken_price))} → ${formatAmerican(best)}.`, url);
        await db.from("alerts").update({ recipients: n }).eq("id", id);
        alerts++; recipients += n;
      }
    }
  }

  // Canal público: un aviso diario sin revelar picks (adquisición)
  const today = cdmxDate(now);
  const todays = picks.filter((p) => p.pick_date === today);
  const channel = env.telegramPublicChannel();
  if (channel && todays.length) {
    const id = await claimAlert(db, `digest:${today}`, "daily_digest", null, { n: todays.length });
    if (id) {
      const top = Math.max(...todays.map((p) => Number(p.edge)));
      await sendTelegram(channel, `📊 Ya está el ranking de hoy: ${todays.length} picks con edge positivo. El más alto: ${fmtPct(top, 1, true)}.\nPrueba 7 días gratis 👇\n<i>+18 · Juega con responsabilidad.</i>`, { buttonText: "Ver ranking", buttonUrl: `${env.siteUrl()}/?utm_source=telegram&utm_medium=canal&utm_campaign=digest` });
      alerts++;
    }
  }
  return { alerts, recipients };
}
