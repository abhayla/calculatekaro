import { createElement } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import { defaultsFor } from "../core/schema-validation";
import { getCalculatorView } from "../core/views";
import {
  addInstance, createOwnPageWorkspace, createWorkspace, effectiveGlobals, parseWorkspace, runWorkspace, serializeWorkspace, unlinkInput, updateInstance,
} from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import { inr, inrShort } from "../../lib/format";
import nps, { figuresFor, headlineFor, requiredAnnuity } from "./index";
import seo from "./seo.json";

const G = (years: number, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2027-01-01", horizonMonths: years * 12, inflationPct: 6, taxSlabPct: 30, ...over });
const G30 = G(30);
const full = (over: InputValues = {}): InputValues => ({ ...defaultsFor(nps.schema), ...over });
const run = (over: InputValues = {}, g: GlobalAssumptions = G30): StandardResult => nps.compute(over, g);
const figs = (over: InputValues = {}, slab = 30) => figuresFor(full(over), slab);
const money = (r: StandardResult, label: string) => r.cashflows.filter((c) => c.label === label);
const contributions = (r: StandardResult) => money(r, "Monthly contribution");
const received = (r: StandardResult) => r.cashflows.filter((c) => c.amount > 0);
const near = (actual: number, expected: number, tolerance = 1): void => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);

/** Independent closed form: every contribution grown to month n at the monthly rate, contributions at the start of months 0..n-1. */
function corpusOf(contribution: number, returnPct: number, months: number, increasePct = 0): number {
  const i = Math.pow(1 + returnPct / 100, 1 / 12) - 1;
  let total = 0;
  for (let m = 0; m < months; m++) total += contribution * Math.pow(1 + increasePct / 100, Math.floor(m / 12)) * Math.pow(1 + i, months - m);
  return total;
}
/** Effective yearly % that equals a competitor's nominal rate compounded monthly. */
const effectiveFromNominal = (nominalPct: number): number => (Math.pow(1 + nominalPct / 1200, 12) - 1) * 100;

/** Independent XIRR: bisection on the dated cashflows, Actual/365 from the first date. */
function bisectXirr(flows: { date: string; amount: number }[]): number {
  const t0 = Date.parse(flows[0].date);
  const npv = (rate: number): number => flows.reduce((s, f) => s + f.amount / Math.pow(1 + rate, (Date.parse(f.date) - t0) / 86_400_000 / 365), 0);
  let lo = -0.9;
  let hi = 10;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 100;
}

const OWN_START = new Date("2027-01-01");
function ownPage(over: InputValues = {}) {
  let ws = createOwnPageWorkspace("nps", OWN_START);
  ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { ...ws.instances[0].inputs, ...over } });
  const runResult = runWorkspace(ws)[0];
  return { ws, globals: effectiveGlobals(ws, ws.instances[0]), result: runResult.result!, errors: runResult.errors, inputs: ws.instances[0].inputs };
}
function renderView(over: InputValues = {}) {
  const page = ownPage(over);
  const View = getCalculatorView("nps")!;
  const view = render(createElement(View, { instanceName: "NPS", inputs: page.inputs, globals: page.globals, result: page.result, peers: [], showTax: false, whatIf: () => [] } as never));
  return { ...view, ...page };
}

