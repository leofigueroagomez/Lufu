import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { updatePreferences } from "./actions";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

const STATUS: Record<string, string> = {
  trialing: "En prueba gratis", active: "Activa", past_due: "Pago pendiente", canceled: "Cancelada",
  unpaid: "Sin pago", incomplete: "Incompleta", incomplete_expired: "Expirada", paused: "Pausada",
};

export default async function Cuenta({ searchParams }: PageProps<"/cuenta">) {
  const sp = await searchParams;
  const { user, profile, subscription, isSubscriber } = await requireUser("/cuenta");
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "—");

  return (
    <div className="container-lf max-w-3xl py-12">
      {sp.bienvenida && (
        <div className="mb-6 rounded-xl bg-brand-600 p-5 text-white">
          <p className="text-lg font-extrabold">¡Bienvenido! Tu acceso ya está activo.</p>
          <p className="text-sm text-white/90">Siguiente paso: liga Telegram abajo para recibir las señales máximas. Luego ve la <Link href="/hoy" className="underline">tabla de hoy</Link>.</p>
        </div>
      )}
      <h1 className="text-3xl font-extrabold text-brand-900">Mi cuenta</h1>
      <p className="mt-1 text-sm text-muted">{user.email}</p>

      <section className="card mt-8 p-6">
        <h2 className="font-extrabold">Suscripción</h2>
        {subscription ? (
          <div className="mt-3 space-y-1 text-sm">
            <p>Estado: <b>{STATUS[subscription.status] ?? subscription.status}</b>{subscription.cancel_at_period_end && " · se cancela al final del periodo"}</p>
            {subscription.status === "trialing" && <p>La prueba termina el <b>{fmt(subscription.trial_end)}</b>.</p>}
            <p>Periodo actual hasta: {fmt(subscription.current_period_end)}</p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Aún no tienes suscripción.</p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          {subscription ? (
            <form action="/api/billing/portal" method="post"><button className="btn-ghost">Cambiar tarjeta, facturas o cancelar</button></form>
          ) : null}
          {!isSubscriber && <Link href="/precios" className="btn-primary">Empezar prueba de 7 días</Link>}
        </div>
      </section>

      <section className="card mt-6 p-6">
        <h2 className="font-extrabold">Alertas</h2>
        <p className="mt-1 text-sm text-muted">Te avisamos solo de lo importante: señales máximas y movimientos de línea a favor.</p>
        <div className="mt-4 rounded-lg bg-brand-50 p-4 text-sm">
          {profile?.telegram_chat_id ? (
            <p>✅ Telegram ligado. Escribe <code>/stop</code> al bot para pausar.</p>
          ) : bot && profile?.telegram_link_token ? (
            <a className="btn-primary" href={`https://t.me/${bot}?start=${profile.telegram_link_token}`} target="_blank" rel="noreferrer">Ligar Telegram en 1 clic</a>
          ) : (
            <p className="text-muted">Telegram estará disponible pronto.</p>
          )}
        </div>
        <form action={updatePreferences} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Canal preferido
            <select name="alert_channel" defaultValue={profile?.alert_channel ?? "telegram"} className="input mt-1">
              <option value="telegram">Telegram</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Correo</option>
              <option value="none">Sin alertas</option>
            </select>
          </label>
          <label className="text-sm font-semibold">WhatsApp (opcional)
            <input name="whatsapp_number" defaultValue={profile?.whatsapp_number ?? ""} placeholder="+52 55 1234 5678" className="input mt-1" />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="marketing" defaultChecked={profile?.marketing_opt_in} /> Recibir novedades y promociones
          </label>
          <button className="btn-ghost sm:col-span-2 sm:justify-self-start">Guardar preferencias</button>
        </form>
      </section>

      <form action="/auth/signout" method="post" className="mt-8">
        <button className="text-sm text-muted underline">Cerrar sesión</button>
      </form>
    </div>
  );
}
