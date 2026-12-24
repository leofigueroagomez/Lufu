import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { ensureCustomer, stripe } from "@/lib/billing/stripe";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  const { user, isSubscriber } = await getSession();
  const site = env.siteUrl();
  if (!user) return NextResponse.redirect(`${site}/entrar?next=${encodeURIComponent("/api/checkout" + req.nextUrl.search)}&plan=1`, 303);
  if (isSubscriber) return NextResponse.redirect(`${site}/hoy`, 303);

  const db = adminDb();
  const customer = await ensureCustomer(db, user.id, user.email);
  // Una sola prueba gratis por persona
  const { count } = await db.from("subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  const trial = (count ?? 0) === 0 ? env.trialDays() : undefined;
  // Códigos de influencer/campaña: ?promo=CODIGO o el guardado en la atribución del primer toque
  let promoCode = req.nextUrl.searchParams.get("promo") ?? undefined;
  if (!promoCode) {
    try { promoCode = JSON.parse(req.cookies.get("lf_attr")?.value ?? "{}").promo; } catch { /* cookie inválida */ }
  }
  let promo: string | undefined;
  if (promoCode) {
    const found = await stripe().promotionCodes.list({ code: promoCode, active: true, limit: 1 });
    promo = found.data[0]?.id;
  }

  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price: env.stripePriceId(), quantity: 1 }],
    subscription_data: {
      trial_period_days: trial,
      metadata: { user_id: user.id },
      trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
    },
    payment_method_collection: "always",
    allow_promotion_codes: promo ? undefined : true,
    discounts: promo ? [{ promotion_code: promo }] : undefined,
    locale: "es-419",
    success_url: `${site}/cuenta?bienvenida=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/precios?cancelado=1`,
    metadata: { user_id: user.id },
  });
  return NextResponse.redirect(session.url!, 303);
}

// Tras iniciar sesión, el enlace mágico regresa aquí directo para continuar al pago sin otro clic.
export const GET = POST;