describe("NPS reference cases", () => {
  it("S1 defaults: corpus ₹2,07,92,927, annuity 20% ₹41,58,585, lump sum ₹1,66,34,342, pension ₹20,793; headline names all three", () => {
    const ref = { source: "hand-derived: contributions at the start of each month at the effective monthly rate, annuity-due sum (independent closed form in this file)" };
    expect(ref.source).toBeTruthy();
    const f = figs();
    near(f.corpus, 20_792_927);
    near(f.corpus, corpusOf(10_000, 10, 360));
    near(f.annuity, 4_158_585);
    near(f.lump, 16_634_342);
    near(f.pension, 20_793);
    expect(f.sharePct).toBeCloseTo(20, 9);
    expect(headlineFor(full())).toBe("At 60 you would have about ₹2.08Cr: about ₹1.66Cr as a lump sum and about ₹20,793 a month as pension.");
    expect(f.corpus).toBeGreaterThan(10_000_000);
    expect(f.corpus).toBeLessThan(30_000_000);
  });

  it("S2 hand-derived: 0% return, ₹10,000 from age 50 gives ₹12,00,000, annuity ₹6,00,000, lump ₹6,00,000, pension ₹3,000, warning (3)", () => {
    const ref = { source: "hand-derived: 120 x 10,000 = 12,00,000; band 8 to 12 lakh: at most 6,00,000 lump; pension 6,00,000 x 6% / 12" };
    expect(ref.source).toBeTruthy();
    const inputs = { returnPct: 0, ageNow: 50 };
    const f = figs(inputs);
    expect(f.corpus).toBeCloseTo(1_200_000, 6);
    expect(f.annuity).toBeCloseTo(600_000, 6);
    expect(f.lump).toBeCloseTo(600_000, 6);
    expect(f.pension).toBeCloseTo(3_000, 6);
    expect(run(inputs).warnings.join(" ")).toMatch(/between ₹8 lakh and ₹12 lakh/);
  });

  it("S3 government employee, defaults: annuity 40% ₹83,17,171, lump ₹1,24,75,756, pension ₹41,586", () => {
    const f = figs({ subscriber: "government" });
    near(f.annuity, 8_317_171);
    near(f.lump, 12_475_756);
    near(f.pension, 41_586);
  });

  it("S1 live-run reference A: ₹10,000 a month, 10% nominal monthly, age 30 to 60 matches Kotak Neo and FundsIndia ₹2,27,93,253", () => {
    const ref = { source: "Kotak Neo and FundsIndia NPS calculators, live run in Chrome 2026-12-23 (research.md): nominal r/12, contribution at the start of the month" };
    expect(ref.source).toBeTruthy();
    near(figs({ returnPct: effectiveFromNominal(10) }).corpus, 22_793_253);
  });

  it("S1 live-run reference B: ₹5,000 a month, 8% nominal, age 40 to 60 matches the competitors' ₹29,64,736", () => {
    const ref = { source: "Kotak Neo and FundsIndia NPS calculators, live run in Chrome 2026-12-23 (research.md)" };
    expect(ref.source).toBeTruthy();
    near(figs({ monthlyContribution: 5_000, returnPct: effectiveFromNominal(8), ageNow: 40 }).corpus, 2_964_736);
  });

  it("S1 live-run reference C: ₹25,000 a month, 12% nominal, age 25 to 60 matches the competitors' ₹16,23,81,727", () => {
    const ref = { source: "Kotak Neo and FundsIndia NPS calculators, live run in Chrome 2026-12-23 (research.md)" };
    expect(ref.source).toBeTruthy();
    near(figs({ monthlyContribution: 25_000, returnPct: effectiveFromNominal(12), ageNow: 25 }).corpus, 162_381_727);
  });

  it("S31 reference: PFRDA Exits and Withdrawals Regulations, 12 Dec 2025 table, for both subscriber types", () => {
    const ref = { source: "PFRDA (Exits and Withdrawals under NPS) (Amendment) Regulations 2025, 12 Dec 2025: up to 8 lakh all lump sum; 8 to 12 lakh at most 6 lakh lump; above 12 lakh 20% / 40% annuity" };
    expect(ref.source).toBeTruthy();
    for (const who of ["private", "government"] as const) {
      expect(requiredAnnuity(800_000, who)).toBe(0);
      expect(requiredAnnuity(800_000.01, who)).toBeCloseTo(200_000.01, 6);
      expect(requiredAnnuity(1_200_000, who)).toBe(600_000);
    }
    expect(requiredAnnuity(1_200_000.01, "private")).toBeCloseTo(240_000.002, 6);
    expect(requiredAnnuity(1_200_000.01, "government")).toBeCloseTo(480_000.004, 6);
  });

  it("S23 reference: tax on the lump sum is (L - 60% of C) x slab, Income-tax Act 2025 Schedule II entry 6: ₹12,47,576 at 30%, none at 0%", () => {
    const ref = { source: "Income-tax Act 2025 Schedule II entry 6 and section 124 (research.md), hand-derived: (0.8 - 0.6) x C x 30% = 6% of C" };
    expect(ref.source).toBeTruthy();
    near(figs().lumpTax, 1_247_576);
    expect(figs({}, 0).lumpTax).toBe(0);
  });
});

