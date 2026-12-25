import { describe, expect, it } from "vitest";
import { compareResults } from "../calculators/core/comparison";
import { parseWorkspace, runWorkspace } from "../calculators/core/workspace";
import { READY_MADE_COMPARISONS, readyMadeHref } from "./ready-made-comparisons";

const TODAY = new Date("2026-04-01");

describe("ready-made comparisons", () => {
  for (const example of READY_MADE_COMPARISONS) {
    it(`${example.id}: the link opens a valid Workspace that computes and compares with no errors`, () => {
      const hash = readyMadeHref(example, TODAY).split("#w=")[1];
      const state = parseWorkspace(hash);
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
});
