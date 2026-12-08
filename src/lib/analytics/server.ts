// Conversiones del lado del servidor (Meta Conversions API). Más confiables que el pixel ante bloqueadores
// y necesarias para optimizar campañas a "inicio de prueba" / "suscripción".
import { createHash } from "node:crypto";
import { env } from "@/lib/env";

const sha = (s: string) => createHash("sha256").update(s.trim().toLowerCase()).digest("hex");

export async function trackServerEvent(
  event: "StartTrial" | "Subscribe" | "CompleteRegistration",
  data: { email?: string | null; userId: string; value?: number; currency?: string; eventId: string; sourceUrl?: string },
) {
  const pixel = env.metaPixelId(), token = env.metaCapiToken();
  if (!pixel || !token) return { skipped: true };
  const body = {
    data: [{
      event_name: event,
      event_time: Math.floor(Date.now() / 1000),
      event_id: data.eventId, // deduplica con el pixel del navegador
      action_source: "website",
      event_source_url: data.sourceUrl ?? env.siteUrl(),
      user_data: { em: data.email ? [sha(data.email)] : undefined, external_id: [sha(data.userId)] },
      custom_data: data.value ? { value: data.value, currency: data.currency ?? "MXN" } : undefined,
    }],
  };
  const res = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${token}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  return { ok: Boolean(res?.ok) };
}