describe("NPS the exit split", () => {
  it("S4 corpus below ₹8 lakh: all lump sum, no annuity, no pension", () => {
    const inputs = { returnPct: 0, monthlyContribution: 5_000, ageNow: 50 };
    const f = figs(inputs);
    expect(f.corpus).toBeCloseTo(600_000, 6);
    expect(f.annuity).toBe(0);
    expect(f.pension).toBe(0);
    expect(headlineFor(full(inputs))).toBe("At 60 you would have about ₹6.00L, all of it available as a lump sum.");
    expect(received(run(inputs)).map((c) => c.label)).toEqual(["Lump sum at exit"]);
  });

  it("S5 corpus just above ₹12 lakh: 20% annuity", () => {
    const f = figs({ returnPct: 0, monthlyContribution: 10_001, ageNow: 50 });
    expect(f.corpus).toBeCloseTo(1_200_120, 6);
    expect(f.annuity).toBeCloseTo(240_024, 6);
  });

  it("S6 share typed above the minimum: annuity is that share of the corpus", () => {
    const f = figs({ annuityPct: 50 });
    near(f.annuity, f.corpus * 0.5, 0.01);
    expect(f.sharePct).toBeCloseTo(50, 9);
    expect(run({ annuityPct: 50 }).warnings).toHaveLength(0);
  });

  it("S7 share typed below the minimum: 20% is used and the warning says so", () => {
    const f = figs({ annuityPct: 10 });
    near(f.annuity, f.corpus * 0.2, 0.01);
    expect(run({ annuityPct: 10 }).warnings).toContain("The rules need at least 20% of your corpus kept back for a pension, so that is what is used as the annuity.");
  });

  it("S8 share typed 0 on the defaults acts as S7; on a corpus under ₹8 lakh there is no warning and annuity 0", () => {
    expect(figs({ annuityPct: 0 }).annuity).toBeCloseTo(figs({ annuityPct: 10 }).annuity, 6);
    expect(run({ annuityPct: 0 }).warnings.join(" ")).toMatch(/at least 20%/);
    const small = { returnPct: 0, monthlyContribution: 5_000, ageNow: 50, annuityPct: 0 };
    expect(run(small).warnings).toHaveLength(0);
    expect(figs(small).annuity).toBe(0);
  });

  it("S9 share 100%: no lump sum, no lump-sum tax, all-annuity headline", () => {
    const f = figs({ annuityPct: 100 });
    expect(f.lump).toBe(0);
    expect(f.lumpTax).toBe(0);
    expect(headlineFor(full({ annuityPct: 100 }))).toBe(`At 60 all of your corpus goes into an annuity paying about ${inr(f.corpus * 0.005)} a month.`);
    expect(money(run({ annuityPct: 100 }), "Lump sum at exit")).toHaveLength(0);
  });

  it("S10 annuity rate 0 pays nothing and says so; rate 30 pays A x 30% / 12", () => {
    const zero = figs({ annuityRatePct: 0 });
    expect(zero.pension).toBe(0);
    expect(headlineFor(full({ annuityRatePct: 0 }))).toBe("At 60 you would have about ₹2.08Cr: about ₹1.66Cr as a lump sum, and the rest goes into an annuity that pays nothing at a 0% rate.");
    const thirty = figs({ annuityRatePct: 30 });
    near(thirty.pension, (thirty.annuity * 0.3) / 12, 0.01);
  });

  it("S30 mid-band corpus ₹9,60,000: annuity ₹3,60,000, lump ₹6,00,000, warning (3), same for government", () => {
    const base = { returnPct: 0, ageNow: 52 };
    for (const subscriber of ["private", "government"]) {
      const f = figs({ ...base, subscriber });
      expect(f.months).toBe(96);
      expect(f.corpus).toBeCloseTo(960_000, 6);
      expect(f.annuity).toBeCloseTo(360_000, 6);
      expect(f.lump).toBeCloseTo(600_000, 6);
      expect(run({ ...base, subscriber }).warnings.join(" ")).toMatch(/between ₹8 lakh and ₹12 lakh/);
    }
  });

  it("S31 the legal minimum R(C) directly, both subscriber types, at every boundary", () => {
    expect(requiredAnnuity(0, "private")).toBe(0);
    expect(requiredAnnuity(799_999.99, "government")).toBe(0);
    expect(requiredAnnuity(800_000, "private")).toBe(0);
    expect(requiredAnnuity(800_000.01, "private")).toBeCloseTo(200_000.01, 6);
    expect(requiredAnnuity(800_000.01, "government")).toBeCloseTo(200_000.01, 6);
    expect(requiredAnnuity(1_200_000, "private")).toBe(600_000);
    expect(requiredAnnuity(1_200_000, "government")).toBe(600_000);
    expect(requiredAnnuity(1_200_000.01, "private")).toBeCloseTo(0.2 * 1_200_000.01, 6);
    expect(requiredAnnuity(1_200_000.01, "government")).toBeCloseTo(0.4 * 1_200_000.01, 6);
  });

  it("S32 blank required fields are rejected; share 0 for a government employee on a large corpus uses the 40% minimum with the warning", () => {
    for (const key of ["returnPct", "ageNow", "exitAge", "annuityRatePct"]) {
      expect(() => run({ [key]: null })).toThrow(InputValidationError);
    }
    const f = figs({ subscriber: "government", annuityPct: 0 });
    near(f.annuity, f.corpus * 0.4, 0.01);
    expect(run({ subscriber: "government", annuityPct: 0 }).warnings.join(" ")).toMatch(/at least 40%/);
  });

  it("S24 government lump sum is 60% of the corpus: no tax on it", () => {
    const f = figs({ subscriber: "government" });
    expect(f.lumpTax).toBe(0);
    expect(run({ subscriber: "government" }).afterTax.summary.moneyReceived).toBeCloseTo(run({ subscriber: "government" }).summary.moneyReceived, 6);
  });

  it("S36 assumption: a lump sum equal to a corpus under ₹8 lakh is taxed on the 40% above the 60% limit", () => {
    const f = figs({ returnPct: 0, monthlyContribution: 5_000, ageNow: 50 });
    expect(f.lumpTax).toBeCloseTo(0.4 * 600_000 * 0.3, 6);
  });

  it("S40 mid-band tax: taxable part ₹24,000 gives ₹7,200; warning (3) shown and (2) not; pension tax 0 at slab 0%", () => {
    const inputs = { returnPct: 0, ageNow: 52 };
    expect(figs(inputs).lumpTax).toBeCloseTo(7_200, 6);
    const warnings = run(inputs).warnings.join(" ");
    expect(warnings).toMatch(/between ₹8 lakh and ₹12 lakh/);
    expect(warnings).not.toMatch(/The rules need at least/);
    const r = run(inputs, G(40, { taxSlabPct: 0 }));
    const pre = money(r, "Monthly pension");
    const post = money({ ...r, cashflows: r.afterTax.cashflows } as StandardResult, "Monthly pension (after tax)");
    expect(pre.length).toBeGreaterThan(0);
    expect(post.map((c) => c.amount)).toEqual(pre.map((c) => c.amount));
  });
});

