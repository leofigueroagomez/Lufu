import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe, syncSubscription } from "@/lib/billing/stripe";
import { adminDb } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { sendEmail } from "@/lib/notify";
import { trackServerEvent } from "@/lib/analytics/server";
import { trialEndingEmail, welcomeEmail, paymentFailedEmail } from "@/lib/emails";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, sig ?? "", env.stripeWebhookSecret());
  } catch (e) {
    return NextResponse.json({ error: `Firma inválida: ${e instanceof Error ? e.message : e}` }, { status: 400 });
  }
  const db = adminDb();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.subscription) {
          const sub = await stripe().subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
          const userId = await syncSubscription(db, sub);
          const email = s.customer_details?.email ?? null;
          await trackServerEvent(sub.status === "trialing" ? "StartTrial" : "Subscribe", {
            email, userId, eventId: s.id, value: (s.amount_total ?? 0) / 100 || env.priceMxn(), currency: (s.currency ?? "mxn").toUpperCase(),
          });
          if (email) await sendEmail(email, "Bienvenido a Ludópatas Funcionales", welcomeEmail(sub.status === "trialing"));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(db, event.data.object);
        break;
      case "customer.subscription.trial_will_end": {
        const sub = event.data.object;
        const userId = await syncSubscription(db, sub);
        const { data: p } = await db.from("profiles").select("email").eq("id", userId).maybeSingle();
        if (p?.email) await sendEmail(p.email, "Tu prueba termina en 3 días", trialEndingEmail());
        break;
      }
      case "invoice.payment_failed": {
        const inv = event.data.object;
        if (inv.customer_email) await sendEmail(inv.customer_email, "No pudimos procesar tu pago", paymentFailedEmail(inv.hosted_invoice_url ?? `${env.siteUrl()}/cuenta`));
        break;
      }
    }
  } catch (e) {
    // 500 → Stripe reintenta automáticamente con backoff
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
