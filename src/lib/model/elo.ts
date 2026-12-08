// Modelo NFL: Elo con margen de victoria (estilo 538), reversión a la media entre temporadas.
// Solo ML en el MVP (la NFL no tiene Over 2.5 / BTTS).

export interface NflGame {
  season: number;
  date: Date;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  neutral?: boolean;
}

export interface EloParams {
  version: string;
  ratings: Record<string, number>;
  homeAdv: number;
  k: number;
  lastSeason: number;
  asOf: string;
  nGames: number;
}

export const ELO_VERSION = "elo-1.0";
const MEAN = 1500;

export function eloWinProb(diff: number): number {
  return 1 / (1 + Math.pow(10, -diff / 400));
}

export function fitElo(games: NflGame[], asOf: Date, opts: { k?: number; homeAdv?: number; revert?: number } = {}): EloParams {
  const k = opts.k ?? 20;
  const homeAdv = opts.homeAdv ?? 48;
  const revert = opts.revert ?? 1 / 3;
  const ratings: Record<string, number> = {};
  const sorted = games.filter((g) => g.date < asOf).sort((a, b) => a.date.getTime() - b.date.getTime());
  let season = sorted[0]?.season ?? 0;
  const r = (t: string) => (ratings[t] ??= MEAN);

  for (const g of sorted) {
    if (g.season !== season) {
      for (const t of Object.keys(ratings)) ratings[t] = ratings[t] * (1 - revert) + MEAN * revert;
      season = g.season;
    }
    const diff = r(g.home) - r(g.away) + (g.neutral ? 0 : homeAdv);
    const expHome = eloWinProb(diff);
    const margin = g.homeScore - g.awayScore;
    const actual = margin > 0 ? 1 : margin < 0 ? 0 : 0.5;
    const winnerDiff = margin > 0 ? diff : -diff;
    const movMult = Math.log(Math.abs(margin) + 1) * (2.2 / (winnerDiff * 0.001 + 2.2));
    const delta = k * (margin === 0 ? 1 : movMult) * (actual - expHome);
    ratings[g.home] += delta;
    ratings[g.away] -= delta;
  }

  return { version: ELO_VERSION, ratings, homeAdv, k, lastSeason: season, asOf: asOf.toISOString(), nGames: sorted.length };
}

export function predictNfl(p: EloParams, home: string, away: string, season: number, neutral = false): { home: number; away: number } {
  // Si ya cambió la temporada respecto al ajuste, aplica la reversión pendiente
  const adj = (x: number) => (season > p.lastSeason ? x * (2 / 3) + MEAN / 3 : x);
  const diff = adj(p.ratings[home] ?? MEAN) - adj(p.ratings[away] ?? MEAN) + (neutral ? 0 : p.homeAdv);
  const ph = eloWinProb(diff);
  return { home: ph, away: 1 - ph };
}