describe("NPS months to exit", () => {
  it("S12 exit age 65: n = 420 and the corpus grows five more years", () => {
    expect(figs({ exitAge: 65 }).months).toBe(420);
    expect(figs({ exitAge: 65 }).corpus).toBeGreaterThan(figs().corpus);
  });
  it("S13 exit age 85 from age 59: n = 312", () => expect(figs({ ageNow: 59, exitAge: 85 }).months).toBe(312));
  it("S14 age 59 to 60: n = 12, one year of contributions", () => {
    expect(figs({ ageNow: 59 }).months).toBe(12);
    expect(contributions(run({ ageNow: 59 }, G(1)))).toHaveLength(12);
  });
  it("S15 age 18 to 60: n = 504", () => expect(figs({ ageNow: 18 }).months).toBe(504));
  it("S34 exit 65 against exit 60: the corpus ratio equals the closed form w(420) / w(360)", () => {
    expect(figs({ exitAge: 65 }).corpus / figs().corpus).toBeCloseTo(corpusOf(10_000, 10, 420) / corpusOf(10_000, 10, 360), 9);
  });
  it("S38 fractional ages round half up on 9 decimals: 361.5 gives 362, also for the binary-inexact 30.175 and 60.3", () => {
    expect(figs({ ageNow: 30.125, exitAge: 60.25 }).months).toBe(362);
    expect(figs({ ageNow: 30.175, exitAge: 60.3 }).months).toBe(362);
  });
});

