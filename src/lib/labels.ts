import type { Market, Selection } from "@/lib/model/odds";

export const MARKET_LABEL: Record<Market, string> = { ml: "ML", ou25: "Over/Under 2.5", btts: "BTTS" };
export const LEAGUE_LABEL: Record<string, string> = { ligamx: "Liga MX", ligamx_femenil: "Liga MX Femenil" };

export function selectionLabel(market: Market, sel: Selection, home: string, away: string): string {
  switch (`${market}:${sel}`) {
    case "ml:home": return `Gana ${home}`;
    case "ml:away": return `Gana ${away}`;
    case "ml:draw": return "Empate";
    case "ou25:over": return "Más de 2.5 goles";
    case "ou25:under": return "Menos de 2.5 goles";
    case "btts:yes": return "Ambos anotan: Sí";
    case "btts:no": return "Ambos anotan: No";
    default: return sel;
  }
}

export function fmtPct(x: number | null | undefined, digits = 1, sign = false): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return "—";
  const v = Number(x) * 100;
  return `${sign && v > 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

export function fmtKickoff(iso: string | Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}

export function fmtDateLong(isoDate: string): string {
  return new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${isoDate}T12:00:00Z`));
}
