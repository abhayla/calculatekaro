import { describe, expect, it } from "vitest";
import fd from "../fd";
import { compareResults } from "../core/comparison";
import { defaultsFor } from "../core/schema-validation";
import { addInstance, createWorkspace, fundingSourceFor, parseWorkspace, runWorkspace, serializeWorkspace, updateInstance } from "../core/workspace";
import { InputValidationError, type GlobalAssumptions, type InputValues, type StandardResult } from "../core/types";
import retirement, { answerFor } from "./index";
import { closeEnough, feeAt, monthlySavingNeeded, planFrom } from "./plan";
import { monthRowsFor } from "./table-rows";
import { groupByYear } from "../../lib/year-month-table";

const G = (years = 40, over: Partial<GlobalAssumptions> = {}): GlobalAssumptions => ({ startDate: "2027-01-01", horizonMonths: Math.round(years * 12), inflationPct: 6, taxSlabPct: 30, ...over });
const EDU: InputValues = { goal: "education" };
const run = (inputs: InputValues, globals = G()): StandardResult => retirement.compute(inputs, globals);
const plan = (inputs: InputValues, globals = G()) => planFrom({ ...defaultsFor(retirement.schema), ...inputs }, globals);
const answer = (inputs: InputValues, globals = G()) => answerFor({ ...defaultsFor(retirement.schema), ...inputs }, globals);
const rupee = (n: number): number => Math.round(n);
const monthly = (rate: number): number => Math.pow(1 + rate / 100, 1 / 12) - 1;

/** Independent reference: plain loops, no closed form for "what you will have", closed form only for the need. */
function refRetirement(o: { age: number; retire: number; spend: number; saved: number; saving: number; rb: number; ra: number; inf: number; end: number; step?: number }) {
  const rb = monthly(o.rb);
  const ra = monthly(o.ra);
  const retire = Math.max(o.retire, o.age);
  const T = Math.round((retire - o.age) * 12);
  const N = Math.round(Math.max(0, o.end - retire) * 12);
  const step = (o.step ?? 0) / 100;
  const pay = Array.from({ length: N }, (_, m) => o.spend * Math.pow(1 + o.inf / 100, (T + m) / 12));
  const need = pay.reduce((sum, p, m) => sum + p / Math.pow(1 + ra, m), 0);
  let have = o.saved;
  for (let t = 0; t < T; t++) have = (have + o.saving * Math.pow(1 + step, Math.floor(t / 12))) * (1 + rb);
  const G_ = Math.pow(1 + rb, T);
  let F = 0;
  for (let t = 0; t < T; t++) F += Math.pow(1 + step, Math.floor(t / 12)) * Math.pow(1 + rb, T - t);
  let balance = have;
  let lasts = N;
  for (let m = 0; m < N; m++) {
    if (pay[m] - balance > Math.max(0.005, 1e-9 * pay[m])) { lasts = m; break; }
    balance = (balance - pay[m]) * (1 + ra);
  }
  return { T, N, need, have, first: pay[0], saving: T > 0 ? Math.max(0, (need - o.saved * G_) / F) : null, lasts };
}
const RD = { age: 30, retire: 60, spend: 50_000, saved: 1_000_000, saving: 20_000, rb: 10, ra: 7, inf: 6, end: 85 };