describe("NPS limits and blanks", () => {
  it("S16 contribution 0: one zero contribution row, headline only, every money figure 0, liquidity and risk as usual, XIRR n/a in Compare", () => {
    const r = run({ monthlyContribution: 0 });
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0]).toMatchObject({ month: 0, amount: 0, label: "Monthly contribution" });
    expect(r.afterTax.cashflows).toHaveLength(1);
    const { totalInvested, moneyReceived, totalGain, finalValue, xirrPct, liquidityDays, risk } = r.summary;
    for (const v of [totalInvested, moneyReceived, totalGain, finalValue, xirrPct]) expect(v).toBe(0);
    expect(liquidityDays).toBe(10_950);
    expect(risk).toBe("medium");
    expect(r.warnings).toHaveLength(0);
    const f = figs({ monthlyContribution: 0 });
    for (const v of [f.corpus, f.lump, f.pension, f.lumpTax, f.pensionTax, f.paidIn]) expect(v).toBe(0);
    expect(headlineFor(full({ monthlyContribution: 0 }))).toBe("Enter a monthly contribution.");
    const row = compareResults([{ instanceId: "a", name: "NPS", result: r }]).metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(row.values[0].notApplicable).toBe(true);
    const view = renderView({ monthlyContribution: 0 });
    expect(view.container.querySelector(".rv-headline")?.textContent).toBe("Enter a monthly contribution.");
    expect(view.container.querySelector(".rv-caption")).toBeNull();
    expect(view.container.querySelector(".rv-tiles")).toBeNull();
    expect(view.container.querySelector("table")).toBeNull();
  });

  it("S17 maximum contribution with 50% return from age 18: finite, headline in Cr", () => {
    const inputs = { monthlyContribution: 100_000_000, returnPct: 50, ageNow: 18 };
    const r = run(inputs, G(40));
    for (const v of Object.values(r.summary)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
    expect(headlineFor(full(inputs))).toContain("Cr");
  });

  it("S18 returns -50 and 50 are finite; 0% gives exactly the contributions", () => {
    for (const returnPct of [-50, 50]) expect(Number.isFinite(figs({ returnPct }).corpus)).toBe(true);
    expect(figs({ returnPct: 0 }).corpus).toBeCloseTo(3_600_000, 6);
  });

  it("S26 one step outside every limit, and a blank contribution, is rejected with the field named", () => {
    const bad: InputValues[] = [
      { ageNow: 17 }, { ageNow: 60 }, { exitAge: 59 }, { exitAge: 86 }, { annuityPct: -1 }, { annuityPct: 101 }, { returnPct: -51 }, { returnPct: 51 },
      { monthlyContribution: -1 }, { monthlyContribution: 100_000_001 }, { annuityRatePct: -1 }, { annuityRatePct: 31 }, { stepUpPct: -1 }, { stepUpPct: 51 },
      { monthlyContribution: null },
    ];
    for (const over of bad) expect(() => run(over)).toThrow(InputValidationError);
    for (const ok of <InputValues[]>[{ ageNow: 18 }, { ageNow: 59 }, { exitAge: 60 }, { exitAge: 85 }, { annuityPct: 0 }, { annuityPct: 100 }, { returnPct: -50 }, { returnPct: 50 }, { monthlyContribution: 0 }, { monthlyContribution: 100_000_000 }, { annuityRatePct: 0 }, { annuityRatePct: 30 }, { stepUpPct: 0 }, { stepUpPct: 50 }]) {
      expect(() => run(ok, G(40))).not.toThrow();
    }
  });

  it("S11 yearly increase 10%: ₹3,97,200 for 0% return, ₹10,000, age 57; blank increase equals 0", () => {
    const base = { returnPct: 0, ageNow: 57 };
    expect(figs({ ...base, stepUpPct: 10 }).corpus).toBeCloseTo(397_200, 6);
    expect(figs({ ...base, stepUpPct: null }).corpus).toBeCloseTo(figs({ ...base, stepUpPct: 0 }).corpus, 9);
  });

  it("S33 yearly increase at its maximum 50%: ₹5,70,000", () => {
    expect(figs({ returnPct: 0, ageNow: 57, stepUpPct: 50 }).corpus).toBeCloseTo(570_000, 6);
  });

  it("S27 Advanced collapsed (blank share, 0 increase) gives the S1 headline", () => {
    expect(headlineFor(full({ annuityPct: null, stepUpPct: 0 }))).toBe(headlineFor(full()));
    expect(nps.schema.find((f) => f.key === "annuityPct")).toMatchObject({ advanced: true, optional: true, default: null });
    expect(nps.schema.find((f) => f.key === "stepUpPct")).toMatchObject({ advanced: true, optional: true, default: 0 });
  });

  it("S39 a typed yearly increase of 10% stays in force: the headline changes and the view shows the same sentence", () => {
    const typed = { stepUpPct: 10 };
    expect(headlineFor(full(typed))).not.toBe(headlineFor(full()));
    expect(renderView(typed).container.querySelector(".rv-headline")?.textContent).toBe(headlineFor(full(typed)));
  });

  it("S46 an invalid value in a collapsed Advanced field gives no result; fixing it restores the result", () => {
    const bad = ownPage({ annuityPct: 150 });
    expect(bad.errors.map((e) => e.key)).toContain("annuityPct");
    expect(bad.result).toBeUndefined();
    const stepBad = ownPage({ stepUpPct: 60 });
    expect(stepBad.errors.map((e) => e.key)).toContain("stepUpPct");
    const fixed = ownPage({ annuityPct: 50 });
    expect(fixed.errors).toHaveLength(0);
    expect(fixed.result.summary.moneyReceived).toBeGreaterThan(0);
  });
});

