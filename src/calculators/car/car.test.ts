import { describe, expect, it } from "vitest";
import car from "./index";
import { ACTORS, DEFAULT_INPUTS, computeScenario } from "../../lib/car-finance";
import type { GlobalAssumptions } from "../core/types";

const globalsFor = (years: number, slab: number): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths: years * 12, inflationPct: 6, taxSlabPct: slab });

describe("car module parity with the original engine (src/lib/car-finance.ts)", () => {
  const points: { actorId: string; mode: string; years: number; price: number; loan: number }[] = [];
  for (const a of ACTORS) for (const m of a.modes) for (const years of [1, 4, 6, 10]) for (const [price, loan] of [[2_000_000, 1_500_000], [800_000, 0], [5_000_000, 6_000_000]]) points.push({ actorId: a.id, mode: m.key, years, price, loan });

  it(`headline net matches and cash flows reconcile on all ${points.length} grid points`, () => {
    for (const p of points) {
      const actor = ACTORS.find((a) => a.id === p.actorId)!;
      const slab = 30;
      const engine = computeScenario(actor, p.mode as never, { ...DEFAULT_INPUTS, price: p.price, loan: p.loan, years: p.years, slabPct: slab }, p.years);
      const r = car.compute({ actor: p.actorId, mode: p.mode, price: p.price, loan: p.loan }, globalsFor(p.years, slab));
      const tag = JSON.stringify(p);
      expect(r.breakdown.find((b) => b.key === "netAfterTaxCost")!.value, tag).toBeCloseTo(engine.net, 6);
      // After-tax cash identity: Σ after-tax flows = −(net cost excluding the non-cash return given up).
      expect(r.afterTax.summary.totalGain, tag).toBeCloseTo(-(engine.net - engine.opp), 4);
    }
  });

  it("falls back to the buyer's first mode with a warning when the mode is unsupported", () => {
    const r = car.compute({ actor: "dealer", mode: "loan" }, globalsFor(6, 30));
    expect(r.warnings.join(" ")).toMatch(/cannot use the chosen mode/);
  });

  it("warns when the car is kept longer than 15 years (maintenance growth makes totals unreliable)", () => {
    expect(car.compute({}, globalsFor(15, 30)).warnings.join(" ")).not.toMatch(/not reliable/);
    expect(car.compute({}, globalsFor(16, 30)).warnings.join(" ")).toMatch(/beyond 15 years are not reliable/);
  });

  it("business buyers get a tax benefit a salaried buyer does not (default path plausibility)", () => {
    const sal = car.compute({ actor: "sal", mode: "loan" }, globalsFor(6, 30));
    const co = car.compute({ actor: "co", mode: "loan" }, globalsFor(6, 30));
    expect(co.afterTax.summary.totalGain).toBeGreaterThan(sal.afterTax.summary.totalGain);
    expect(-sal.afterTax.summary.totalGain).toBeGreaterThan(500_000);
    expect(-sal.afterTax.summary.totalGain).toBeLessThan(5_000_000);
  });
});