describe("Retirement and FIRE reference cases", () => {
  it("S1 defaults: need, today's money, what you will have, first month, saving needed, months paid", () => {
    const ref = { source: "hand-derived: need = sum of payments / (1+ra)^offset; saving needed = (need - saved*G)/F (spec 'Formula'); node script 2026-12-23" };
    expect(ref.source).toBeTruthy();
    const p = plan({});
    expect(p.T).toBe(360);
    expect(p.payments).toHaveLength(300);
    expect(rupee(p.need)).toBe(76_817_453);
    expect(rupee(p.needToday)).toBe(13_374_697);
    expect(rupee(p.have)).toBe(59_035_257);
    expect(rupee(p.payments[0].amount)).toBe(287_175);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(28_553);
    expect(p.monthsPaid).toBe(224);
    expect(p.lastsAge).toBe(78);
    const r = refRetirement(RD);
    expect(p.need).toBeCloseTo(r.need, 4);
    expect(p.have).toBeCloseTo(r.have, 4);
    const a = answer({});
    expect(a.headline).toBe("You will fall short: you will have ₹5.9 crore at age 60 but need ₹7.68 crore (₹1.34 crore in today's money), so your money will not last until age 85.");
    expect(a.headline).not.toMatch(/78/);
    expect(a.tiles.map((t) => [t.label, t.value, t.sub])).toEqual([
      ["Saving needed a month", "₹28,553", undefined],
      ["Spending in your first month", "₹2,87,175", "₹50,000 in today's money"],
      ["Money lasts until", "about age 78", undefined],
    ]);
    expect(a.captions.join(" ")).toContain("The answer above covers your whole plan. The comparison below looks 40 years ahead.");
    expect(a.captions.join(" ")).toContain("Prices rise 6% a year");
  });

  it("S2 on track: saving 30,000 gives 7,98,28,184 and the headline says on track", () => {
    const p = plan({ saving: 30_000 });
    expect(rupee(p.have)).toBe(79_828_184);
    expect(p.monthsPaid).toBe(300);
    expect(answer({ saving: 30_000 }).headline).toBe("You are on track: you will have ₹7.98 crore at age 60 and need ₹7.68 crore (₹1.34 crore in today's money).");
    expect(answer({ saving: 30_000 }).tiles[0].value).toBe("₹28,553");
  });

  it("S3 enough without saving more: saved 5 crore, saving 0", () => {
    const inputs = { saved: 50_000_000, saving: 0 };
    expect(rupee(plan(inputs).have)).toBe(872_470_113);
    const a = answer(inputs);
    expect(a.headline).toBe("You already have enough: what you have saved grows to ₹87.25 crore by age 60, and you need ₹7.68 crore (₹1.34 crore in today's money).");
    expect(a.tiles[0].value).toBe("₹0");
  });

  it("S4 retire now and enough: age 60, retire 60, saved 2 crore", () => {
    const inputs = { age: 60, retireAge: 60, saved: 20_000_000 };
    const p = plan(inputs);
    expect(p.T).toBe(0);
    expect(rupee(p.need)).toBe(13_374_697);
    const a = answer(inputs);
    expect(a.headline).toBe("You can retire now: you have ₹2 crore and need ₹1.34 crore to last until age 85.");
    expect(a.tiles[0].value).toBe("n/a");
    expect(a.tiles[1].sub).toBeUndefined();
  });

  it("S5 retire now and short: age 60, retire 60, saved 10 lakh lasts 20 months, about age 61", () => {
    const inputs = { age: 60, retireAge: 60 };
    const p = plan(inputs);
    expect(p.monthsPaid).toBe(20);
    expect(p.lastsAge).toBe(61);
    const a = answer(inputs);
    expect(a.headline).toBe("You cannot retire now: you need ₹1.34 crore and have ₹10 lakh; that is not enough to last until age 85.");
    expect(a.tiles[0].value).toBe("n/a");
    expect(a.tiles[2].value).toBe("about age 61");
  });

  it("S6 retire age below age gives exactly the result of retiring at the age, and every printed age is the age", () => {
    const below = answer({ age: 50, retireAge: 45 });
    const same = answer({ age: 50, retireAge: 50 });
    expect(below).toEqual(same);
    expect(plan({ age: 50, retireAge: 45 }).T).toBe(0);
    expect(below.headline).toMatch(/age 50|retire now/);
    expect(below.headline).not.toMatch(/age 45/);
  });

  it("S7 end age at or below retiring age: nothing to fund, need 0, no spending cashflows", () => {
    for (const endAge of [60, 30]) {
      const inputs = { endAge };
      const p = plan(inputs);
      expect(p.payments).toHaveLength(0);
      expect(p.need).toBe(0);
      const a = answer(inputs);
      expect(a.headline).toBe(`Nothing to fund: your plan ends at age ${endAge}, which is not after the age you retire at (60).`);
      expect(a.tiles.map((t) => t.value)).toEqual(["₹0", "none", "no spending"]);
      expect(a.tiles[1].sub).toBeUndefined();
      const r = run(inputs);
      expect(r.cashflows.some((c) => c.label === "Retirement spending")).toBe(false);
      expect(r.cashflows[0].label).toBe("Already saved");
      expect(r.cashflows[r.cashflows.length - 1].label).toBe("Money left");
      expect(r.breakdown.find((b) => b.key === "lasts")!.value).toBe("nothing to fund");
      expect(plan(inputs).P).toBe(360);
    }
  });

  it("S8 return after retirement below inflation: need 12,58,60,133, saving 52,139, 167 months", () => {
    const p = plan({ returnAfter: 3 });
    expect(rupee(p.need)).toBe(125_860_133);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(52_139);
    expect(p.monthsPaid).toBe(167);
  });

  it("S9 both returns 0 and inflation 0: need 1,50,00,000, will have 82,00,000, saving 38,889, 164 months", () => {
    const ref = { source: "hand-derived: spending x months = 50,000 x 300 = 1,50,00,000; have = 10,00,000 + 20,000 x 360 = 82,00,000; saving = (1,50,00,000 - 10,00,000) / 360 = 38,888.9" };
    expect(ref.source).toBeTruthy();
    const p = plan({ returnBefore: 0, returnAfter: 0 }, G(40, { inflationPct: 0 }));
    expect(p.need).toBeCloseTo(15_000_000, 4);
    expect(p.have).toBeCloseTo(8_200_000, 4);
    expect(p.savingNeeded as number).toBeCloseTo(38_888.89, 2);
    expect(p.monthsPaid).toBe(164);
  });

  it("S10 yearly increase 10 percent: will have 13,77,60,207 and the saving tile has its sub-line", () => {
    const p = plan({ stepUpPct: 10 });
    expect(rupee(p.have)).toBe(137_760_207);
    const a = answer({ stepUpPct: 10 });
    expect(a.headline.startsWith("You are on track")).toBe(true);
    expect(a.tiles[0].value).toBe("₹9,870");
    expect(a.tiles[0].sub).toBe("the first year's saving, raised 10% every year");
    expect(answer({ stepUpPct: 0 }).tiles[0].sub).toBeUndefined();
  });

  it("S11 monthly saving 0 with years to go: will have 1,74,49,402, 62 months, saving needed 28,553", () => {
    const p = plan({ saving: 0 });
    expect(rupee(p.have)).toBe(17_449_402);
    expect(p.monthsPaid).toBe(62);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(28_553);
  });

  it("S12 shared inflation 0: need 72,54,529 and the saved money alone is enough", () => {
    const g = G(40, { inflationPct: 0 });
    expect(rupee(plan({}, g).need)).toBe(7_254_529);
    const a = answer({ saving: 0 }, g);
    expect(a.headline.startsWith("You already have enough")).toBe(true);
  });

  it("S13 horizon 1, 10 and 40 years: the headline does not change, the result is cut at the horizon", () => {
    const headline = answer({}).headline;
    for (const years of [1, 10, 40]) {
      expect(answer({}, G(years)).headline).toBe(headline);
      const r = run({}, G(years));
      expect(r.timeline).toHaveLength(years * 12 + 1);
      expect(r.cashflows.some((c) => c.label === "Retirement spending")).toBe(years === 40);
    }
    const ten = run({}, G(10));
    expect(ten.cashflows[ten.cashflows.length - 1].kind).toBe("exit");
    expect(ten.cashflows[ten.cashflows.length - 1].month).toBe(120);
    for (const years of [1, 10, 40]) {
      const r = run(EDU, G(years));
      expect(r.timeline).toHaveLength(years * 12 + 1);
      expect(answer(EDU, G(years)).headline).toBe(answer(EDU).headline);
    }
  });

  it("S14 horizon longer than the plan: payments end at month 120, leftover only above the tolerance, flat after, no horizon caption", () => {
    const inputs = { age: 70, retireAge: 70, endAge: 80, saved: 20_000_000 };
    const r = run(inputs, G(40));
    const paid = r.cashflows.filter((c) => c.label === "Retirement spending");
    expect(paid).toHaveLength(120);
    expect(paid[119].month).toBe(119);
    const left = r.cashflows.filter((c) => c.kind === "exit");
    expect(left.length).toBeLessThanOrEqual(1);
    if (left.length === 1) expect(left[0].amount).toBeGreaterThan(0.005);
    expect(r.timeline[240].value).toBeCloseTo(r.timeline[480].value, 6);
    expect(answer(inputs).captions.join(" ")).not.toContain("The comparison below looks");
  });

  it("S15 decimal ages 30.5, 60.5, 85: T 360, N 294, need 7,54,51,175, saving 27,895, headline prints age 61", () => {
    const inputs = { age: 30.5, retireAge: 60.5 };
    const p = plan(inputs);
    expect(p.T).toBe(360);
    expect(p.payments).toHaveLength(294);
    expect(rupee(p.need)).toBe(75_451_175);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(27_895);
    expect(answer(inputs).headline).toContain("at age 61");
  });

  it("S16 retire early: retire 40 with saving 60,000: need 3,94,51,658, will have 1,46,81,198, saving 1,82,957, about age 54", () => {
    const inputs = { retireAge: 40, saving: 60_000 };
    const p = plan(inputs);
    expect(p.T).toBe(120);
    expect(p.payments).toHaveLength(540);
    expect(rupee(p.need)).toBe(39_451_658);
    expect(rupee(p.have)).toBe(14_681_198);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(182_957);
    expect(p.monthsPaid).toBe(175);
    expect(answer(inputs).tiles[2].value).toBe("about age 54");
    expect(answer(inputs).headline.startsWith("You will fall short")).toBe(true);
  });

  it("S17 nothing saved and nothing added, retire now: lasts 0 months, about age 60, only the zero exit", () => {
    const inputs = { age: 60, retireAge: 60, saved: 0, saving: 0 };
    const p = plan(inputs);
    expect(p.monthsPaid).toBe(0);
    const a = answer(inputs);
    expect(a.headline.startsWith("You cannot retire now")).toBe(true);
    expect(a.tiles[2].value).toBe("about age 60");
    const r = run(inputs);
    expect(r.cashflows).toHaveLength(1);
    expect(r.cashflows[0].kind).toBe("exit");
    expect(r.cashflows[0].amount).toBe(0);
  });

  it("S18 largest spending and 30 percent inflation: finite numbers, crore grouping, no NaN", () => {
    const g = G(40, { inflationPct: 30 });
    const inputs = { spend: 100_000_000 };
    const p = plan(inputs, g);
    for (const v of [p.need, p.needToday, p.have, p.balances[p.balances.length - 1]]) expect(Number.isFinite(v)).toBe(true);
    const a = answer(inputs, g);
    expect(a.headline).not.toMatch(/NaN|Infinity/);
    expect(a.headline).toMatch(/crore/);
    expect(JSON.stringify(run(inputs, g))).not.toMatch(/NaN|Infinity/);
  });

  it("S19 returns of -20 and 40 percent, each alone: finite numbers and no NaN", () => {
    const overs: InputValues[] = [{ returnBefore: -20, returnAfter: -20 }, { returnBefore: 40, returnAfter: 40 }, { returnBefore: -20 }, { returnAfter: 40 }];
    for (const over of overs) {
      const p = plan(over);
      expect(Number.isFinite(p.need) && Number.isFinite(p.have)).toBe(true);
      expect(p.savingNeeded === null || Number.isFinite(p.savingNeeded)).toBe(true);
      expect(answer(over).headline).not.toMatch(/NaN|Infinity/);
    }
  });
});