describe("NPS cashflows and the horizon", () => {
  it("S19 horizon shorter than the exit (the Compare default, 10 years): nothing received, locked-balance warning, value = balance at month 120", () => {
    const r = run({}, G(10));
    expect(received(r)).toHaveLength(0);
    expect(contributions(r)).toHaveLength(120);
    expect(r.summary.totalInvested).toBeCloseTo(1_200_000, 6);
    expect(r.summary.moneyReceived).toBe(0);
    near(r.summary.finalValue, corpusOf(10_000, 10, 120));
    expect(r.warnings[0]).toBe("NPS pays out only from age 60. This period ends before that, so only the balance still locked in is shown and nothing is received. Extend the years to look ahead to see the payout.");
  });

  it("S20 horizon equal to the exit: lump sum at month n as an exit-kind flow, no pension rows, final value = the annuity amount", () => {
    const r = run();
    const lump = money(r, "Lump sum at exit");
    expect(lump).toHaveLength(1);
    expect(lump[0]).toMatchObject({ month: 360, kind: "exit" });
    near(lump[0].amount, 16_634_342);
    expect(money(r, "Monthly pension")).toHaveLength(0);
    near(r.summary.finalValue, 4_158_585);
    expect(r.timeline).toHaveLength(361);
    expect(r.timeline[0].value).toBe(0);
    near(r.timeline[360].value, 4_158_585);
    near(r.timeline[359].value, corpusOf(10_000, 10, 359) * 1 + 0, 1e-3 * 20_792_927);
    expect(contributions(r)).toHaveLength(360);
    expect(r.warnings).toHaveLength(0);
  });

  it("S21 horizon after the exit (40 years): 120 pension rows at months 361 to 480", () => {
    const r = run({}, G(40));
    const pension = money(r, "Monthly pension");
    expect(pension).toHaveLength(120);
    expect(pension[0].month).toBe(361);
    expect(pension[119].month).toBe(480);
    near(pension[0].amount, 20_793);
    near(r.summary.finalValue, 4_158_585);
  });

  it("S22 horizon one year short of the exit (29 years): last contribution at month 347, nothing received, warning", () => {
    const r = run({}, G(29));
    const paid = contributions(r);
    expect(paid[paid.length - 1].month).toBe(347);
    expect(paid).toHaveLength(348);
    expect(received(r)).toHaveLength(0);
    expect(r.warnings[0]).toMatch(/NPS pays out only from age 60/);
  });

  it("S35 one-year horizon: 12 contributions, nothing received, warning, final value = balance after 12 months", () => {
    const r = run({}, G(1));
    expect(contributions(r)).toHaveLength(12);
    expect(received(r)).toHaveLength(0);
    near(r.summary.finalValue, corpusOf(10_000, 10, 12));
    expect(r.warnings).toHaveLength(1);
  });

  it("S45 age 18 to 60 at the 40-year maximum: nothing received and the more-than-40-years warning; age 20 to 60: payout falls on month 480 with no warning", () => {
    const far = run({ ageNow: 18 }, G(40));
    expect(received(far)).toHaveLength(0);
    expect(far.warnings[0]).toBe("NPS pays out only from age 60, more than 40 years ahead, which is further than this tool can look, so the payout is not shown.");
    const edge = run({ ageNow: 20 }, G(40));
    expect(money(edge, "Lump sum at exit")[0].month).toBe(480);
    expect(money(edge, "Monthly pension")).toHaveLength(0);
    expect(edge.warnings).toHaveLength(0);
  });

  it("S25 each after-tax pension row is the pension times (1 - slab)", () => {
    const r = run({}, G(40));
    const pre = money(r, "Monthly pension");
    const post = r.afterTax.cashflows.filter((c) => c.label === "Monthly pension (after tax)");
    expect(post).toHaveLength(pre.length);
    pre.forEach((c, k) => {
      expect(post[k].month).toBe(c.month);
      expect(post[k].amount).toBeCloseTo(c.amount * 0.7, 6);
    });
    expect(r.afterTax.cashflows.find((c) => c.kind === "exit")?.label).toBe("Lump sum at exit (after tax)");
  });

  it("S37 100% annuity at a 0% annuity rate over a horizon after the exit: nothing received, XIRR n/a in Compare, nothing-pays headline", () => {
    const inputs = { annuityPct: 100, annuityRatePct: 0 };
    const r = run(inputs, G(40));
    expect(received(r)).toHaveLength(0);
    expect(headlineFor(full(inputs))).toBe("At 60 all of your corpus goes into an annuity that pays nothing at a 0% rate.");
    const row = compareResults([{ instanceId: "a", name: "NPS", result: r }]).metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(row.values[0].notApplicable).toBe(true);
  });

  it("S42 shared-summary reference at 30 years: invested ₹36,00,000, received ₹1,66,34,342, gain ₹1,30,34,342, final value ₹41,58,585, 10,950 days, medium, XIRR matches an independent bisection", () => {
    const r = run();
    const s = r.summary;
    expect(s.totalInvested).toBeCloseTo(3_600_000, 6);
    near(s.moneyReceived, 16_634_342);
    near(s.totalGain, 13_034_342);
    near(s.finalValue, 4_158_585);
    expect(s.liquidityDays).toBe(10_950);
    expect(s.risk).toBe("medium");
    expect(Math.abs(s.xirrPct - bisectXirr(r.cashflows))).toBeLessThan(0.01);
    near(r.afterTax.summary.moneyReceived, 16_634_342 - 1_247_576, 2);
  });
});

