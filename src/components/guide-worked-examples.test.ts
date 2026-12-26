import { describe, expect, it } from "vitest";
import sip from "../calculators/sip/index";
import fd from "../calculators/fd/index";
import homeLoan from "../calculators/home-loan/index";
import { routeForView } from "../lib/seo-routes";
import type { GlobalAssumptions } from "../calculators/core/types";

const globals = (years: number): GlobalAssumptions => ({ startDate: "2026-04-01", horizonMonths: years * 12, inflationPct: 6, taxSlabPct: 30 });
const inr = (n: number) => Math.round(n).toLocaleString("en-IN");
const text = (view: string) => routeForView(view).article!.sections.flatMap((s) => s.paragraphs).join(" ");

describe("page guides quote the calculator's own numbers", () => {
  it("sip", () => {
    const base = sip.compute({}, globals(10));
    const stepped = sip.compute({ stepUpPct: 10 }, globals(10));
    for (const n of [base.summary.totalInvested, base.summary.finalValue, base.summary.totalGain, base.afterTax.summary.moneyReceived, stepped.summary.totalInvested, stepped.summary.finalValue]) {
      expect(text("sip")).toContain(`₹${inr(n)}`);
    }
  });
  it("fd", () => {
    const cumulative = fd.compute({}, globals(10));
    const payout = fd.compute({ payout: "monthly" }, globals(10));
    for (const n of [cumulative.summary.finalValue, cumulative.summary.totalGain, cumulative.afterTax.summary.moneyReceived]) {
      expect(text("fd")).toContain(`₹${inr(n)}`);
    }
    expect(text("fd")).toContain(`₹${inr(payout.summary.totalGain)}`);
    expect(text("fd")).toContain(`${cumulative.summary.xirrPct.toFixed(2)}%`);
  });
  it("home loan", () => {
    const withExtra = homeLoan.compute({}, globals(20));
    const without = homeLoan.compute({ yearlyPrepayment: 0 }, globals(20));
    const byKey = (r: typeof withExtra, key: string) => Number(r.breakdown.find((b) => b.key === key)!.value);
    const guide = text("home-loan");
    expect(guide).toContain(`₹${inr(byKey(without, "emi"))}`);
    expect(guide).toContain(`₹${inr(byKey(without, "totalInterest"))}`);
    expect(guide).toContain(`₹${inr(without.summary.totalInvested)}`);
    expect(guide).toContain(`₹${inr(byKey(withExtra, "interestWith"))}`);
    expect(guide).toContain(`₹${inr(byKey(withExtra, "interestSaved"))}`);
  });
  it("every guide has dated sources", () => {
    for (const v of ["sip", "fd", "home-loan"]) {
      const a = routeForView(v).article!;
      expect(a.asOf).toMatch(/2026/);
      expect(a.sources.length).toBeGreaterThan(0);
    }
  });
});
