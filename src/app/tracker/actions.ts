"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export async function addBet(form: FormData) {
  const { supabase, user } = await requireUser("/tracker");
  const odds = Number(String(form.get("odds")).replace(",", "."));
  const stake = Number(String(form.get("stake")).replace(",", "."));
  const pickId = form.get("pick_id") ? Number(form.get("pick_id")) : null;
  const description = String(form.get("description") ?? "").trim().slice(0, 200);
  if (!(odds > 1) || !(stake > 0) || !description) redirect("/tracker?error=1");
  await supabase.from("user_bets").insert({
    user_id: user.id,
    pick_id: pickId,
    description,
    market: String(form.get("market") ?? "") || null,
    odds,
    stake,
    bookmaker: String(form.get("bookmaker") ?? "").slice(0, 60) || null,
    notes: String(form.get("notes") ?? "").slice(0, 500) || null,
  });
  revalidatePath("/tracker");
  redirect("/tracker");
}

export async function settleBet(form: FormData) {
  const { supabase, user } = await requireUser("/tracker");
  const id = Number(form.get("id"));
  const result = String(form.get("result"));
  if (!["win", "loss", "push", "void", "pending"].includes(result)) return;
  const { data: bet } = await supabase.from("user_bets").select("odds, stake").eq("id", id).eq("user_id", user.id).single();
  if (!bet) return;
  const profit = result === "win" ? Number(bet.stake) * (Number(bet.odds) - 1) : result === "loss" ? -Number(bet.stake) : result === "pending" ? null : 0;
  await supabase.from("user_bets").update({ result, profit: profit === null ? null : Math.round(profit * 100) / 100 }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/tracker");
}

export async function deleteBet(form: FormData) {
  const { supabase, user } = await requireUser("/tracker");
  await supabase.from("user_bets").delete().eq("id", Number(form.get("id"))).eq("user_id", user.id);
  revalidatePath("/tracker");
}
