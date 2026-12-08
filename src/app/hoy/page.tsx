import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { todayTeaser, upcomingPicks } from "@/lib/queries";
import { PickTable } from "@/components/picks";
import { fmtDateLong, fmtPct } from "@/lib/labels";
import { adminDb } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Ranking de hoy",
  description: "Los picks de hoy de Liga MX y NFL ordenados por edge: ML, Over 2.5 y BTTS.",
  alternates: { canonical: "/hoy" },
};

async function approvedContent(date: string) {
  const { data } = await adminDb()
    .from("content_items")
    .select("kind, pick_id, title, body")
    .eq("content_date", date)
    .in("kind", ["daily_summary", "pick_analysis"])
    .in("status", ["approved", "published"]);
  return data ?? [];
}

export default async function Hoy() {
  const { user, isSubscriber, isAdmin } = await getSession();

  if (!isSubscriber) {
    const t = await todayTeaser().catch(() => null);
    return (
      <div className="container-lf py-12">
        <h1 className="text-3xl font-extrabold text-brand-900">Ranking de hoy</h1>
        <div className="relative mt-6 overflow-hidden rounded-2xl border border-brand-100">
          <div aria-hidden className="pointer-events-none select-none p-6 blur-sm">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between border-b border-brand-100 py-3">
                <span className="h-4 w-64 rounded bg-brand-100" />
                <span className="h-4 w-16 rounded bg-brand-100" />
              </div>
            ))}
          </div>
          <div className="absolute inset-0 grid place-items-center bg-white/60 p-6 text-center">
            <div>
              {t?.count ? (
                <p className="text-lg">
                  <b>{t.count} picks con edge positivo</b> para {t.date ? fmtDateLong(t.date) : "hoy"}.
                  <br />El edge más alto: <b className="text-brand-700">{fmtPct(t.topEdge, 1, true)}</b>
                  {t.maxSignals ? <> · {t.maxSignals} señal{t.maxSignals > 1 ? "es" : ""} máxima{t.maxSignals > 1 ? "s" : ""}</> : null}
                </p>
              ) : (
                <p className="text-lg">El ranking se publica cada día a las 10:00 (hora del centro).</p>
              )}
              <Link href={user ? "/precios" : "/api/checkout"} className="btn-primary mt-5">Ver la tabla completa · 7 días gratis</Link>
              <p className="mt-3 text-xs text-muted">¿Ya tienes cuenta? <Link href="/entrar?next=/hoy" className="underline">Entra</Link></p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { date, picks, mode } = await upcomingPicks({ admin: isAdmin });
  const content = date ? await approvedContent(date) : [];
  const summary = content.find((c) => c.kind === "daily_summary");
  const featured = picks.filter((p) => p.is_featured);

  return (
    <div className="container-lf py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">Ranking por edge</p>
          <h1 className="mt-1 text-3xl font-extrabold capitalize text-brand-900">{date ? fmtDateLong(date) : "Sin partidos próximos"}</h1>
        </div>
        <p className="text-sm text-muted">{picks.length} picks con edge positivo · {featured.length} destacados</p>
      </div>
      {isAdmin && mode === "shadow" && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Modo sombra: los suscriptores aún no ven esta tabla. Cámbialo en /admin.</p>
      )}
      {!date && <p className="card mt-8 p-6 text-muted">{mode === "live" ? "No hay picks con valor para los próximos días. Vuelve mañana a las 10:00." : "Arrancamos con la Jornada 1 del Clausura 2027 (viernes 8 de enero). Ya tienes tu lugar."}</p>}

      {summary && (
        <article className="card mt-6 bg-brand-50/60 p-6">
          <h2 className="font-extrabold text-brand-900">{summary.title}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{summary.body}</p>
        </article>
      )}

      {featured.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-extrabold text-brand-900">Destacados del día</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {featured.map((p) => {
              const a = content.find((c) => c.kind === "pick_analysis" && c.pick_id === p.id);
              return a ? (
                <div key={p.id} className="card p-4 text-sm">
                  <p className="font-bold">{a.title}</p>
                  <p className="mt-1 text-muted">{a.body}</p>
                </div>
              ) : null;
            })}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-extrabold text-brand-900">Tabla completa</h2>
        <PickTable picks={picks} trackable />
        <p className="mt-3 text-xs text-muted">
          Edge = prob. del modelo − prob. implícita del mejor momio disponible. Verifica el momio en tu casa antes de apostar: si paga menos, el edge es menor.
          Los picks se registran oficialmente a las 10:00 (o 2 h antes del partido) con el momio de ese momento.
        </p>
      </section>
    </div>
  );
}
