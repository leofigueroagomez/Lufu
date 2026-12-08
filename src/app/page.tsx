import Link from "next/link";
import { Stat } from "@/components/picks";
import { summarize, todayTeaser, trackRecord } from "@/lib/queries";
import { fmtPct } from "@/lib/labels";
import { FAQ, FaqList, faqJsonLd } from "@/components/faq";
import { PriceCard } from "@/components/pricing";

async function loadStats() {
  try {
    const [rows, teaser] = await Promise.all([trackRecord(), todayTeaser()]);
    return { s: summarize(rows), teaser };
  } catch {
    return null;
  }
}

const EXAMPLE = [
  { n: 1, pick: "Partido A — Ambos anotan: Sí", market: "BTTS", edge: "+8.4%", read: "Señal máxima del día" },
  { n: 2, pick: "Partido B — Más de 2.5 goles", market: "Over 2.5", edge: "+6.1%", read: "Señal alta" },
  { n: 3, pick: "Partido C — Gana local", market: "ML", edge: "+4.3%", read: "Señal media" },
  { n: 4, pick: "Partido D — Ambos anotan: Sí", market: "BTTS", edge: "+2.2%", read: "Visible, sin alerta" },
];

export default async function Home() {
  const data = await loadStats();
  const s = data?.s;
  const hasHistory = Boolean(s && s.settled >= 30);

  return (
    <>
      <section className="bg-brand-900 text-white">
        <div className="container-lf grid gap-10 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-300">Liga MX · NFL · Clausura 2027</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight md:text-6xl">
              Picks ordenados por <span className="text-brand-300">edge</span>, no por corazonada.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-brand-100/90">
              Cada día, todos los picks de ML, Over 2.5 y BTTS calificados y ordenados de mayor a menor valor.
              En 10 segundos ves dónde está la ventaja más alta del día.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/precios" className="btn-primary text-base">Empieza tu prueba de 7 días</Link>
              <Link href="/historial" className="btn-ghost border-white/30 text-base text-white hover:bg-white/10">Ver historial público</Link>
            </div>
            <p className="mt-4 text-xs text-brand-100/70">Cancela en un clic. +18. Probabilidad, no certeza.</p>
          </div>
          <div className="rounded-2xl bg-white p-5 text-ink shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold">Así se ve un día normal</p>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">Formato ilustrativo</span>
            </div>
            <table className="w-full text-sm">
              <tbody>
                {EXAMPLE.map((r) => (
                  <tr key={r.n} className="border-t border-brand-100">
                    <td className="py-2 pr-2 font-mono text-muted">{r.n}</td>
                    <td className="py-2 pr-2"><div className="font-semibold">{r.pick}</div><div className="text-xs text-muted">{r.market}</div></td>
                    <td className="py-2 pr-2 font-mono font-bold text-brand-700">{r.edge}</td>
                    <td className="py-2 text-xs text-muted">{r.read}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data?.teaser.count ? (
              <p className="mt-4 rounded-lg bg-brand-50 p-3 text-sm">
                <b>Hoy hay {data.teaser.count} picks con edge positivo.</b> El más alto: <b className="text-brand-700">{fmtPct(data.teaser.topEdge, 1, true)}</b>.{" "}
                <Link href="/hoy" className="font-semibold text-brand-700 underline">Ver tabla</Link>
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {hasHistory && s && (
        <section className="container-lf -mt-8">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Picks liquidados" value={String(s.settled)} />
            <Stat label="ROI (stake plano)" value={fmtPct(s.roi, 1, true)} />
            <Stat label="CLV promedio" value={fmtPct(s.avgClv, 1, true)} hint="Momio tomado vs. cierre" />
            <Stat label="Le ganamos al cierre" value={fmtPct(s.beatClose, 0)} hint="de los picks" />
          </div>
        </section>
      )}

      <section className="container-lf py-20">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">01 · Cómo funciona</p>
        <h2 className="mt-2 text-3xl font-extrabold text-brand-900">El número manda, no la opinión</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            ["Probabilidad del modelo", "Un motor de goles esperados estima la distribución de marcadores de cada partido. De ahí salen ML, Over 2.5 y BTTS con calidad comparable."],
            ["Menos la del momio", "El momio trae una probabilidad implícita. La diferencia entre ambas es el edge: la ventaja que tienes (o no) al apostar ese precio."],
            ["Ordenado y medido", "La tabla se ordena por edge. Cada pick queda registrado con su momio y se compara contra el cierre (CLV). Sin borrar los malos días."],
          ].map(([t, d], i) => (
            <div key={t} className="card p-6">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 font-extrabold text-brand-800">{i + 1}</span>
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">
          ¿Quieres el detalle? Lee la <Link href="/metodologia" className="font-semibold text-brand-700 underline">metodología completa</Link>.
        </p>
      </section>

      <section className="bg-brand-50 py-20">
        <div className="container-lf grid items-start gap-10 md:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">02 · Por qué la gente renueva</p>
            <h2 className="mt-2 text-3xl font-extrabold text-brand-900">Una herramienta diaria, no un grupo de picks</h2>
            <ul className="mt-6 space-y-4">
              {[
                ["Ranking por edge cada día", "Todos los picks calificados, no solo los que conviene enseñar. Los 5 a 8 de mayor edge van destacados."],
                ["Historial transparente con CLV", "Resultado, ROI y momio de cierre por mercado y por liga. Público."],
                ["Alertas que importan", "Señales máximas y movimientos de línea a favor directo a tu Telegram."],
                ["Tu tracker personal", "Registra tus apuestas, sigue tu ROI y compara tu momio contra el cierre."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-1 text-brand-600">●</span>
                  <div><p className="font-bold">{t}</p><p className="text-sm text-muted">{d}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <PriceCard />
        </div>
      </section>

      <section className="container-lf py-20">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">03 · Preguntas frecuentes</p>
        <h2 className="mt-2 text-3xl font-extrabold text-brand-900">Lo que todos preguntan</h2>
        <FaqList items={FAQ} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ)) }} />
      </section>

      <section className="container-lf">
        <div className="rounded-2xl bg-brand-900 px-6 py-12 text-center text-white">
          <h2 className="text-3xl font-extrabold">La Jornada 1 del Clausura arranca el 8 de enero</h2>
          <p className="mx-auto mt-3 max-w-xl text-brand-100/90">Llega con la tabla abierta, no con corazonadas.</p>
          <Link href="/precios" className="btn-primary mt-6 text-base">Probar 7 días gratis</Link>
        </div>
      </section>
    </>
  );
}
