import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { sendTelegram } from "@/lib/notify";

/** El usuario abre t.me/<bot>?start=<token> desde su cuenta; aquí ligamos su chat para alertas. */
export async function POST(req: NextRequest) {
  const secret = env.telegramWebhookSecret();
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) return NextResponse.json({ ok: false }, { status: 401 });
  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const text: string = msg?.text ?? "";
  const chatId = msg?.chat?.id ? String(msg.chat.id) : null;
  if (!chatId) return NextResponse.json({ ok: true });

  const m = text.match(/^\/start\s+([a-f0-9]{24})$/i);
  if (m) {
    const db = adminDb();
    const { data } = await db.from("profiles").select("id").eq("telegram_link_token", m[1].toLowerCase()).maybeSingle();
    if (data) {
      await db.from("profiles").update({ telegram_chat_id: chatId, alert_channel: "telegram" }).eq("id", data.id);
      await sendTelegram(chatId, "✅ Listo. Aquí recibirás las señales máximas y los movimientos de línea a favor.\n<i>+18 · Juega con responsabilidad.</i>");
    } else {
      await sendTelegram(chatId, "No encontramos ese enlace. Ábrelo de nuevo desde tu cuenta en el sitio.");
    }
  } else if (text.startsWith("/stop")) {
    await adminDb().from("profiles").update({ telegram_chat_id: null }).eq("telegram_chat_id", chatId);
    await sendTelegram(chatId, "Alertas desactivadas. Puedes reactivarlas desde tu cuenta.");
  } else {
    await sendTelegram(chatId, `Hola 👋 Para recibir alertas, liga tu cuenta desde ${env.siteUrl()}/cuenta`);
  }
  return NextResponse.json({ ok: true });
}
