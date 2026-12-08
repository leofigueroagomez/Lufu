import type { Metadata } from "next";
import { PickTable, Stat } from "@/components/picks";
import { publicHistorySources, recentSettled, summarize, trackRecord } from "@/lib/queries";
import { fmtPct, LEAGUE_LABEL, MARKET_LABEL } from "@/lib/labels";
import type { Market } from "@/lib/model/odds";

export const metadata: Metadata = {
  title: "Historial y CLV",
  description: "Historial público de todos nuestros picks: resultados, ROI y CLV (momio tomado vs. cierre) por mercado y por liga.",
  alternates: { canonical: "/historial" },
};

export default async function Historial() {
  const sources = await publicHistorySources().catch(() => ["live"]);
  const [rows, recent] = await Promise.all([trackRecord(sources).catch(() => []), recentSettled(sources).catch(() => [])]);
  const all = summarize(rows);
  const featured = summarize(rows.filter((r) => r.is_featured));
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = `${r.league_id}|${r.market}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  return (
    <div className="container-lf py-12">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">Transparencia</p>
      <h1 className="mt-1 text-3xl font-extrabold text-brand-900">Historial completo, sin borrar los días malos</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Cada pick se registra con su momio al publicarse y se compara contra el momio de cierre. ROI con stake plano de 1 unidad.
        {sources.includes("backtest") && " Incluye picks de backtest (modelo aplicado a partidos ya jugados, marcados como tal)."}
      </p>

      {all.settled === 0 ? (
        <p className="card mt-8 p-6 text-muted">El historial oficial empieza a contarse con los primeros partidos publicados. Vuelve después de la Jornada 1.</p>
      ) : (
        <>
          <div className="mt-8 grid gap-3 sm:grid-cols-4">
            <Stat label="Picks liquidados" value={String(all.settled)} hint={`${fmtPct(all.hitRate, 0)} acertados`} />
            <Stat label="Unidades" value={`${all.units > 0 ? "+" : ""}${all.units.toFixed(2)}u`} hint={`ROI ${fmtPct(all.roi, 1, true)}`} />
            <Stat label="CLV promedio" value={fmtPct(all.avgClv, 2, true)} hint={`Le ganamos al cierre en ${fmtPct(all.beatClose, 0)}`} />
            <Stat label="Solo destacados" value={fmtPct(featured.roi, 1, true)} hint={`${featured.settled} picks · ROI`} />
          </div>
          <div className="card mt-6 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-brand-900 text-left text-xs uppercase text-white">
                <tr><th className="px-3 py-3">Liga</th><th className="px-3 py-3">Mercado</th><th className="px-3 py-3">Picks</th><th className="px-3 py-3">Acierto</th><th className="px-3 py-3">Unidades</th><th className="px-3 py-3">ROI</th><th className="px-3 py-3">CLV</th></tr>
              </thead>
              <tbody>
                {[...groups.entries()].map(([k, g]) => {
                  const s = summarize(g);
                  const [league, market] = k.split("|");
                  return (
                    <tr key={k} className="border-t border-brand-100">
                      <td className="px-3 py-2">{LEAGUE_LABEL[league]}</td>
                      <td className="px-3 py-2 font-semibold">{MARKET_LABEL[market as Market]}</td>
                      <td className="px-3 py-2">{s.settled}</td>
                      <td className="px-3 py-2">{fmtPct(s.hitRate, 0)}</td>
                      <td className="px-3 py-2 font-mono">{s.units.toFixed(2)}</td>
                      <td className={`px-3 py-2 font-mono ${Number(s.roi) >= 0 ? "text-brand-700" : "text-red-600"}`}>{fmtPct(s.roi, 1, true)}</td>
                      <td className="px-3 py-2 font-mono">{fmtPct(s.avgClv, 2, true)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <h2 className="mb-3 mt-10 text-lg font-extrabold text-brand-900">Últimos picks liquidados</h2>
          <PickTable picks={recent} showResult compact />
        </>
      )}
    </div>
  );
}
