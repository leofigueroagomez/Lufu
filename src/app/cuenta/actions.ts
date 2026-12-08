"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function updatePreferences(form: FormData) {
  const { supabase, user } = await requireUser("/cuenta");
  const channel = String(form.get("alert_channel"));
  const whatsapp = String(form.get("whatsapp_number") ?? "").replace(/[^\d+]/g, "").slice(0, 16) || null;
  await supabase
    .from("profiles")
    .update({
      alert_channel: ["telegram", "whatsapp", "email", "none"].includes(channel) ? channel : "telegram",
      whatsapp_number: whatsapp,
      marketing_opt_in: form.get("marketing") === "on",
    })
    .eq("id", user.id);
  revalidatePath("/cuenta");
}