describe("NPS page, warnings and Compare", () => {
  it("S28 own page: headline, caption, three tiles, year table opening into months, tax note; first year Value ₹1,26,405 against ₹1,20,000 paid", () => {
    const { container } = renderView();
    expect(container.querySelector(".rv-headline")?.textContent).toBe(headlineFor(full()));
    expect(container.querySelector(".rv-caption")?.textContent).toBe("Same return every year, before tax. Rules as of 23 Dec 2026.");
    const tiles = [...container.querySelectorAll(".rv-tiles dt")].map((d) => d.textContent);
    expect(tiles).toEqual(["Paid in until you exit", "Put into annuity", "Tax on the lump sum"]);
    const values = [...container.querySelectorAll(".rv-tiles dd")].map((d) => d.textContent);
    expect(values[0]).toBe(inr(3_600_000));
    expect(values[1]).toBe(inr(figs().annuity));
    expect(values[2]).toBe(inr(figs().lumpTax));
    expect(container.textContent).toMatch(/as we read the Income-tax Act 2025/i);
    expect(container.textContent).toMatch(/Not tax advice/);
    const firstYear = container.querySelector("tr.rv-year")!;
    expect(firstYear.textContent).toContain("2027");
    expect(firstYear.textContent).toContain("₹1,20,000");
    expect(firstYear.textContent).toContain("₹1,26,405");
    expect(container.querySelectorAll("tr.rv-month")).toHaveLength(0);
  });

  it("S41 the horizon changes the table and warning but never the headline; a year opens into at most 12 months labelled from the start date", () => {
    const short = renderView();
    const headline = short.container.querySelector(".rv-headline")!.textContent;
    short.unmount();
    let ws = createOwnPageWorkspace("nps", OWN_START);
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 10 } };
    const run10 = runWorkspace(ws)[0].result!;
    const View = getCalculatorView("nps")!;
    const tenYears = render(createElement(View, { instanceName: "NPS", inputs: ws.instances[0].inputs, globals: effectiveGlobals(ws, ws.instances[0]), result: run10, peers: [], showTax: false, whatIf: () => [] } as never));
    expect(tenYears.container.querySelector(".rv-headline")!.textContent).toBe(headline);
    fireEvent.click(screen.getByRole("button", { name: "Months of 2027" }));
    const months = tenYears.container.querySelectorAll("tr.rv-month");
    expect(months.length).toBeLessThanOrEqual(12);
    expect(months[0].textContent).toContain("Jan 2027");
  });

  it("S43 warnings (1), (2) and (3) are written about the corpus, come in that order, and a zero-contribution instance shows none", () => {
    const r = run({ returnPct: 0, ageNow: 52, annuityPct: 10 }, G(5));
    const joined = r.warnings;
    expect(joined[0]).toMatch(/NPS pays out only from age 60/);
    expect(joined.some((w) => /between ₹8 lakh and ₹12 lakh/.test(w))).toBe(true);
    expect(joined.findIndex((w) => /between ₹8 lakh/.test(w))).toBeGreaterThan(0);
    const zero = run({ monthlyContribution: 0 }, G(5));
    expect(zero.warnings).toHaveLength(0);
    expect(zero.summary.liquidityDays).toBe(10_950);
    expect(zero.summary.risk).toBe("medium");
  });

  it("S43 the view draws no warning text of its own, so each warning shows once (the shared card draws them)", () => {
    const { container, result } = renderView({ ageNow: 52, returnPct: 0 });
    const shortRun = run({ ageNow: 52, returnPct: 0 }, G(10));
    expect(shortRun.warnings.length).toBeGreaterThan(0);
    for (const w of [...result.warnings, ...shortRun.warnings]) expect(container.textContent).not.toContain(w);
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(0);
  });

  it("S29 Compare: NPS with FD (3 instances) and the five-instance mix, built with NPS added last; the share link reopens the same result; locked balance shown with received ₹0", () => {
    const day = new Date("2027-01-01");
    let three = addInstance(addInstance(createWorkspace(day), "fd"), "nps");
    three = addInstance(three, "nps");
    three = updateInstance(three, three.instances[2].instanceId, { inputs: { ...three.instances[2].inputs, subscriber: "government" } });
    expect(three.instances.map((i) => i.calculatorId)).toEqual(["fd", "nps", "nps"]);
    let five = createWorkspace(day);
    for (const id of ["fd", "cagr", "swp", "sip", "nps"]) five = addInstance(five, id);
    expect(five.instances).toHaveLength(5);
    for (const ws of [three, five]) {
      const runs = runWorkspace(ws);
      for (const x of runs) expect(x.result, x.instance.name).toBeDefined();
      const back = parseWorkspace(serializeWorkspace(ws))!;
      expect(back).not.toBeNull();
      expect(runWorkspace(back).map((x) => x.result!.summary)).toEqual(runs.map((x) => x.result!.summary));
      const cmp = compareResults(runs.map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! })));
      expect(cmp.metrics.length).toBeGreaterThan(0);
    }
    const npsRun = runWorkspace(five).find((x) => x.instance.calculatorId === "nps")!.result!;
    expect(npsRun.summary.moneyReceived).toBe(0);
    near(npsRun.summary.finalValue, corpusOf(10_000, 10, 120));
  });

  it("S29 an FD added after an NPS card is auto-linked to it (as after a SIP); Use its own inputs restores the FD's own figures", () => {
    const day = new Date("2027-01-01");
    const ws = addInstance(addInstance(createWorkspace(day), "nps"), "fd");
    const fdInstance = ws.instances[1];
    const keys = Object.keys(fdInstance.links ?? {});
    expect(keys.length).toBe(1);
    expect(fdInstance.links![keys[0]].fromInstanceId).toBe(ws.instances[0].instanceId);
    const unlinked = unlinkInput(ws, fdInstance.instanceId, keys[0]);
    expect(Object.keys(unlinked.instances[1].links ?? {})).toHaveLength(0);
    const own = runWorkspace(unlinked)[1].result!.summary;
    const alone = fd.compute(unlinked.instances[1].inputs, { startDate: "2027-01-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 }).summary;
    expect(own).toEqual(alone);
  });
});

