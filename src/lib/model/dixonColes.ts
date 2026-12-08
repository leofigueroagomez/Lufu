// Motor de goles esperados (Dixon-Coles con decaimiento temporal).
// Un solo modelo produce ML (1X2), Over 2.5 y BTTS: se deriva todo de la matriz de marcadores.

export interface MatchResult {
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  date: Date;
}

export interface DCParams {
  version: string;
  attack: Record<string, number>; // log-fuerza ofensiva
  defense: Record<string, number>; // log-fuerza defensiva (mayor = concede menos)
  homeAdv: number; // log
  base: number; // log tasa de goles base
  rho: number; // corrección Dixon-Coles para marcadores bajos
  xi: number; // decaimiento por día
  asOf: string;
  nMatches: number;
}

export interface FitOptions {
  xi?: number; // decaimiento por día (0.0019 ≈ vida media de 1 año)
  priorWeight?: number; // partidos "fantasma" contra rival promedio (encoge equipos con poca muestra)
  maxIter?: number;
  maxAgeDays?: number;
}

export const DC_VERSION = "dc-1.0";

/** Ajuste por máxima verosimilitud de Poisson con actualizaciones multiplicativas (estable y sin dependencias). */
export function fitDixonColes(matches: MatchResult[], asOf: Date, opts: FitOptions = {}): DCParams {
  const xi = opts.xi ?? 0.0019;
  const prior = opts.priorWeight ?? 3;
  const maxIter = opts.maxIter ?? 200;
  const maxAge = opts.maxAgeDays ?? 365 * 3;

  const data = matches
    .filter((m) => m.date < asOf)
    .map((m) => ({ ...m, w: Math.exp(-xi * ((asOf.getTime() - m.date.getTime()) / 86_400_000)) }))
    .filter((m) => (asOf.getTime() - m.date.getTime()) / 86_400_000 <= maxAge && m.w > 1e-4);

  if (data.length < 30) throw new Error(`Muy pocos partidos para ajustar el modelo (${data.length})`);

  const teams = [...new Set(data.flatMap((m) => [m.home, m.away]))];
  const att: Record<string, number> = Object.fromEntries(teams.map((t) => [t, 1]));
  const def: Record<string, number> = Object.fromEntries(teams.map((t) => [t, 1]));

  const totW = data.reduce((a, m) => a + m.w, 0);
  const avgHome = data.reduce((a, m) => a + m.w * m.homeGoals, 0) / totW;
  const avgAway = data.reduce((a, m) => a + m.w * m.awayGoals, 0) / totW;
  let base = Math.sqrt(avgHome * avgAway);
  let home = avgHome / base;

  for (let it = 0; it < maxIter; it++) {
    let maxDelta = 0;
    // Ataque: goles anotados / goles esperados dado el rival
    for (const t of teams) {
      let num = prior * base, den = prior * base;
      for (const m of data) {
        if (m.home === t) { num += m.w * m.homeGoals; den += m.w * base * home / def[m.away]; }
        else if (m.away === t) { num += m.w * m.awayGoals; den += m.w * base / def[m.home]; }
      }
      const v = num / den;
      maxDelta = Math.max(maxDelta, Math.abs(v - att[t]));
      att[t] = v;
    }
    // Defensa: goles esperados / goles concedidos (mayor = mejor defensa)
    for (const t of teams) {
      let num = prior * base, den = prior * base;
      for (const m of data) {
        if (m.home === t) { num += m.w * base * att[m.away]; den += m.w * m.awayGoals; }
        else if (m.away === t) { num += m.w * base * home * att[m.home]; den += m.w * m.homeGoals; }
      }
      const v = num / Math.max(den, 1e-9);
      maxDelta = Math.max(maxDelta, Math.abs(v - def[t]));
      def[t] = v;
    }
    // Normaliza (media geométrica = 1) para identificar el modelo
    const ga = Math.exp(teams.reduce((a, t) => a + Math.log(att[t]), 0) / teams.length);
    const gd = Math.exp(teams.reduce((a, t) => a + Math.log(def[t]), 0) / teams.length);
    for (const t of teams) { att[t] /= ga; def[t] /= gd; }
    // Ventaja local y tasa base (forma cerrada dados ataque/defensa):
    // E[goles local] = base·home·Σ att/def ; E[goles visita] = base·Σ att/def
    let H = 0, A = 0, sH = 0, sA = 0;
    for (const m of data) {
      H += m.w * m.homeGoals; sH += m.w * att[m.home] / def[m.away];
      A += m.w * m.awayGoals; sA += m.w * att[m.away] / def[m.home];
    }
    const newBase = A / sA;
    const newHome = H / sH / newBase;
    maxDelta = Math.max(maxDelta, Math.abs(newHome - home), Math.abs(newBase - base));
    base = newBase;
    home = newHome;
    if (maxDelta < 1e-7) break;
  }

  // rho por búsqueda en malla (máxima verosimilitud de la corrección DC)
  let bestRho = 0, bestLL = -Infinity;
  for (let rho = -0.2; rho <= 0.1001; rho += 0.005) {
    let ll = 0;
    for (const m of data) {
      const lh = base * home * att[m.home] / def[m.away];
      const la = base * att[m.away] / def[m.home];
      const tau = tauDC(m.homeGoals, m.awayGoals, lh, la, rho);
      if (tau <= 0) { ll = -Infinity; break; }
      ll += m.w * Math.log(tau);
    }
    if (ll > bestLL) { bestLL = ll; bestRho = rho; }
  }

  return {
    version: DC_VERSION,
    attack: Object.fromEntries(teams.map((t) => [t, Math.log(att[t])])),
    defense: Object.fromEntries(teams.map((t) => [t, Math.log(def[t])])),
    homeAdv: Math.log(home),
    base: Math.log(base),
    rho: Math.round(bestRho * 1000) / 1000,
    xi,
    asOf: asOf.toISOString(),
    nMatches: data.length,
  };
}

