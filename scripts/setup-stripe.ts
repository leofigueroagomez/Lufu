// Crea (idempotente) el producto, el precio mensual en MXN, la configuración del portal y el webhook.
// Uso: STRIPE_SECRET_KEY=sk_... NEXT_PUBLIC_SITE_URL=https://... npx tsx scripts/setup-stripe.ts [precio_mxn]
import "./_env";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
const amount = Number(process.argv[2] ?? process.env.NEXT_PUBLIC_PRICE_MXN ?? 249);
if (!site.startsWith("https://")) throw new Error("NEXT_PUBLIC_SITE_URL debe ser la URL pública https del sitio");

const products = await stripe.products.search({ query: "metadata['app']:'ludopatas-funcionales'" });
const product = products.data[0] ?? (await stripe.products.create({
  name: "Ludópatas Funcionales — Plan mensual",
  description: "Ranking diario por edge (Liga MX y NFL), historial con CLV, alertas y tracker.",
  metadata: { app: "ludopatas-funcionales" },
}));

const prices = await stripe.prices.list({ product: product.id, active: true, limit: 100 });
const price = prices.data.find((p) => p.currency === "mxn" && p.unit_amount === amount * 100 && p.recurring?.interval === "month")
  ?? (await stripe.prices.create({ product: product.id, currency: "mxn", unit_amount: amount * 100, recurring: { interval: "month" }, lookup_key: `lf_monthly_${amount}`, tax_behavior: "inclusive" }));

const portal = await stripe.billingPortal.configurations.create({
  business_profile: { headline: "Ludópatas Funcionales", privacy_policy_url: `${site}/legal/privacidad`, terms_of_service_url: `${site}/legal/terminos` },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: {
      enabled: true, mode: "at_period_end",
      cancellation_reason: { enabled: true, options: ["too_expensive", "unused", "low_quality", "other"] },
    },
  },
  default_return_url: `${site}/cuenta`,
});

const url = `${site}/api/webhooks/stripe`;
const hooks = await stripe.webhookEndpoints.list({ limit: 100 });
let secret = "(ya existía: usa el secreto que guardaste)";
if (!hooks.data.some((h) => h.url === url)) {
  const hook = await stripe.webhookEndpoints.create({
    url,
    enabled_events: [
      "checkout.session.completed", "customer.subscription.created", "customer.subscription.updated",
      "customer.subscription.deleted", "customer.subscription.trial_will_end", "invoice.payment_failed",
    ],
  });
  secret = hook.secret!;
}

console.log(`\nAgrega a Vercel:\nSTRIPE_PRICE_ID=${price.id}\nSTRIPE_WEBHOOK_SECRET=${secret}\n\nPortal: ${portal.id} (por defecto)`);
