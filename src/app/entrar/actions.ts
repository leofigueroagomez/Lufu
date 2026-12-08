"use server";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";

export async function sendMagicLink(_: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = String(form.get("next") ?? "/hoy");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Escribe un correo válido." };
  if (form.get("age") !== "on") return { ok: false, message: "Debes confirmar que eres mayor de 18 años." };

  let attribution: Record<string, string> = {};
  try { attribution = JSON.parse((await cookies()).get("lf_attr")?.value ?? "{}"); } catch { /* sin atribución */ }
  const origin = (await headers()).get("origin") ?? env.siteUrl();
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/hoy";

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
      data: { age_confirmed: "true", marketing_opt_in: form.get("marketing") === "on", attribution },
    },
  });
  if (error) return { ok: false, message: "No pudimos enviar el enlace. Intenta de nuevo en un minuto." };
  return { ok: true, message: `Te enviamos un enlace a ${email}. Ábrelo desde este dispositivo para entrar.` };
}
