import { describe, expect, it } from "vitest";
import { buildCandidates, DEFAULT_RANKING, rankDay } from "@/lib/model/ranking";
import { resolveTeamSlug } from "@/lib/catalog";

const now = new Date("2027-01-08T16:00:00Z");
const q = (book: string, price: number) => ({ book, price, capturedAt: now });

describe("ranking por edge", () => {
  it("usa el mejor momio, mezcla con consenso y marca anomalías", () => {
    const c = buildCandidates(1, new Date("2027-01-09T02:00:00Z"), { "btts:yes": 0.62, "btts:no": 0.38 }, {
      "btts:yes": [q("a", 1.8), q("b", 1.85)],
      "btts:no": [q("a", 2.0), q("b", 1.95)],
    }, now, { ...DEFAULT_RANKING, marketBlend: 0 });
    const yes = c.find((x) => x.selection === "yes")!;
    expect(yes.bestPrice).toBe(1.85);
    expect(yes.bestBook).toBe("b");
    expect(yes.edge).toBeCloseTo(0.62 - 1 / 1.85, 6);
    expect(yes.marketProb).not.toBeNull();
  });

  it("ordena de mayor a menor edge y limita destacados por partido y total", () => {
    const mk = (matchId: number, edge: number, flags: string[] = []) => ({
      matchId, kickoff: now, market: "btts" as const, selection: "yes" as const, modelProb: 0.5, marketProb: 0.5,
      bestPrice: 2, bestBook: "x", impliedProb: 0.5, edge, ev: 0, tier: "low" as const, anomalyFlags: flags,
    });
    const ranked = rankDay([
      mk(1, 0.08), mk(1, 0.07), mk(1, 0.065), mk(2, 0.2, ["edge_extremo"]), mk(3, 0.01), mk(4, -0.02),
      ...Array.from({ length: 10 }, (_, i) => mk(10 + i, 0.04 + i * 0.001)),
    ]);
    expect(ranked.every((r, i) => i === 0 || ranked[i - 1].edge >= r.edge)).toBe(true);
    expect(ranked.find((r) => r.edge < 0)).toBeUndefined();
    expect(ranked.filter((r) => r.isFeatured).length).toBe(DEFAULT_RANKING.featuredMax);
    expect(ranked.filter((r) => r.isFeatured && r.matchId === 1).length).toBe(2);
    expect(ranked.find((r) => r.matchId === 2)!.isFeatured).toBe(false);
  });
});

describe("catálogo de equipos", () => {
  it("resuelve nombres de distintos proveedores", () => {
    expect(resolveTeamSlug("ligamx", "Guadalajara Chivas")).toBe("chivas");
    expect(resolveTeamSlug("ligamx", "CD Guadalajara")).toBe("chivas");
    expect(resolveTeamSlug("ligamx", "Club América")).toBe("america");
    expect(resolveTeamSlug("ligamx", "Pumas UNAM")).toBe("pumas");
    expect(resolveTeamSlug("ligamx", "Atl. San Luis")).toBe("atletico-san-luis");
    expect(resolveTeamSlug("ligamx", "Tigres UANL")).toBe("tigres");
    expect(resolveTeamSlug("ligamx_femenil", "America Femenil")).toBe("america");
    expect(resolveTeamSlug("ligamx_femenil", "Tigres UANL W")).toBe("tigres");
    expect(resolveTeamSlug("ligamx_femenil", "Atlante")).toBeNull();
    expect(resolveTeamSlug("ligamx", "Real Madrid")).toBeNull();
  });
});