describe("Education goal", () => {
  it("S20 defaults: fees, need 42,01,511, will have 35,40,612, saving 18,281, pays 3 of 4 years", () => {
    const ref = { source: "hand-derived: fee k = 20,00,000/4 x 1.08^(10+k); need = sum fee_k/(1+r)^(12k); node script 2026-12-23" };
    expect(ref.source).toBeTruthy();
    const p = plan(EDU);
    expect(p.T).toBe(120);
    expect(p.payments.map((x) => rupee(x.amount))).toEqual([1_079_462, 1_165_819, 1_259_085, 1_359_812]);
    expect(rupee(p.need)).toBe(4_201_511);
    expect(rupee(p.have)).toBe(3_540_612);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(18_281);
    expect(p.paidCount).toBe(3);
    const a = answer(EDU);
    expect(a.headline).toBe("You will fall short: you will have ₹35.41 lakh when the course starts but need ₹42.02 lakh for the fees, so not every year is covered.");
    expect(a.headline).not.toMatch(/3 of 4/);
    expect(a.tiles.map((t) => [t.label, t.value, t.sub])).toEqual([
      ["Saving needed a month", "₹18,281", undefined],
      ["First year's fee", "₹10,79,462", "₹5,00,000 in today's money"],
      ["Years paid", "3 of 4 years", undefined],
    ]);
    expect(a.captions.join(" ")).toContain("Fees rise 8% a year");
    expect(a.captions.join(" ")).not.toContain("Prices rise");
  });

  it("S21 on track: saving 20,000 gives 45,47,900 and all 4 years", () => {
    const p = plan({ ...EDU, eduSaving: 20_000 });
    expect(rupee(p.have)).toBe(4_547_900);
    const a = answer({ ...EDU, eduSaving: 20_000 });
    expect(a.headline).toBe("You are on track: you will have ₹45.48 lakh when the course starts and need ₹42.02 lakh for the fees.");
    expect(a.tiles[2].value).toBe("all 4 years");
  });

  it("S22 enough already: saved 50 lakh, saving 0: will have 1,29,68,712", () => {
    const inputs = { ...EDU, eduSaved: 5_000_000, eduSaving: 0 };
    expect(rupee(plan(inputs).have)).toBe(12_968_712);
    expect(answer(inputs).headline).toBe("You already have enough: what you have saved grows to ₹1.3 crore by the time the course starts, and you need ₹42.02 lakh.");
    expect(answer(inputs).tiles[0].value).toBe("₹0");
  });

  it("S23 course starts now: need 19,46,113, have 2 lakh, pays 0 of 4, saving n/a", () => {
    const inputs = { ...EDU, eduStartsIn: 0 };
    const p = plan(inputs);
    expect(p.T).toBe(0);
    expect(p.payments.map((x) => rupee(x.amount))).toEqual([500_000, 540_000, 583_200, 629_856]);
    expect(rupee(p.need)).toBe(1_946_113);
    expect(p.paidCount).toBe(0);
    const a = answer(inputs);
    expect(a.headline).toBe("You do not have enough yet: the course needs ₹19.46 lakh and you have ₹2 lakh, so not every year is covered.");
    expect(a.tiles[0].value).toBe("n/a");
    expect(a.tiles[1].sub).toBeUndefined();
    expect(a.tiles[2].value).toBe("0 of 4 years");
  });

  it("S24 one-year course: one fee of 43,17,850, saving 18,858, pays 0 of 1", () => {
    const inputs = { ...EDU, eduYears: 1 };
    const p = plan(inputs);
    expect(rupee(p.need)).toBe(4_317_850);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(18_859);
    expect(answer(inputs).tiles[2].value).toBe("0 of 1 year");
  });

  it("S25 part year: 2.5 years means 3 fees of a third each", () => {
    const inputs = { ...EDU, eduYears: 2.5 };
    const p = plan(inputs);
    expect(p.payments.map((x) => rupee(x.amount))).toEqual([1_439_283, 1_554_426, 1_678_780]);
    expect(rupee(p.need)).toBe(4_239_819);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(18_471);
    expect(p.paidCount).toBe(2);
  });

  it("S26 fee rise 0 and return 0: 4 fees of 5,00,000, will have exactly 20,00,000 and that is on track", () => {
    const ref = { source: "hand-derived: 2,00,000 + 15,000 x 120 = 20,00,000 equals 4 x 5,00,000; tolerance treats equal as paid" };
    expect(ref.source).toBeTruthy();
    const inputs = { ...EDU, eduFeeRise: 0, eduReturn: 0 };
    const p = plan(inputs);
    expect(p.need).toBeCloseTo(2_000_000, 4);
    expect(p.have).toBeCloseTo(2_000_000, 4);
    expect(p.paidCount).toBe(4);
    expect(answer(inputs).headline.startsWith("You are on track")).toBe(true);
    expect(answer(inputs).tiles[2].value).toBe("all 4 years");
  });

  it("S27 education with a yearly increase of 10 percent: will have 49,89,607, saving 12,356", () => {
    const inputs = { ...EDU, stepUpPct: 10 };
    const p = plan(inputs);
    expect(rupee(p.have)).toBe(4_989_607);
    expect(Math.ceil((p.savingNeeded as number) - 1e-9)).toBe(12_356);
    expect(answer(inputs).tiles[0].sub).toBe("the first year's saving, raised 10% every year");
    expect(answer(inputs).headline.startsWith("You are on track")).toBe(true);
  });

  it("S28 shared inflation 0 and 30 give the same education headline", () => {
    expect(answer(EDU, G(40, { inflationPct: 0 })).headline).toBe(answer(EDU, G(40, { inflationPct: 30 })).headline);
    expect(plan(EDU, G(40, { inflationPct: 0 })).need).toBe(plan(EDU, G(40, { inflationPct: 30 })).need);
  });

  it("S41 education case 1: starts now with 1 crore saved: headline, tiles and 48 table rows", () => {
    const inputs = { ...EDU, eduStartsIn: 0, eduSaved: 10_000_000, eduSaving: 0 };
    const a = answer(inputs);
    expect(a.headline).toBe("You already have enough: you have ₹1 crore and the course needs ₹19.46 lakh.");
    expect(a.tiles.map((t) => [t.value, t.sub])).toEqual([["n/a", undefined], ["₹5,00,000", undefined], ["all 4 years", undefined]]);
    expect(plan(inputs).P).toBe(48);
    expect(monthRowsFor(plan(inputs), "2027-01-01")).toHaveLength(48);
  });
});

