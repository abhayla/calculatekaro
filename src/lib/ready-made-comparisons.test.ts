import { describe, expect, it } from "vitest";
import { compareResults } from "../calculators/core/comparison";
import { parseWorkspace, runWorkspace, serializeWorkspace } from "../calculators/core/workspace";
import { READY_MADE_COMPARISONS, readyMadeHref } from "./ready-made-comparisons";
import { SEO_ROUTES, canonicalFor, pathForView, viewForPath } from "./seo-routes";

const TODAY = new Date("2026-04-01");

describe("ready-made comparisons", () => {
  for (const example of READY_MADE_COMPARISONS) {
    it(`${example.id}: the shared state is a valid Workspace that computes and compares with no errors`, () => {
      const state = parseWorkspace(serializeWorkspace(example.build(TODAY)));
      expect(state).not.toBeNull();
      const computed = runWorkspace(state!);
      expect(computed.every((c) => c.result && c.errors.length === 0)).toBe(true);
      expect(state!.instances.length).toBeGreaterThanOrEqual(2);
    });
  }

  it("prepay vs invest: both cards pay out the same total money, so the comparison is fair, and the winner is sane", () => {
    const state = READY_MADE_COMPARISONS.find((e) => e.id === "prepay-vs-invest")!.build(TODAY);
    expect(state.instances.map((i) => i.calculatorId)).toEqual(["home-loan", "home-loan"]);
    const [prepay, invest] = runWorkspace(state).map((c) => c.result!);
    const paidOut = (r: typeof prepay) => r.cashflows.filter((f) => f.kind !== "exit").reduce((t, f) => t + f.amount, 0);
    expect(paidOut(prepay)).toBeCloseTo(paidOut(invest), 4);
    const rows = compareResults([{ instanceId: "a", name: "Prepay", result: prepay }, { instanceId: "b", name: "Invest", result: invest }]);
    expect(rows.metrics.length).toBeGreaterThan(0);
    const edge = invest.summary.finalValue - prepay.summary.finalValue;
    expect(Math.abs(edge)).toBeLessThan(2_000_000);
    expect(Math.abs(edge)).toBeGreaterThan(10_000);
  });

  for (const example of READY_MADE_COMPARISONS) {
    it(`${example.id}: has its own indexable address, in the route table and sitemap source, with static page text`, () => {
      const href = readyMadeHref(example);
      expect(href).toBe(`/${example.slug}/`);
      expect(href).not.toContain("#");
      expect(viewForPath(href)).toBe(example.view);
      expect(pathForView(example.view)).toBe(href);
      const route = SEO_ROUTES.find((r) => r.view === example.view)!;
      expect(canonicalFor(route)).toBe(`https://calculatekaro.in${href}`);
      expect(route.title.length).toBeGreaterThan(20);
      expect(route.description.length).toBeGreaterThan(80);
      expect(route.intro.length).toBeGreaterThan(80);
      expect((route.faq ?? []).length).toBeGreaterThanOrEqual(2);
      expect(new Set(SEO_ROUTES.map((r) => r.slug)).size).toBe(SEO_ROUTES.length);
    });

    if (example.id === "prepay-vs-invest") it(`${example.id}: the numbers the page text states match the inputs the cards use`, () => {
      const first = example.page.instances[0].inputs;
      const text = [...(example.page.highlights ?? []), example.page.description].join(" ");
      expect(text).toContain("₹50 lakh");
      expect(first.loanAmount).toBe(5_000_000);
      expect(text).toContain("8.75%");
      expect(first.ratePct).toBe(8.75);
      expect(text).toContain("₹10,000");
      expect(first.yearlyPrepayment).toBe(10_000);
      expect(text).toContain("12%");
      expect(first.investReturnPct).toBe(12);
      expect(example.build(TODAY).assumptions.horizonYears).toBe(10);
    });
  }
});
