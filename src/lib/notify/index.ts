// Canales de salida: Telegram (oficial, gratuito y 100% automatizable), WhatsApp Cloud API (respaldo) y email (Resend).
import { env } from "@/lib/env";

export async function sendTelegram(chatId: string, text: string, opts: { buttonText?: string; buttonUrl?: string } = {}) {
  const token = env.telegramBotToken();
  if (!token) return { ok: false, skipped: "TELEGRAM_BOT_TOKEN no configurado" };
  const body: Record<string, unknown> = { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (opts.buttonUrl) body.reply_markup = { inline_keyboard: [[{ text: opts.buttonText ?? "Abrir", url: opts.buttonUrl }]] };
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  return { ok: res.ok, status: res.status };
}

/** WhatsApp exige plantillas aprobadas por Meta para mensajes iniciados por el negocio. */
export async function sendWhatsAppTemplate(to: string, params: string[]) {
  const token = env.whatsappToken(), phoneId = env.whatsappPhoneId();
  if (!token || !phoneId) return { ok: false, skipped: "WhatsApp no configurado" };
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: to.replace(/[^\d]/g, ""),
      type: "template",
      template: {
        name: env.whatsappTemplate(),
        language: { code: "es_MX" },
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  return { ok: res.ok, status: res.status };
}

export async function sendEmail(to: string, subject: string, html: string) {
  const key = env.resendApiKey();
  if (!key) return { ok: false, skipped: "RESEND_API_KEY no configurado" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ from: env.emailFrom(), to, subject, html }),
    signal: AbortSignal.timeout(15_000),
  });
  return { ok: res.ok, status: res.status };
}

/** Aviso operativo al administrador (fuente caída, anomalías, contenido por aprobar). */
export async function notifyAdmin(text: string) {
  const chat = env.telegramAdminChatId();
  if (!chat) return { ok: false, skipped: "TELEGRAM_ADMIN_CHAT_ID no configurado" };
  return sendTelegram(chat, `🛠️ <b>LF Ops</b>\n${text}`);
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
