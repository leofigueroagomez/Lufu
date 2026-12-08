import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { Stat } from "@/components/picks";
import { fmtPct, MARKET_LABEL, selectionLabel } from "@/lib/labels";
import { formatAmerican, americanToDecimal, type Market, type Selection } from "@/lib/model/odds";
import { addBet, deleteBet, settleBet } from "./actions";
import { adminDb } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Mi tracker", robots: { index: false } };

const RES: Record<string, string> = { pending: "Pendiente", win: "Ganada", loss: "Perdida", push: "Push", void: "Anulada" };

export default async function Tracker({ searchParams }: PageProps<"/tracker">) {
  const sp = await searchParams;
  const { supabase, user, isSubscriber } = await requireUser("/tracker");
  const { data: bets } = await supabase.from("user_bets").select("*").eq("user_id", user.id).order("placed_at", { ascending: false }).limit(500);
  const list = bets ?? [];

  let prefill: { id: number; description: string; market: string; odds: number } | null = null;
  if (sp.pick && isSubscriber) {
    const { data: p } = await adminDb()
      .from("picks")
      .select("id, market, selection, best_price, taken_price, matches(home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name))")
      .eq("id", Number(sp.pick))
      .maybeSingle();
    if (p) {
      const m = p.matches as unknown as { home: { name: string }; away: { name: string } };
      prefill = {
        id: p.id,
        market: p.market,
        odds: Number(p.taken_price ?? p.best_price),
        description: `${m.home.name} vs ${m.away.name} — ${selectionLabel(p.market as Market, p.selection as Selection, m.home.name, m.away.name)}`,
      };
    }
  }

  const settled = list.filter((b) => ["win", "loss", "push"].includes(b.result));
  const staked = settled.reduce((a, b) => a + Number(b.stake), 0);
  const profit = settled.reduce((a, b) => a + Number(b.profit ?? 0), 0);
  const withClose = list.filter((b) => b.closing_odds);
  const avgClv = withClose.length ? withClose.reduce((a, b) => a + (Number(b.odds) / Number(b.closing_odds) - 1), 0) / withClose.length : null;

  return (
    <div className="container-lf py-12">
      <h1 className="text-3xl font-extrabold text-brand-900">Mi tracker</h1>
      <p className="mt-1 text-sm text-muted">Registra tus apuestas, sigue tu ROI y compara tu momio contra el cierre. Solo tú ves esta información.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <Stat label="Apuestas" value={String(list.length)} hint={`${settled.length} liquidadas`} />
        <Stat label="Ganancia" value={`$${profit.toFixed(2)}`} />
        <Stat label="ROI" value={staked ? fmtPct(profit / staked, 1, true) : "—"} />
        <Stat label="Tu CLV promedio" value={fmtPct(avgClv, 1, true)} hint="Tu momio vs. el cierre" />
      </div>

      <form action={addBet} className="card mt-8 grid gap-3 p-6 sm:grid-cols-6">
        <h2 className="font-extrabold sm:col-span-6">Registrar apuesta</h2>
        {sp.error && <p className="text-sm text-red-600 sm:col-span-6">Revisa los datos: momio decimal mayor a 1 y monto mayor a 0.</p>}
        <input type="hidden" name="pick_id" value={prefill?.id ?? ""} />
        <input type="hidden" name="market" value={prefill?.market ?? ""} />
        <label className="text-sm font-semibold sm:col-span-3">Apuesta
          <input name="description" required defaultValue={prefill?.description} placeholder="América vs Chivas — Ambos anotan: Sí" className="input mt-1" />
        </label>
        <label className="text-sm font-semibold">Momio (decimal)
          <input name="odds" required inputMode="decimal" defaultValue={prefill?.odds} placeholder="1.95" className="input mt-1" />
        </label>
        <label className="text-sm font-semibold">Monto (MXN)
          <input name="stake" required inputMode="decimal" placeholder="200" className="input mt-1" />
        </label>
        <label className="text-sm font-semibold">Casa
          <input name="bookmaker" placeholder="Caliente" className="input mt-1" />
        </label>
        <p className="text-xs text-muted sm:col-span-5">
          ¿Tu momio es americano? −110 = {americanToDecimal(-110).toFixed(2)}, +150 = {americanToDecimal(150).toFixed(2)}.
          {prefill && " Las apuestas ligadas a un pick se liquidan solas y heredan el momio de cierre."}
        </p>
        <button className="btn-primary sm:col-span-1">Guardar</button>
      </form>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-brand-900 text-left text-xs uppercase text-white">
            <tr><th className="px-3 py-3">Apuesta</th><th className="px-3 py-3">Momio</th><th className="px-3 py-3">Monto</th><th className="px-3 py-3">Cierre / CLV</th><th className="px-3 py-3">Resultado</th><th className="px-3 py-3" /></tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted">Aún no registras apuestas.</td></tr>}
            {list.map((b) => (
              <tr key={b.id} className="border-t border-brand-100">
                <td className="px-3 py-2">
                  <div className="font-semibold">{b.description}</div>
                  <div className="text-xs text-muted">{new Date(b.placed_at).toLocaleDateString("es-MX")}{b.bookmaker ? ` · ${b.bookmaker}` : ""}{b.market ? ` · ${MARKET_LABEL[b.market as Market] ?? b.market}` : ""}</div>
                </td>
                <td className="px-3 py-2 font-mono">{formatAmerican(Number(b.odds))}<span className="block text-[11px] text-muted">{Number(b.odds).toFixed(2)}</span></td>
                <td className="px-3 py-2 font-mono">${Number(b.stake).toFixed(0)}</td>
                <td className="px-3 py-2 font-mono text-xs">{b.closing_odds ? `${Number(b.closing_odds).toFixed(2)} · ${fmtPct(Number(b.odds) / Number(b.closing_odds) - 1, 1, true)}` : "—"}</td>
                <td className="px-3 py-2">
                  {b.pick_id ? (
                    <span className="text-xs font-semibold">{RES[b.result]}{b.profit !== null && ` (${Number(b.profit) >= 0 ? "+" : ""}${Number(b.profit).toFixed(0)})`}</span>
                  ) : (
                    <form action={settleBet} className="flex gap-1">
                      <input type="hidden" name="id" value={b.id} />
                      <select name="result" defaultValue={b.result} className="input !w-28 !py-1 text-xs">
                        {Object.entries(RES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <button className="text-xs font-semibold text-brand-700">OK</button>
                    </form>
                  )}
                </td>
                <td className="px-3 py-2 text-right">
                  <form action={deleteBet}><input type="hidden" name="id" value={b.id} /><button className="text-xs text-red-600">Borrar</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
