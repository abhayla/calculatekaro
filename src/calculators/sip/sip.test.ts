import { describe, expect, it } from "vitest";
import sip from "./index";
import type { GlobalAssumptions } from "../core/types";

const G10: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };

/** Annuity-due future value with an effective annual return converted to a monthly rate. */
function annuityDueFv(monthly: number, annualPct: number, months: number): number {
  const i = Math.pow(1 + annualPct / 100, 1 / 12) - 1;
  return monthly * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
}

describe("SIP calculator", () => {
  it("equals the annuity-due closed form when SIP runs the whole horizon", () => {
    const r = sip.compute({}, G10);
    expect(r.summary.finalValue).toBeCloseTo(annuityDueFv(25_000, 12, 120), 2);
    expect(r.summary.totalInvested).toBe(25_000 * 120);
  });

  it("applies 12.5% LTCG above the ₹1.25L exemption on equity", () => {
    const r = sip.compute({}, G10);
    const gain = r.summary.finalValue - r.summary.totalInvested;
    expect(r.summary.moneyReceived).toBeCloseTo(r.summary.finalValue, 4); // core is pre-tax
    expect(r.afterTax.summary.moneyReceived).toBeCloseTo(r.summary.finalValue - (gain - 125_000) * 0.125, 4);
  });

  it("taxes debt funds at the slab with no exemption", () => {
    const r = sip.compute({ fundType: "debt", returnPct: 7 }, G10);
    const gain = r.summary.finalValue - r.summary.totalInvested;
    expect(r.afterTax.summary.moneyReceived).toBeCloseTo(r.summary.finalValue - gain * 0.3, 4);
    expect(r.summary.risk).toBe("low");
  });

  it("step-up raises contributions 10% each year", () => {
    const r = sip.compute({ stepUpPct: 10, sipYears: 2 }, G10);
    expect(r.cashflows[0].amount).toBe(-25_000);
    expect(r.cashflows[12].amount).toBeCloseTo(-27_500, 6);
    expect(r.summary.totalInvested).toBeCloseTo(25_000 * 12 + 27_500 * 12, 6);
  });

  it("stops contributing after the SIP duration but keeps compounding to the horizon", () => {
    const r = sip.compute({ sipYears: 5 }, G10);
    expect(r.cashflows.filter((c) => c.amount < 0)).toHaveLength(60);
    expect(r.timeline[120].value).toBeCloseTo(r.timeline[59].value * Math.pow(1.12, 61 / 12) + 0, -2);
  });

  it("adds a month-0 lump sum", () => {
    const r = sip.compute({ monthlyAmount: 0, lumpSum: 500_000, sipYears: 0 }, G10);
    expect(r.summary.totalInvested).toBe(500_000);
    expect(r.summary.finalValue).toBeCloseTo(500_000 * Math.pow(1.12, 10), 2);
  });

  it("is never NaN on a zero-return fund", () => {
    const r = sip.compute({ returnPct: 0 }, G10);
    expect(Number.isFinite(r.summary.xirrPct)).toBe(true);
    expect(r.summary.totalGain).toBeCloseTo(0, 6);
  });

  it("matches the published SIP method: ₹1,000/month for 12 months at 12% → ≈₹12,766 (groww.in SIP calculator: i=(1+r)^(1/12)−1, annuity-due)", () => {
    const r = sip.compute({ monthlyAmount: 1000, sipYears: 1 }, { ...G10, horizonMonths: 12, taxSlabPct: 0 });
    const annuityDue = annuityDueFv(1000, 12, 12);
    expect(Math.round(annuityDue)).toBe(12_766);
    // Instalments at months 0..11 valued at month 12 = annuity-due, the same convention.
    expect(r.summary.finalValue).toBeCloseTo(annuityDue, 0);
  });
});