function tauDC(x: number, y: number, lh: number, la: number, rho: number): number {
  if (x === 0 && y === 0) return 1 - lh * la * rho;
  if (x === 0 && y === 1) return 1 + lh * rho;
  if (x === 1 && y === 0) return 1 + la * rho;
  if (x === 1 && y === 1) return 1 - rho;
  return 1;
}

function poissonPmf(k: number, l: number): number {
  let p = Math.exp(-l);
  for (let i = 1; i <= k; i++) p *= l / i;
  return p;
}

export interface MatchProbabilities {
  lambdaHome: number;
  lambdaAway: number;
  home: number; draw: number; away: number;
  over25: number; under25: number;
  bttsYes: number; bttsNo: number;
  mostLikelyScore: [number, number];
}

const MAX_GOALS = 10;

export function expectedGoals(p: DCParams, homeTeam: string, awayTeam: string): { lh: number; la: number } {
  // Equipo sin historial (recién ascendido): se trata como promedio ligeramente débil
  const aH = p.attack[homeTeam] ?? -0.1, dH = p.defense[homeTeam] ?? -0.1;
  const aA = p.attack[awayTeam] ?? -0.1, dA = p.defense[awayTeam] ?? -0.1;
  return {
    lh: Math.exp(p.base + p.homeAdv + aH - dA),
    la: Math.exp(p.base + aA - dH),
  };
}

export function predictMatch(p: DCParams, homeTeam: string, awayTeam: string): MatchProbabilities {
  const { lh, la } = expectedGoals(p, homeTeam, awayTeam);
  return probabilitiesFromLambdas(lh, la, p.rho);
}

export function probabilitiesFromLambdas(lh: number, la: number, rho = 0): MatchProbabilities {
  let home = 0, draw = 0, away = 0, over = 0, btts = 0, total = 0;
  let best: [number, number] = [0, 0], bestP = -1;
  for (let x = 0; x <= MAX_GOALS; x++) {
    for (let y = 0; y <= MAX_GOALS; y++) {
      const pr = poissonPmf(x, lh) * poissonPmf(y, la) * tauDC(x, y, lh, la, rho);
      total += pr;
      if (x > y) home += pr; else if (x === y) draw += pr; else away += pr;
      if (x + y > 2) over += pr;
      if (x > 0 && y > 0) btts += pr;
      if (pr > bestP) { bestP = pr; best = [x, y]; }
    }
  }
  return {
    lambdaHome: lh, lambdaAway: la,
    home: home / total, draw: draw / total, away: away / total,
    over25: over / total, under25: 1 - over / total,
    bttsYes: btts / total, bttsNo: 1 - btts / total,
    mostLikelyScore: best,
  };
}