describe("Both goals", () => {
  const retirementKeys = ["age", "retireAge", "spend", "saved", "saving", "returnBefore", "returnAfter", "endAge"];
  const educationKeys = ["eduCost", "eduStartsIn", "eduYears", "eduSaved", "eduSaving", "eduReturn", "eduFeeRise"];
  const field = (key: string) => retirement.schema.find((f) => f.key === key) as { min: number; max: number; default: number };

  it("S29 every field at its minimum and maximum, alone and together: accepted, finite, headline and tiles sane", () => {
    const keys = [...retirementKeys, ...educationKeys, "stepUpPct"];
    const sets: InputValues[] = [{}, EDU];
    for (const base of sets) {
      const mine = base.goal === "education" ? educationKeys : retirementKeys;
      const edges = (pick: "min" | "max"): InputValues => Object.fromEntries([...mine, "stepUpPct"].map((k) => [k, field(k)[pick]]));
      const cases: InputValues[] = [edges("min"), edges("max")];
      for (const k of keys) for (const pick of ["min", "max"] as const) cases.push({ [k]: field(k)[pick] });
      cases.push({ saved: 0 }, { saving: 0 }, { endAge: 30 }, { eduSaved: 0, eduSaving: 0 }, { eduStartsIn: 30, eduYears: 1 }, { stepUpPct: null }, { stepUpPct: 0 }, { stepUpPct: 50 });
      for (const c of cases) {
        const inputs = { ...base, ...c };
        const r = run(inputs);
        expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
        const a = answer(inputs);
        expect(a.headline).not.toMatch(/NaN|Infinity|undefined/);
        expect(a.tiles).toHaveLength(3);
        for (const t of a.tiles) expect(`${t.value}${t.sub ?? ""}`).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
    expect(plan({ stepUpPct: null }).have).toBe(plan({ stepUpPct: 0 }).have);
  });

  it("S30 one step outside each range and blank are rejected with the validator message; a hidden field never blocks", () => {
    const numeric = [...retirementKeys, ...educationKeys];
    for (const k of numeric) {
      const goal = educationKeys.includes(k) ? "education" : "retirement";
      const f = field(k);
      const step = k.startsWith("return") || k === "eduReturn" || k === "eduFeeRise" ? 0.1 : 1;
      expect(() => retirement.compute({ goal, [k]: (f.min as number) - step }, G())).toThrow(InputValidationError);
      expect(() => retirement.compute({ goal, [k]: (f.max as number) + step }, G())).toThrow(InputValidationError);
      expect(() => retirement.compute({ goal, [k]: null as unknown as number }, G())).toThrow(new RegExp(k));
    }
    expect(() => retirement.compute({ goal: "retirement", eduCost: -5 }, G())).not.toThrow();
    expect(() => retirement.compute({ goal: "education", age: 5 }, G())).not.toThrow();
    expect(() => retirement.compute({ stepUpPct: 50.1 }, G())).toThrow(InputValidationError);
    expect(() => retirement.compute({ stepUpPct: -0.1 }, G())).toThrow(InputValidationError);
  });

  it("S31 goal switch: typed values of the other goal are kept in the inputs and used again when switching back", () => {
    let ws = addInstance(createWorkspace(new Date("2027-01-01")), "retirement-fire");
    const id = ws.instances[0].instanceId;
    ws = updateInstance(ws, id, { inputs: { spend: 77_000, eduCost: 3_000_000 } });
    const edu = updateInstance(ws, id, { inputs: { ...ws.instances[0].inputs, goal: "education" } });
    expect(edu.instances[0].inputs).toMatchObject({ spend: 77_000, eduCost: 3_000_000, goal: "education" });
    const back = updateInstance(edu, id, { inputs: { ...edu.instances[0].inputs, goal: "retirement" } });
    expect(runWorkspace(back)[0].result!.warnings).toEqual([]);
    expect(back.instances[0].inputs.spend).toBe(77_000);
  });

  it("S32a Compare at 40 years: next to an FD, with four others and twice; the table fills and nothing invested shows return n/a", () => {
    let ws = createWorkspace(new Date("2027-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 40 } };
    for (const id of ["retirement-fire", "fd", "sip", "retirement-fire", "fd"]) ws = addInstance(ws, id);
    ws = updateInstance(ws, ws.instances[3].instanceId, { inputs: { goal: "education" } });
    const fdBefore = ws.instances[4].inputs;
    const entries = runWorkspace(ws).map((x) => ({ instanceId: x.instance.instanceId, name: x.instance.name, result: x.result! }));
    expect(entries).toHaveLength(5);
    expect(ws.instances[4].inputs).toEqual(fdBefore);
    expect(ws.instances[4].links ?? {}).toEqual({});
    const table = compareResults(entries);
    expect(table.metrics.every((m) => m.values.length === 5)).toBe(true);
    expect(table.timelines).toHaveLength(5);
    for (const e of entries) expect(JSON.stringify(e.result)).not.toMatch(/NaN|Infinity/);
    const nothingBack = run({ saved: 0, saving: 0, endAge: 60 });
    expect(Number.isFinite(nothingBack.summary.xirrPct) || Number.isNaN(nothingBack.summary.xirrPct)).toBe(true);
  });

  it("S32b Compare at 10 years: an FD added after the card links as funded, and a per-card inflation override changes the retirement need only", () => {
    let ws = createWorkspace(new Date("2027-01-01"));
    ws = { ...ws, assumptions: { ...ws.assumptions, horizonYears: 10 } };
    ws = addInstance(ws, "retirement-fire");
    ws = addInstance(ws, "fd");
    expect(fundingSourceFor(ws, ws.instances[1])?.calculatorId).toBe("retirement-fire");
    const base = answer({}, G(10)).headline;
    const higher = answer({}, G(10, { inflationPct: 9 })).headline;
    expect(higher).not.toBe(base);
    expect(answer(EDU, G(10, { inflationPct: 9 })).headline).toBe(answer(EDU, G(10)).headline);
    expect(fd.manifest.id).toBe("fd");
  });

  it("S33 shared link round trip: retirement and education cards reopen with the same inputs and results", () => {
    let ws = addInstance(addInstance(createWorkspace(new Date("2027-01-01")), "retirement-fire"), "retirement-fire");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { saving: 31_000, stepUpPct: 5 } });
    ws = updateInstance(ws, ws.instances[1].instanceId, { inputs: { goal: "education", eduYears: 3 } });
    const back = parseWorkspace(serializeWorkspace(ws))!;
    expect(back.instances.map((i) => i.inputs)).toEqual(ws.instances.map((i) => i.inputs));
    expect(runWorkspace(back).map((r) => r.result!.summary.finalValue)).toEqual(runWorkspace(ws).map((r) => r.result!.summary.finalValue));
  });

  it("S34 year table: the first year opens into at most 12 months, the last row equals the final balance, it runs to the plan end beyond the horizon, and no table at T + N = 0", () => {
    const p = plan({});
    const rows = monthRowsFor(p, "2027-01-01");
    expect(rows).toHaveLength(p.P);
    expect(p.P).toBe(660);
    const years = groupByYear(rows, [{ key: "saved", label: "Saved in the year", kind: "flow" }, { key: "taken", label: "Taken out in the year", kind: "flow" }, { key: "balance", label: "Money at year end", kind: "balance" }]);
    expect(years[0].months.length).toBeLessThanOrEqual(12);
    expect(rows[rows.length - 1].values.balance).toBeCloseTo(p.balances[p.balances.length - 1], 6);
    expect(rows.slice(0, 12).every((r) => r.values.saved === 20_000)).toBe(true);
    expect(monthRowsFor(plan({ age: 60, retireAge: 60, endAge: 60 }), "2027-01-01")).toHaveLength(0);
    expect(run({}, G(10)).timeline).toHaveLength(121);
  });

  it("S35 Advanced collapsed and open give the same headline for both goals", () => {
    const defaults = defaultsFor(retirement.schema);
    for (const base of [{}, EDU]) {
      const open = Object.fromEntries(retirement.schema.filter((f) => f.advanced).map((f) => [f.key, defaults[f.key]]));
      expect(answer({ ...base, ...open }).headline).toBe(answer(base).headline);
    }
  });

  it("S36 long plan: age 18, retire 90, end 110: case 2, 1,104 table rows, horizon caption says 92 years", () => {
    const inputs = { age: 18, retireAge: 90, endAge: 110 };
    const p = plan(inputs);
    expect(p.T).toBe(864);
    expect(p.payments).toHaveLength(240);
    expect(monthRowsFor(p, "2027-01-01")).toHaveLength(1104);
    const a = answer(inputs);
    expect(a.headline.startsWith("You already have enough")).toBe(true);
    expect(a.captions.join(" ")).toContain("The comparison below looks 40 years ahead.");
    expect(JSON.stringify(run(inputs))).not.toMatch(/NaN|Infinity/);
  });

  it("S37 phone view: the manifest does not borrow the bottom bar words and asks for the longest look-ahead", () => {
    expect(retirement.manifest.defaultHorizonYears).toBe(40);
    expect((retirement.manifest as { barWords?: unknown }).barWords).toBeUndefined();
    expect(retirement.manifest.id).toBe("retirement-fire");
    expect(retirement.manifest.securitiesExposure).toBe(true);
  });

  it("S38 a month-end start date keeps the month labels right", () => {
    const rows = monthRowsFor(plan({}), "2027-01-31");
    expect(rows.slice(0, 3).map((r) => r.label)).toEqual(["Jan 2027", "Feb 2027", "Mar 2027"]);
  });

  it("S39 retiring now with nothing to fund: nothing to fund headline, no table, saved money returns as Money left", () => {
    for (const endAge of [60, 30]) {
      const inputs = { age: 60, retireAge: 60, endAge };
      expect(answer(inputs).headline.startsWith("Nothing to fund")).toBe(true);
      expect(answer(inputs).tiles.map((t) => t.value)).toEqual(["n/a", "none", "no spending"]);
      expect(monthRowsFor(plan(inputs), "2027-01-01")).toHaveLength(0);
      const r = run(inputs);
      expect(r.cashflows.map((c) => [c.label, c.month])).toEqual([["Already saved", 0], ["Money left", 480]]);
      expect(r.cashflows[0].amount).toBeCloseTo(-r.cashflows[1].amount, 6);
    }
    const zero = run({ age: 60, retireAge: 60, endAge: 60, saved: 0 });
    expect(zero.cashflows).toHaveLength(1);
    expect(JSON.stringify(zero)).not.toMatch(/NaN|Infinity/);
  });

  it("S40 inflation outside what the page can use: finite numbers, finite real values, and the caption only for the bad ones", () => {
    for (const inflationPct of [-150, -100, -50, 0, 100, 500, Number.NaN]) {
      const g = G(40, { inflationPct });
      const r = run({}, g);
      expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
      expect(Number.isFinite(r.summary.realValue)).toBe(true);
      expect(Number.isFinite(r.afterTax.summary.realValue)).toBe(true);
      expect(plan({}, g).balances.every((b) => b >= 0)).toBe(true);
      const caption = answer({}, g).captions.join(" ");
      const bad = [-150, -100, -50].includes(inflationPct) || Number.isNaN(inflationPct);
      expect(caption.includes("is outside what this page can use; 0% is used.")).toBe(bad);
    }
  });
});

describe("Engine reference values", () => {
  it("R1 to R4 Motilal Oswal samples read as a target at the goal date: our monthly saving needed", () => {
    const ref = { source: "https://www.motilaloswalmf.com retirement calculator samples A to D, opened 2026-12-23; ours differ by compounding the monthly rate (research.md)" };
    expect(ref.source).toBeTruthy();
    const cases: [number, number, number, number, number][] = [
      [20_000_000, 240, 1_000_000, 10, 18_332.52],
      [10_000_000, 120, 1_000_000, 12, 30_772.53],
      [50_000_000, 360, 1_000_000, 8, 28_172.24],
      [30_000_000, 300, 2_000_000, 6, 31_513.92],
    ];
    for (const [target, months, saved, ret, expected] of cases) expect(monthlySavingNeeded(target, saved, months, ret, 0) as number).toBeCloseTo(expected, 1);
    expect(monthlySavingNeeded(20_000_000, 1_000_000, 0, 10, 0)).toBeNull();
  });

  it("R5 Finnovate neutral run: our need, what you will have and months paid against the site's 9.61 crore, 3.94 crore, about 64", () => {
    const ref = { source: "https://www.finnovate.in retirement planner neutral run, opened 2026-12-23; convention differs (research.md R5)" };
    expect(ref.source).toBeTruthy();
    const p = plan({ age: 30, retireAge: 55, endAge: 80, spend: 100_000, saved: 0, saving: 25_000, returnBefore: 11, returnAfter: 8 });
    expect(rupee(p.need)).toBe(102_938_272);
    expect(rupee(p.have)).toBe(36_336_529);
    expect(p.monthsPaid).toBe(90);
  });

  it("R6 education fee inflation: 44,00,000 up 7 percent for a year, and 20,00,000 at 10 percent for ten years", () => {
    const ref = { source: "https://www.hdfcfund.com education planner default (47,08,000) and Finnovate printed example (about 52 lakh), opened 2026-12-23" };
    expect(ref.source).toBeTruthy();
    expect(feeAt(4_400_000, 7, 12)).toBeCloseTo(4_708_000, 2);
    expect(rupee(feeAt(2_000_000, 10, 120))).toBe(5_187_485);
  });

  it("R7 both returns and inflation 0: need is spending times months and saving needed is need minus saved over the months", () => {
    const ref = { source: "hand-derived: 40,000 x 240 months = 96,00,000; (96,00,000 - 6,00,000) / 120 = 75,000" };
    expect(ref.source).toBeTruthy();
    const p = plan({ age: 50, retireAge: 60, endAge: 80, spend: 40_000, saved: 600_000, saving: 0, returnBefore: 0, returnAfter: 0 }, G(40, { inflationPct: 0 }));
    expect(p.need).toBeCloseTo(9_600_000, 4);
    expect(p.savingNeeded as number).toBeCloseTo(75_000, 4);
  });

  it("the tolerance treats a rupee-cent difference as equal and a rupee as different", () => {
    expect(closeEnough(100, 100.004)).toBe(true);
    expect(closeEnough(100, 101)).toBe(false);
    expect(closeEnough(1e12, 1e12 + 500)).toBe(true);
  });
});
