import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { supabase, user: null, profile: null, subscription: null, isSubscriber: false, isAdmin: false };
  const [{ data: profile }, { data: subs }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const subscription = subs?.find((s) => ["trialing", "active"].includes(s.status)) ?? subs?.[0] ?? null;
  const isAdmin = Boolean(profile?.is_admin);
  const isSubscriber = isAdmin || Boolean(subscription && ["trialing", "active"].includes(subscription.status));
  return { supabase, user, profile, subscription, isSubscriber, isAdmin };
}

export async function requireUser(next: string) {
  const s = await getSession();
  if (!s.user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return s as typeof s & { user: NonNullable<typeof s.user> };
}

export async function requireAdmin() {
  const s = await requireUser("/admin");
  if (!s.isAdmin) redirect("/");
  return s;
}
