import { describe, expect, it } from "vitest";
import { americanToDecimal, clvOf, decimalToAmerican, edgeOf, evOf, profitUnits, removeVig, settle, tierOf } from "@/lib/model/odds";

describe("momios", () => {
  it("convierte americano ↔ decimal", () => {
    expect(americanToDecimal(-110)).toBeCloseTo(1.909, 3);
    expect(americanToDecimal(150)).toBeCloseTo(2.5, 6);
    expect(decimalToAmerican(2.5)).toBe(150);
    expect(decimalToAmerican(1.5)).toBe(-200);
  });
  it("quita el vig y suma 1", () => {
    const p = removeVig([1.9, 3.4, 4.2]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(p[0]).toBeGreaterThan(p[2]);
  });
  it("edge, EV y CLV siguen la definición del plan", () => {
    expect(edgeOf(0.55, 2.1)).toBeCloseTo(0.55 - 1 / 2.1, 10);
    expect(evOf(0.5, 2.1)).toBeCloseTo(0.05, 10);
    expect(clvOf(2.1, 2.0)).toBeCloseTo(0.05, 10);
    expect(Math.sign(edgeOf(0.5, 2.1))).toBe(Math.sign(evOf(0.5, 2.1)));
  });
  it("asigna señales por tramos", () => {
    expect(tierOf(0.084)).toBe("max");
    expect(tierOf(0.061)).toBe("high");
    expect(tierOf(0.043)).toBe("medium");
    expect(tierOf(0.022)).toBe("low");
    expect(tierOf(-0.01)).toBe("none");
  });
  it("liquida mercados", () => {
    expect(settle("btts", "yes", 1, 1)).toBe("win");
    expect(settle("btts", "no", 2, 0)).toBe("win");
    expect(settle("ou25", "over", 2, 1)).toBe("win");
    expect(settle("ou25", "under", 2, 1)).toBe("loss");
    expect(settle("ml", "draw", 0, 0)).toBe("win");
    expect(settle("ml", "away", 0, 1)).toBe("win");
    expect(profitUnits("win", 2.2)).toBeCloseTo(1.2);
    expect(profitUnits("loss", 2.2)).toBe(-1);
  });
});
