import Link from "next/link";
import { formatAmerican, TIER_LABEL, type Market, type Selection, type Tier } from "@/lib/model/odds";
import { fmtKickoff, fmtPct, LEAGUE_LABEL, MARKET_LABEL, selectionLabel } from "@/lib/labels";

export interface PickRow {
  id: number;
  league_id: string;
  market: Market;
  selection: Selection;
  pick_date: string;
  model_prob: number;
  implied_prob: number;
  edge: number;
  tier: Tier;
  best_price: number;
  taken_price: number | null;
  closing_price?: number | null;
  clv?: number | null;
  result?: string;
  profit_units?: number | null;
  is_featured: boolean;
  day_rank: number | null;
  anomaly_flags?: string[];
  matches: {
    kickoff: string;
    slug: string;
    home_score?: number | null;
    away_score?: number | null;
    home: { name: string; short_name: string | null };
    away: { name: string; short_name: string | null };
  };
}

const TIER_STYLE: Record<Tier, string> = {
  max: "bg-brand-600 text-white",
  high: "bg-brand-500/90 text-white",
  medium: "bg-brand-100 text-brand-800",
  low: "bg-zinc-100 text-zinc-600",
  none: "bg-zinc-50 text-zinc-400",
};

export function TierBadge({ tier }: { tier: Tier }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${TIER_STYLE[tier]}`}>{TIER_LABEL[tier]}</span>;
}

/** Barra de edge: la lectura en 10 segundos. Escala a 10%. */
export function EdgeBar({ edge }: { edge: number }) {
  const w = Math.max(4, Math.min(100, (edge / 0.1) * 100));
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 text-right font-mono text-sm font-bold text-brand-700">{fmtPct(edge, 1, true)}</span>
      <span className="hidden h-2 w-24 overflow-hidden rounded-full bg-brand-100 sm:block">
        <span className="block h-full rounded-full bg-brand-600" style={{ width: `${w}%` }} />
      </span>
    </div>
  );
}

const RESULT_STYLE: Record<string, string> = { win: "text-brand-700", loss: "text-red-600", push: "text-zinc-500", void: "text-zinc-400", pending: "text-zinc-400" };
const RESULT_LABEL: Record<string, string> = { win: "Ganado", loss: "Perdido", push: "Push", void: "Anulado", pending: "Pendiente" };

export function PickTable({ picks, showResult = false, compact = false, trackable = false }: { picks: PickRow[]; showResult?: boolean; compact?: boolean; trackable?: boolean }) {
  if (!picks.length) return <p className="card p-6 text-sm text-muted">No hay picks con edge positivo para mostrar.</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-brand-900 text-left text-xs uppercase tracking-wide text-white">
          <tr>
            <th className="px-3 py-3">#</th>
            <th className="px-3 py-3">Pick</th>
            <th className="px-3 py-3">Mercado</th>
            <th className="px-3 py-3">Momio</th>
            <th className="px-3 py-3">Edge</th>
            {!compact && <th className="px-3 py-3">Modelo / Implícita</th>}
            {showResult ? <th className="px-3 py-3">CLV / Resultado</th> : <th className="px-3 py-3">Lectura</th>}
          </tr>
        </thead>
        <tbody>
          {picks.map((p, i) => {
            const price = Number(p.taken_price ?? p.best_price);
            const home = p.matches.home.name, away = p.matches.away.name;
            return (
              <tr key={p.id} className={`border-t border-brand-100 ${p.is_featured ? "bg-cream/50" : i % 2 ? "bg-brand-50/50" : ""}`}>
                <td className="px-3 py-3 font-mono text-muted">{p.day_rank ?? i + 1}</td>
                <td className="px-3 py-3">
                  <div className="font-bold">{selectionLabel(p.market, p.selection, home, away)}</div>
                  <Link href={`/pronosticos/${p.matches.slug}`} className="text-xs text-muted hover:underline">
                    {home} vs {away} · {LEAGUE_LABEL[p.league_id]} · {fmtKickoff(p.matches.kickoff)}
                  </Link>
                  {p.is_featured && <span className="ml-2 rounded bg-amber-100 px-1.5 text-[10px] font-bold uppercase text-amber-800">Destacado</span>}
                  {trackable && <Link href={`/tracker?pick=${p.id}`} className="ml-2 text-[11px] font-semibold text-brand-700 hover:underline">+ Tracker</Link>}
                </td>
                <td className="px-3 py-3 font-semibold">{MARKET_LABEL[p.market]}</td>
                <td className="px-3 py-3 font-mono">
                  {formatAmerican(price)}
                  <span className="block text-[11px] text-muted">{price.toFixed(2)}</span>
                </td>
                <td className="px-3 py-3"><EdgeBar edge={Number(p.edge)} /></td>
                {!compact && (
                  <td className="px-3 py-3 font-mono text-xs text-muted">
                    {fmtPct(p.model_prob)} / {fmtPct(p.implied_prob)}
                  </td>
                )}
                <td className="px-3 py-3">
                  {showResult ? (
                    <div className="text-xs">
                      <span className="font-mono">{p.clv === null || p.clv === undefined ? "—" : fmtPct(p.clv, 1, true)}</span>
                      <span className={`ml-2 font-bold ${RESULT_STYLE[p.result ?? "pending"]}`}>{RESULT_LABEL[p.result ?? "pending"]}</span>
                      {p.matches.home_score !== null && p.matches.home_score !== undefined && (
                        <span className="ml-2 text-muted">{p.matches.home_score}-{p.matches.away_score}</span>
                      )}
                    </div>
                  ) : (
                    <TierBadge tier={p.tier} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-brand-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