describe("NPS manifest, schema and page strings", () => {
  it("manifest: id nps, name NPS, Investing, 30-year own page, no securities exposure", () => {
    expect(nps.manifest).toMatchObject({ id: "nps", name: "NPS", category: "Investing", defaultHorizonYears: 30, securitiesExposure: false });
    expect(nps.manifest.blurb).toBe("What will my NPS corpus be at exit, and what pension will it give?");
  });

  it("schema: the eight fields with their defaults and limits", () => {
    const by = Object.fromEntries(nps.schema.map((f) => [f.key, f]));
    expect(Object.keys(by)).toEqual(["monthlyContribution", "returnPct", "ageNow", "exitAge", "subscriber", "annuityRatePct", "annuityPct", "stepUpPct"]);
    expect(by.monthlyContribution).toMatchObject({ default: 10_000, min: 0, max: 100_000_000 });
    expect(by.returnPct).toMatchObject({ default: 10, min: -50, max: 50 });
    expect(by.ageNow).toMatchObject({ default: 30, min: 18, max: 59 });
    expect(by.exitAge).toMatchObject({ default: 60, min: 60, max: 85 });
    expect(by.annuityRatePct).toMatchObject({ default: 6, min: 0, max: 30 });
    expect((by.subscriber as { options: { value: string }[] }).options.map((o) => o.value)).toEqual(["private", "government"]);
  });

  it("field help texts say what the numbers mean", () => {
    const help = (key: string) => nps.schema.find((f) => f.key === key)!.help ?? "";
    expect(help("returnPct")).toBe("10 means 10% a year, the same every year. Markets are not guaranteed. Some other sites divide the typed rate by 12 for each month, which shows a higher corpus when the return is above 0.");
    expect(help("annuityRatePct")).toMatch(/6 is only an illustration, not a quote/);
    expect(help("annuityPct")).toMatch(/Leave blank for the minimum the rules require/);
    expect(help("monthlyContribution")).toBe("Paid in at the start of every month until you take the money out.");
  });

  it("seo.json: slug, title, h1 and four FAQ entries with the related links", () => {
    expect(seo.slug).toBe("nps-calculator");
    expect(seo.title).toBe("NPS Calculator India — Corpus, Lump Sum and Monthly Pension at Exit");
    expect(seo.h1).toBe("NPS Calculator");
    expect(seo.faq).toHaveLength(4);
    expect(seo.highlights).toHaveLength(4);
    expect(seo.related.map((r) => r.href)).toEqual(["/sip-calculator/", "/fd-calculator/", "/swp-calculator/", "/compare-investments/"]);
    expect(inrShort(0)).toBe("₹0");
  });
});
