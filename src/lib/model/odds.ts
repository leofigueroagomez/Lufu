// Utilidades de momios: conversión, vig, edge, CLV y señales.

export type Market = "ml" | "ou25" | "btts";
export type Selection = "home" | "draw" | "away" | "over" | "under" | "yes" | "no";
export type Tier = "max" | "high" | "medium" | "low" | "none";

export const MARKET_SELECTIONS: Record<Market, Selection[]> = {
  ml: ["home", "draw", "away"],
  ou25: ["over", "under"],
  btts: ["yes", "no"],
};

export function americanToDecimal(american: number): number {
  if (!Number.isFinite(american) || american === 0) throw new Error(`Momio americano inválido: ${american}`);
  return american > 0 ? 1 + american / 100 : 1 + 100 / Math.abs(american);
}

export function decimalToAmerican(dec: number): number {
  if (dec <= 1) throw new Error(`Momio decimal inválido: ${dec}`);
  return dec >= 2 ? Math.round((dec - 1) * 100) : Math.round(-100 / (dec - 1));
}

export function formatAmerican(dec: number): string {
  const a = decimalToAmerican(dec);
  return a > 0 ? `+${a}` : `${a}`;
}

export const impliedProb = (price: number) => 1 / price;

/** Quita el margen de la casa normalizando proporcionalmente. */
export function removeVig(prices: number[]): number[] {
  const inv = prices.map((p) => 1 / p);
  const total = inv.reduce((a, b) => a + b, 0);
  return inv.map((x) => x / total);
}

/** Edge = prob. del modelo − prob. implícita del momio (definición del plan). */
export const edgeOf = (modelProb: number, price: number) => modelProb - 1 / price;

/** Valor esperado por unidad apostada. */
export const evOf = (modelProb: number, price: number) => modelProb * price - 1;

/** CLV: cuánto mejor fue el momio tomado frente al de cierre (positivo = le ganaste al mercado). */
export const clvOf = (takenPrice: number, closingPrice: number) => takenPrice / closingPrice - 1;

export const TIER_THRESHOLDS = { max: 0.07, high: 0.05, medium: 0.03 } as const;

export function tierOf(edge: number): Tier {
  if (edge >= TIER_THRESHOLDS.max) return "max";
  if (edge >= TIER_THRESHOLDS.high) return "high";
  if (edge >= TIER_THRESHOLDS.medium) return "medium";
  if (edge > 0) return "low";
  return "none";
}

export const TIER_LABEL: Record<Tier, string> = {
  max: "Señal máxima",
  high: "Señal alta",
  medium: "Señal media",
  low: "Visible, sin alerta",
  none: "Sin valor",
};

export function settle(market: Market, selection: Selection, home: number, away: number): "win" | "loss" {
  switch (market) {
    case "ml":
      return (selection === "home" && home > away) || (selection === "away" && away > home) || (selection === "draw" && home === away)
        ? "win"
        : "loss";
    case "ou25":
      return (selection === "over") === home + away > 2.5 ? "win" : "loss";
    case "btts":
      return (selection === "yes") === (home > 0 && away > 0) ? "win" : "loss";
  }
}

/** Ganancia en unidades con stake plano de 1u. */
export const profitUnits = (result: "win" | "loss" | "push" | "void", price: number) =>
  result === "win" ? price - 1 : result === "loss" ? -1 : 0;
