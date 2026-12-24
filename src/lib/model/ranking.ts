// Ranking por edge: convierte probabilidades del modelo + momios en la tabla del día.
import { edgeOf, evOf, removeVig, tierOf, type Market, type Selection, type Tier, MARKET_SELECTIONS } from "./odds";

export interface PriceQuote {
  book: string;
  price: number;
  capturedAt: Date;
}

export type ModelProbs = Partial<Record<`${Market}:${Selection}`, number>>;

export interface Candidate {
  matchId: number;
  kickoff: Date;
  market: Market;
  selection: Selection;
  modelProb: number;
  marketProb: number | null;
  bestPrice: number;
  bestBook: string;
  impliedProb: number;
  edge: number;
  ev: number;
  tier: Tier;
  anomalyFlags: string[];
}

export interface RankingConfig {
  /** Peso del consenso del mercado al mezclar con el modelo (0 = modelo puro). Reduce edges falsos. */
  marketBlend: number;
  minPrice: number;
  maxPrice: number;
  /** Edge por encima del cual se marca anomalía y se excluye de destacados hasta revisión. */
  anomalyEdge: number;
  staleHours: number;
  featuredMin: number;
  featuredMax: number;
  featuredMinEdge: number;
  maxFeaturedPerMatch: number;
}

export const DEFAULT_RANKING: RankingConfig = {
  marketBlend: 0.25,
  minPrice: 1.2,
  maxPrice: 8,
  anomalyEdge: 0.15,
  staleHours: 8,
  featuredMin: 5,
  featuredMax: 8,
  featuredMinEdge: 0.03,
  maxFeaturedPerMatch: 2,
};

/** Construye candidatos (todas las selecciones con momio disponible) para un partido. */
export function buildCandidates(
  matchId: number,
  kickoff: Date,
  probs: ModelProbs,
  quotes: Partial<Record<`${Market}:${Selection}`, PriceQuote[]>>,
  now: Date,
  cfg: RankingConfig = DEFAULT_RANKING,
): Candidate[] {
  const out: Candidate[] = [];
  for (const market of Object.keys(MARKET_SELECTIONS) as Market[]) {
    const sels = MARKET_SELECTIONS[market].filter((s) => probs[`${market}:${s}`] !== undefined);
    if (!sels.length) continue;

    // Consenso sin vig: por casa que cotiza todas las selecciones del mercado, luego promedio
    const books = new Map<string, Map<Selection, number>>();
    for (const s of sels) for (const q of quotes[`${market}:${s}`] ?? []) {
      if (!books.has(q.book)) books.set(q.book, new Map());
      books.get(q.book)!.set(s, q.price);
    }
    const fair: Partial<Record<Selection, number[]>> = {};
    for (const m of books.values()) {
      if (m.size !== sels.length) continue;
      const nv = removeVig(sels.map((s) => m.get(s)!));
      sels.forEach((s, i) => (fair[s] ??= []).push(nv[i]));
    }

    for (const s of sels) {
      const qs = quotes[`${market}:${s}`] ?? [];
      if (!qs.length) continue;
      const best = qs.reduce((a, b) => (b.price > a.price ? b : a));
      const raw = probs[`${market}:${s}`]!;
      const consensus = fair[s]?.length ? fair[s]!.reduce((a, b) => a + b, 0) / fair[s]!.length : null;
      const modelProb = consensus !== null ? (1 - cfg.marketBlend) * raw + cfg.marketBlend * consensus : raw;
      const edge = edgeOf(modelProb, best.price);
      const flags: string[] = [];
      if (edge >= cfg.anomalyEdge) flags.push("edge_extremo");
      if (best.price < cfg.minPrice || best.price > cfg.maxPrice) flags.push("momio_fuera_de_rango");
      if (consensus !== null && 1 / best.price < consensus * 0.88) flags.push("precio_atipico_vs_consenso");
      if ((now.getTime() - best.capturedAt.getTime()) / 3_600_000 > cfg.staleHours) flags.push("momio_viejo");
      out.push({
        matchId, kickoff, market, selection: s,
        modelProb, marketProb: consensus,
        bestPrice: best.price, bestBook: best.book,
        impliedProb: 1 / best.price,
        edge, ev: evOf(modelProb, best.price),
        tier: tierOf(edge),
        anomalyFlags: flags,
      });
    }
  }
  return out;
}

export interface RankedPick extends Candidate {
  dayRank: number;
  isFeatured: boolean;
}

/**
 * Ordena de mayor a menor edge y marca destacados (regla editorial: 5 a 8 de mayor edge).
 * No se "rellena": si solo 3 picks superan el umbral, solo 3 son destacados.
 */
export function rankDay(cands: Candidate[], cfg: RankingConfig = DEFAULT_RANKING): RankedPick[] {
  const positive = cands.filter((c) => c.edge > 0).sort((a, b) => b.edge - a.edge);
  const perMatch = new Map<number, number>();
  let featured = 0;
  return positive.map((c, i) => {
    let isFeatured = false;
    if (
      featured < cfg.featuredMax &&
      c.edge >= cfg.featuredMinEdge &&
      c.anomalyFlags.length === 0 &&
      (perMatch.get(c.matchId) ?? 0) < cfg.maxFeaturedPerMatch
    ) {
      isFeatured = true;
      featured++;
      perMatch.set(c.matchId, (perMatch.get(c.matchId) ?? 0) + 1);
    }
    return { ...c, dayRank: i + 1, isFeatured };
  });
}
