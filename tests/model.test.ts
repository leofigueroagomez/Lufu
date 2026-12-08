import { describe, expect, it } from "vitest";
import { fitDixonColes, predictMatch, probabilitiesFromLambdas, type MatchResult } from "@/lib/model/dixonColes";
import { fitElo, predictNfl } from "@/lib/model/elo";

// Generador determinista (LCG) para simular una liga con fuerzas conocidas
function rng(seed: number) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32); }
function poisson(l: number, r: () => number) { let k = 0, p = 1; const L = Math.exp(-l); do { k++; p *= r(); } while (p > L); return k - 1; }

describe("Dixon-Coles", () => {
  it("las probabilidades de cada mercado son coherentes", () => {
    const p = probabilitiesFromLambdas(1.6, 1.1, -0.05);
    expect(p.home + p.draw + p.away).toBeCloseTo(1, 6);
    expect(p.over25 + p.under25).toBeCloseTo(1, 6);
    expect(p.bttsYes + p.bttsNo).toBeCloseTo(1, 6);
    expect(p.home).toBeGreaterThan(p.away);
  });

  it("recupera el orden de fuerzas de una liga simulada", () => {
    const r = rng(42);
    const strength: Record<string, number> = { A: 0.4, B: 0.2, C: 0, D: -0.2, E: -0.4, F: 0.1 };
    const teams = Object.keys(strength);
    const matches: MatchResult[] = [];
    const start = new Date("2025-01-01T00:00:00Z").getTime();
    let day = 0;
    for (let round = 0; round < 12; round++)
      for (const h of teams) for (const a of teams) if (h !== a && r() < 0.5) {
        const lh = Math.exp(0.25 + 0.2 + strength[h] - strength[a] * 0.8);
        const la = Math.exp(0.25 + strength[a] - strength[h] * 0.8);
        matches.push({ home: h, away: a, homeGoals: poisson(lh, r), awayGoals: poisson(la, r), date: new Date(start + day++ * 86400_000) });
      }
    const params = fitDixonColes(matches, new Date(start + (day + 1) * 86400_000), { xi: 0, priorWeight: 0 });
    expect(params.attack.A).toBeGreaterThan(params.attack.E);
    expect(params.defense.A).toBeGreaterThan(params.defense.E);
    expect(Math.exp(params.homeAdv)).toBeGreaterThan(1);
    const p = predictMatch(params, "A", "E");
    expect(p.home).toBeGreaterThan(0.5);
  });
});

describe("Elo NFL", () => {
  it("favorece al equipo que gana consistentemente y la prob. está acotada", () => {
    const games = Array.from({ length: 20 }, (_, i) => ({
      season: 2025, date: new Date(Date.UTC(2025, 8, 1 + i * 7)),
      home: i % 2 ? "KC" : "NYJ", away: i % 2 ? "NYJ" : "KC",
      homeScore: i % 2 ? 31 : 10, awayScore: i % 2 ? 13 : 27,
    }));
    const p = fitElo(games, new Date(Date.UTC(2026, 0, 1)));
    const pr = predictNfl(p, "KC", "NYJ", 2025);
    expect(pr.home).toBeGreaterThan(0.7);
    expect(pr.home + pr.away).toBeCloseTo(1, 10);
  });
});
