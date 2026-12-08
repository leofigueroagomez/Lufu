// Registra el webhook del bot de Telegram. Uso: npx tsx scripts/setup-telegram.ts
import "./_env";

const token = process.env.TELEGRAM_BOT_TOKEN, secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
if (!token || !secret || !site.startsWith("https://")) throw new Error("Faltan TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET o NEXT_PUBLIC_SITE_URL https");
const api = (m: string, body: unknown) => fetch(`https://api.telegram.org/bot${token}/${m}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());

console.log(await api("setWebhook", { url: `${site}/api/webhooks/telegram`, secret_token: secret, allowed_updates: ["message"] }));
console.log(await api("setMyCommands", { commands: [{ command: "start", description: "Ligar mi cuenta" }, { command: "stop", description: "Pausar alertas" }] }));
console.log(await api("setMyDescription", { description: "Alertas de Ludópatas Funcionales: señales máximas y movimientos de línea a favor. +18 · Juega con responsabilidad." }));
