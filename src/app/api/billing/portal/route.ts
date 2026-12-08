import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { stripe } from "@/lib/billing/stripe";
import { env } from "@/lib/env";

/** Portal de Stripe: el suscriptor cambia tarjeta, descarga facturas o cancela sin intervención humana. */
export async function POST() {
  const { user } = await getSession();
  if (!user) return NextResponse.redirect(`${env.siteUrl()}/entrar?next=/cuenta`, 303);
  const { data } = await adminDb().from("customers").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (!data) return NextResponse.redirect(`${env.siteUrl()}/precios`, 303);
  const session = await stripe().billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${env.siteUrl()}/cuenta`, locale: "es-419" });
  return NextResponse.redirect(session.url, 303);
}
