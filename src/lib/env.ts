// Acceso centralizado a variables de entorno. Falla con mensaje claro si falta algo requerido.

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable de entorno ${name} (ver .env.example)`);
  return v;
}
const opt = (name: string) => process.env[name] || undefined;

export const env = {
  siteUrl: () => (opt("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, ""),
  supabaseUrl: () => req("NEXT_PUBLIC_SUPABASE_URL"),
  supabasePublishableKey: () => req("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  supabaseSecretKey: () => req("SUPABASE_SECRET_KEY"),
  stripeSecretKey: () => req("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: () => req("STRIPE_WEBHOOK_SECRET"),
  stripePriceId: () => req("STRIPE_PRICE_ID"),
  trialDays: () => Number(opt("TRIAL_DAYS") ?? 7),
  priceMxn: () => Number(opt("NEXT_PUBLIC_PRICE_MXN") ?? 249),
  cronSecret: () => req("CRON_SECRET"),
  oddsApiKey: () => opt("ODDS_API_KEY"),
  oddsRegions: () => opt("ODDS_API_REGIONS") ?? "us,eu,uk",
  oddsBookmakers: () => opt("ODDS_API_BOOKMAKERS"),
  anthropicConfigured: () => Boolean(opt("ANTHROPIC_API_KEY")),
  telegramBotToken: () => opt("TELEGRAM_BOT_TOKEN"),
  telegramBotUsername: () => opt("NEXT_PUBLIC_TELEGRAM_BOT_USERNAME"),
  telegramWebhookSecret: () => opt("TELEGRAM_WEBHOOK_SECRET"),
  telegramAdminChatId: () => opt("TELEGRAM_ADMIN_CHAT_ID"),
  telegramPublicChannel: () => opt("TELEGRAM_PUBLIC_CHANNEL_ID"),
  whatsappToken: () => opt("WHATSAPP_TOKEN"),
  whatsappPhoneId: () => opt("WHATSAPP_PHONE_NUMBER_ID"),
  whatsappTemplate: () => opt("WHATSAPP_ALERT_TEMPLATE") ?? "alerta_pick",
  resendApiKey: () => opt("RESEND_API_KEY"),
  emailFrom: () => opt("EMAIL_FROM") ?? "Ludópatas Funcionales <hola@ludopatasfuncionales.com>",
  metaPixelId: () => opt("NEXT_PUBLIC_META_PIXEL_ID"),
  metaCapiToken: () => opt("META_CAPI_TOKEN"),
  tiktokPixelId: () => opt("NEXT_PUBLIC_TIKTOK_PIXEL_ID"),
  ga4Id: () => opt("NEXT_PUBLIC_GA4_ID"),
};
