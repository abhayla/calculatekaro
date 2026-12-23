import { describe, expect, it } from "vitest";
import swp from "./index";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import type { GlobalAssumptions } from "../core/types";

const G10: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };
const NO_TAX = { ...G10, taxSlabPct: 0 };

describe("SWP calculator", () => {
  it("matches the annuity formula: ₹50L, ₹30k/month, 10% p.a. over 10 years", () => {
    const r = swp.compute({}, G10);
    const i = Math.pow(1.1, 1 / 12) - 1;
    const expected = 5_000_000 * Math.pow(1 + i, 120) - 30_000 * ((Math.pow(1 + i, 120) - 1) / i);
    expect(r.summary.finalValue).toBeCloseTo(expected, 4);
    expect(r.summary.finalValue).toBeGreaterThan(0);
    expect(r.warnings).toHaveLength(0);
  });

  it("withdrawing exactly the monthly growth keeps the balance flat", () => {
    const i = Math.pow(1.12, 1 / 12) - 1;
    const r = swp.compute({ investment: 1_000_000, monthlyWithdrawal: 1_000_000 * i, returnPct: 12 }, G10);
    expect(r.summary.finalValue).toBeCloseTo(1_000_000, 4);
  });

  it("says when the money runs out, pays only what is left and then stops", () => {
    const r = swp.compute({ investment: 1_000_000, monthlyWithdrawal: 50_000, returnPct: 6 }, NO_TAX);
    expect(r.warnings.join(" ")).toMatch(/runs out in month 2\d/);
    expect(r.summary.finalValue).toBe(0);
    expect(r.summary.moneyReceived).toBeGreaterThan(1_000_000);
    const last = r.cashflows.filter((c) => c.amount > 0).at(-1)!;
    expect(last.month).toBeLessThan(30);
    expect(r.cashflows.some((c) => c.kind === "exit")).toBe(false);
    expect(r.breakdown.find((b) => b.key === "lasts")!.value).toMatch(/yr|mo/);
  });

  it("taxes only the gain inside each withdrawal (debt, slab 30%, first withdrawal)", () => {
    const r = swp.compute({ fundType: "debt", investment: 1_000_000, monthlyWithdrawal: 100_000, returnPct: 12 }, { ...G10, horizonMonths: 1 });
    const i = Math.pow(1.12, 1 / 12) - 1;
    const gainShare = 1 - 1 / (1 + i);
    expect(r.afterTax.cashflows[1].amount).toBeCloseTo(100_000 - 100_000 * gainShare * 0.3, 6);
    expect(100_000 * gainShare).toBeLessThan(1_000);
  });

  it("equity: STCG 20% in the first 12 months, LTCG with ₹1.25L yearly exemption after", () => {
    const first = swp.compute({ investment: 1_000_000, monthlyWithdrawal: 10_000, returnPct: 12 }, { ...G10, horizonMonths: 1 });
    const i = Math.pow(1.12, 1 / 12) - 1;
    const tax1 = first.breakdown.find((b) => b.key === "tax")!.value as number;
    expect(tax1).toBeGreaterThan(0);
    expect(tax1).toBeGreaterThanOrEqual(10_000 * (1 - 1 / (1 + i)) * 0.2 - 1e-6);

    const long = swp.compute({ investment: 1_000_000, monthlyWithdrawal: 10_000, returnPct: 12 }, G10);
    const flows = long.cashflows.filter((c) => c.month > 24 && c.amount > 0 && !c.kind);
    const after = long.afterTax.cashflows.filter((c) => c.month > 24 && !c.kind && c.amount > 0);
    expect(after.length).toBe(flows.length);
    // gain per withdrawal is well under ₹1.25L a year, so later withdrawals pay no tax
    const m60 = long.afterTax.cashflows.find((c) => c.month === 60)!;
    expect(m60.amount).toBeCloseTo(10_000, 6);
  });

  it("yearly increase raises the withdrawal every 12 months", () => {
    const r = swp.compute({ withdrawalIncreasePct: 10, monthlyWithdrawal: 10_000 }, NO_TAX);
    const w = (m: number) => r.cashflows.find((c) => c.month === m)!.amount;
    expect(w(12)).toBeCloseTo(10_000, 6);
    expect(w(13)).toBeCloseTo(11_000, 6);
    expect(w(25)).toBeCloseTo(12_100, 6);
  });

  it("is comparable with an FD monthly payout through the standard result", () => {
    const r = swp.compute({}, G10);
    expect(r.timeline).toHaveLength(121);
    expect(r.cashflows[0].amount).toBe(-5_000_000);
    expect(r.summary.totalInvested).toBe(5_000_000);
    expect(r.afterTax.summary.moneyReceived).toBeLessThanOrEqual(r.summary.moneyReceived);
  });

  it("rejects an invalid return", () => {
    expect(() => swp.compute({ returnPct: 99 }, G10)).toThrow(/returnPct/);
  });
});

describe("SWP equity tax above the exemption", () => {
  it("charges 12.5% on long-term gain beyond ₹1.25L in a financial year", () => {
    const r = swp.compute({ investment: 50_000_000, monthlyWithdrawal: 500_000, returnPct: 12 }, G10);
    const m36 = r.cashflows.find((c) => c.month === 36)!.amount;
    const m36Taxed = r.afterTax.cashflows.find((c) => c.month === 36)!.amount;
    expect(m36Taxed).toBeLessThan(m36);
    const gainShare = 1 - 1 / Math.pow(1.12, 3);
    expect(m36 - m36Taxed).toBeLessThanOrEqual(m36 * gainShare * 0.125 + 1e-6);
  });
});

describe("SWP in a Workspace next to an FD monthly payout", () => {
  it("compares through the standard contract and shows the SWP keeping its principal when growth matches the payout", () => {
    const g = { ...G10, taxSlabPct: 0 };
    const fdRun = fd.compute({ payout: "monthly", ratePct: 7.1 }, g);
    const swpRun = swp.compute({ investment: 1_000_000, monthlyWithdrawal: 1_000_000 * 0.071 / 12, returnPct: 7.1 }, g);
    const cmp = compareResults([
      { instanceId: "a", name: "FD", result: fdRun },
      { instanceId: "b", name: "SWP", result: swpRun },
    ]);
    expect(cmp.timelines).toHaveLength(2);
    expect(cmp.cashflowRows[1].amounts.a).toBeCloseTo(cmp.cashflowRows[1].amounts.b, 4);
    const risk = cmp.metrics.find((m) => m.metric.key === "risk")!;
    expect(risk.winnerIds).toEqual(["a"]);
  });
});
