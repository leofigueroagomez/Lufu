import Stripe from "stripe";
import { env } from "@/lib/env";
import type { Db } from "@/lib/pipeline/db";

let _stripe: Stripe | null = null;
export function stripe() {
  _stripe ??= new Stripe(env.stripeSecretKey(), { appInfo: { name: "ludopatas-funcionales" } });
  return _stripe;
}

/** Obtiene o crea el cliente de Stripe ligado al usuario. */
export async function ensureCustomer(db: Db, userId: string, email: string | undefined): Promise<string> {
  const { data } = await db.from("customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (data?.stripe_customer_id) return data.stripe_customer_id;
  const customer = await stripe().customers.create({ email, metadata: { user_id: userId } });
  await db.from("customers").upsert({ user_id: userId, stripe_customer_id: customer.id });
  return customer.id;
}

const ts = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** Refleja una suscripción de Stripe en la base (fuente de verdad del acceso). */
export async function syncSubscription(db: Db, sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = sub.metadata?.user_id;
  if (!userId) {
    const { data } = await db.from("customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
    userId = data?.user_id;
  }
  if (!userId) throw new Error(`Suscripción ${sub.id} sin usuario asociado`);
  const item = sub.items.data[0];
  const { error } = await db.from("subscriptions").upsert({
    id: sub.id,
    user_id: userId,
    status: sub.status,
    price_id: item?.price.id ?? null,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: ts(item?.current_period_end),
    trial_end: ts(sub.trial_end),
    canceled_at: ts(sub.canceled_at),
  });
  if (error) throw error;
  return userId;
}
