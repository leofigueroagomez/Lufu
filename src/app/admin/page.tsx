import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { getSetting } from "@/lib/pipeline/db";
import { PICK_VIEW_SELECT } from "@/lib/pipeline/publish";
import { PickTable, Stat, type PickRow } from "@/components/picks";
import { summarize, trackRecord } from "@/lib/queries";
import { fmtPct } from "@/lib/labels";
import { approveAllContent, clearAnomaly, promoteShadow, reviewContent, runJobAction, saveSettings, uploadOverrides, voidPick } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const daysAgoIso = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();
const JOBS = ["ingest", "model", "lock", "closing", "settle", "content", "alerts", "health"] as const;

export default async function Admin() {
  await requireAdmin();
  const db = adminDb();
  const since7 = daysAgoIso(7);
  const [mode, autoApprove, blend, histSources, runs, content, anomalies, subs, signups, liveTR, btTR] = await Promise.all([
    getSetting(db, "publish_mode", "shadow"),
    getSetting(db, "auto_approve_content", false),
    getSetting(db, "market_blend", 0.5),
    getSetting<string[]>(db, "public_history_sources", ["live"]),
    db.from("pipeline_runs").select("*").order("started_at", { ascending: false }).limit(25),
    db.from("content_items").select("*").eq("status", "pending").order("created_at", { ascending: false }).limit(40),
    db.from("picks").select(PICK_VIEW_SELECT).eq("result", "pending").neq("anomaly_flags", "{}").limit(50),
    db.from("subscriptions").select("status, created_at, canceled_at"),
    db.from("profiles").select("attribution, created_at").gte("created_at", since7),
    trackRecord(["live"], ["published", "shadow"]),
    trackRecord(["backtest"], ["published", "shadow"]),
  ]);

  const subList = subs.data ?? [];
  const active = subList.filter((s) => s.status === "active").length;
  const trialing = subList.filter((s) => s.status === "trialing").length;
  const price = Number(process.env.NEXT_PUBLIC_PRICE_MXN ?? 249);
  const sources = new Map<string, number>();
  for (const p of signups.data ?? []) {
    const k = (p.attribution as Record<string, string>)?.utm_source ?? "directo";
    sources.set(k, (sources.get(k) ?? 0) + 1);
  }
  const liveSum = summarize(liveTR);
  const btSum = summarize(btTR);
  const { count: shadowCount } = await db.from("picks").select("id", { count: "exact", head: true }).eq("status", "shadow");

  return (
    <div className="container-lf py-10">
      <h1 className="text-3xl font-extrabold text-brand-900">Panel de supervisión</h1>
      <p className="text-sm text-muted">Rutina diaria (~30 min): revisa errores y anomalías, aprueba el contenido, listo.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-5">
        <Stat label="Activos" value={String(active)} />
        <Stat label="En prueba" value={String(trialing)} />
        <Stat label="MRR estimado" value={`$${(active * price).toLocaleString("es-MX")}`} />
        <Stat label="Registros 7 d" value={String(signups.data?.length ?? 0)} hint={[...sources].map(([k, v]) => `${k}: ${v}`).join(" · ")} />
        <Stat label="Modo" value={mode === "live" ? "EN VIVO" : "SOMBRA"} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="card p-4 text-sm">
          <p className="font-bold">Historial en vivo / sombra</p>
          <p className="mt-1 text-muted">{liveSum.settled} picks · ROI {fmtPct(liveSum.roi, 1, true)} · CLV {fmtPct(liveSum.avgClv, 2, true)} · {shadowCount ?? 0} en sombra sin publicar</p>
          <form action={promoteShadow} className="mt-2"><button className="btn-ghost !py-1 text-xs">Publicar historial en sombra</button></form>
        </div>
        <div className="card p-4 text-sm">
          <p className="font-bold">Backtest (precargado)</p>
          <p className="mt-1 text-muted">{btSum.settled} picks · ROI {fmtPct(btSum.roi, 1, true)} · acierto {fmtPct(btSum.hitRate, 0)}</p>
          <p className="mt-1 text-xs text-muted">Solo se muestra al público si activas “mostrar backtest”.</p>
        </div>
      </div>

      <section className="card mt-8 p-6">
        <h2 className="font-extrabold">Ajustes</h2>
        <form action={saveSettings} className="mt-4 grid gap-4 sm:grid-cols-4">
          <label className="text-sm font-semibold">Modo de publicación
            <select name="publish_mode" defaultValue={mode} className="input mt-1">
              <option value="shadow">Sombra (registra sin publicar)</option>
              <option value="live">En vivo (visible + alertas)</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Mezcla con mercado (0–0.9)
            <input name="market_blend" type="number" step="0.05" min="0" max="0.9" defaultValue={Number(blend)} className="input mt-1" />
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="auto_approve_content" defaultChecked={autoApprove === true} /> Auto-aprobar contenido sin alertas de lenguaje</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_backtest" defaultChecked={histSources.includes("backtest")} /> Mostrar backtest en historial público</label>
          <button className="btn-primary sm:col-span-4 sm:justify-self-start">Guardar ajustes</button>
        </form>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Contenido por aprobar ({content.data?.length ?? 0})</h2>
          {(content.data?.length ?? 0) > 0 && <form action={approveAllContent}><button className="btn-ghost !py-1 text-sm">Aprobar todo lo que pasó los filtros</button></form>}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {(content.data ?? []).map((c) => (
            <form key={c.id} action={reviewContent} className="card space-y-2 p-4 text-sm">
              <input type="hidden" name="id" value={c.id} />
              <p className="text-xs font-bold uppercase text-muted">{c.kind} · {c.channel} · {c.content_date}</p>
              {c.guardrail_flags?.length > 0 && <p className="rounded bg-red-50 p-2 text-xs text-red-700">⚠️ Lenguaje prohibido detectado: {c.guardrail_flags.join(", ")}</p>}
              {c.title && <p className="font-bold">{c.title}</p>}
              <textarea name="body" defaultValue={c.body} rows={5} className="input text-sm" />
              <div className="flex gap-2">
                <button name="decision" value="approve" className="btn-primary !py-1 text-xs">Aprobar</button>
                <button name="decision" value="reject" className="btn-ghost !py-1 text-xs">Rechazar</button>
              </div>
            </form>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-extrabold">Anomalías (excluidas de destacados)</h2>
        <PickTable picks={(anomalies.data ?? []) as unknown as PickRow[]} />
        <div className="mt-2 flex flex-wrap gap-2">
          {((anomalies.data ?? []) as unknown as PickRow[]).map((p) => (
            <div key={p.id} className="flex items-center gap-1 rounded border border-brand-100 px-2 py-1 text-xs">
              #{p.id} {p.anomaly_flags?.join(", ")}
              <form action={clearAnomaly}><input type="hidden" name="id" value={p.id} /><button className="ml-1 text-brand-700">ok</button></form>
              <form action={voidPick}><input type="hidden" name="id" value={p.id} /><button className="ml-1 text-red-600">anular</button></form>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-extrabold">Ejecutar paso del pipeline</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {JOBS.map((j) => (
              <form key={j} action={runJobAction}><input type="hidden" name="job" value={j} /><button className="btn-ghost !py-1 text-xs">{j}</button></form>
            ))}
          </div>
        </div>
        <form action={uploadOverrides} className="card p-6">
          <h2 className="font-extrabold">Probabilidades externas (tu modelo)</h2>
          <p className="mt-1 text-xs text-muted">CSV: match_id,market,selection,prob — ej. <code>123,btts,yes,0.58</code>. Tienen prioridad sobre el motor interno.</p>
          <textarea name="csv" rows={4} className="input mt-2 font-mono text-xs" />
          <button className="btn-ghost mt-2 !py-1 text-xs">Cargar</button>
        </form>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-extrabold">Últimas ejecuciones</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <tbody>
              {(runs.data ?? []).map((r) => (
                <tr key={r.id} className="border-t border-brand-100 align-top">
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(r.started_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })}</td>
                  <td className="px-3 py-2 font-bold">{r.job}</td>
                  <td className={`px-3 py-2 font-bold ${r.status === "error" ? "text-red-600" : r.status === "ok" ? "text-brand-700" : "text-muted"}`}>{r.status}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted">{r.error ?? JSON.stringify(r.details).slice(0, 220)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
