"use client";
import { useActionState } from "react";
import { sendMagicLink } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(sendMagicLink, null);
  if (state?.ok) return <p className="rounded-lg bg-brand-50 p-4 text-sm font-semibold text-brand-800">{state.message}</p>;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-semibold">
        Correo electrónico
        <input name="email" type="email" required autoComplete="email" placeholder="tu@correo.com" className="input mt-1" />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input name="age" type="checkbox" required className="mt-1" />
        <span>Confirmo que soy mayor de 18 años y acepto los <a href="/legal/terminos" className="underline">términos</a> y el <a href="/legal/privacidad" className="underline">aviso de privacidad</a>.</span>
      </label>
      <label className="flex items-start gap-2 text-sm text-muted">
        <input name="marketing" type="checkbox" className="mt-1" />
        <span>Quiero recibir novedades y promociones (opcional).</span>
      </label>
      {state && !state.ok && <p className="text-sm font-semibold text-red-600">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full disabled:opacity-60">{pending ? "Enviando…" : "Enviarme el enlace de acceso"}</button>
      <p className="text-center text-xs text-muted">Sin contraseñas: te mandamos un enlace seguro a tu correo.</p>
    </form>
  );
}
