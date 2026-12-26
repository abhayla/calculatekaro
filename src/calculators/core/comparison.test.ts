import { describe, expect, it } from "vitest";
import { compareResults } from "./comparison";
import { addInstance, createWorkspace, runWorkspace } from "./workspace";

describe("compareResults", () => {
  const ws = ["fd", "sip", "fd"].reduce(addInstance, createWorkspace(new Date("2026-04-01")));
  const entries = runWorkspace(ws).map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! }));

  it("highlights the best by each metric and never highlights total invested", () => {
    const cmp = compareResults(entries);
    const byKey = Object.fromEntries(cmp.metrics.map((m) => [m.metric.key, m]));
    expect(byKey.totalInvested.winnerIds).toEqual([]);
    const best = entries.reduce((a, b) => (b.result.summary.xirrPct > a.result.summary.xirrPct ? b : a));
    expect(byKey.xirrPct.winnerIds).toEqual([best.instanceId]);
    expect(byKey.risk.winnerIds.sort()).toEqual(["w1", "w3"]);
  });

  it("merges cashflows by month across instances and overlays timelines", () => {
    const cmp = compareResults(entries);
    expect(cmp.cashflowRows[0].month).toBe(0);
    expect(Object.keys(cmp.cashflowRows[0].amounts).sort()).toEqual(["w1", "w2", "w3"]);
    expect(cmp.timelines).toHaveLength(3);
  });

  it("adds after-tax rows only when tax impact is on, and every calculator can supply them", () => {
    const off = compareResults(entries);
    expect(off.metrics.map((m) => m.metric.key)).not.toContain("afterTaxGain");
    const on = compareResults(entries, { taxImpact: true });
    const gain = on.metrics.find((m) => m.metric.key === "afterTaxGain")!;
    expect(gain.values).toHaveLength(entries.length);
    entries.forEach((e, i) => expect(gain.values[i].value).toBe(e.result.afterTax.summary.totalGain));
    expect(on.metrics.find((m) => m.metric.key === "afterTaxXirrPct")).toBeDefined();
  });

  it("refuses misaligned results", () => {
    const skewed = [entries[0], { ...entries[1], result: { ...entries[1].result, horizonMonths: 60 } }];
    expect(() => compareResults(skewed)).toThrow(/not aligned/);
  });

  it("handles a single result and ties without a winner", () => {
    const one = compareResults([entries[0]]);
    expect(one.metrics.every((m) => m.winnerIds.length === 0)).toBe(true);
    const twins = compareResults([entries[0], { ...entries[2], instanceId: "x", name: "twin" }]);
    expect(twins.metrics.find((m) => m.metric.key === "xirrPct")!.winnerIds).toEqual([]);
  });

  it("marks a rate of return as not applicable when no money ever comes back, and never crowns it", () => {
    const outOnly = (id: string) => ({
      instanceId: id,
      name: id,
      result: { ...entries[0].result, cashflows: entries[0].result.cashflows.filter((c) => c.amount < 0) },
    });
    const cmp = compareResults([entries[0], outOnly("w9")]);
    const xirr = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirr.values.find((v) => v.instanceId === "w9")!.notApplicable).toBe(true);
    expect(xirr.values.find((v) => v.instanceId === entries[0].instanceId)!.notApplicable).toBeUndefined();
    expect(xirr.winnerIds).toEqual([]);
  });

  it("shows -100% for a total loss (an exit of exactly 0), and still n/a with no outflow or no money back at all", () => {
    const base = entries[0].result;
    const withExit = (cashflows: typeof base.cashflows) => ({ instanceId: "t", name: "t", result: { ...base, cashflows } });
    const cell = (e: ReturnType<typeof withExit>) => compareResults([entries[0], e]).metrics.find((m) => m.metric.key === "xirrPct")!.values.find((v) => v.instanceId === "t")!;
    const out = { month: 0, date: base.startDate, amount: -1000, label: "In" };
    const zeroExit = { month: 12, date: base.startDate, amount: 0, label: "Out", kind: "exit" as const };
    expect(cell(withExit([out, zeroExit])).notApplicable).toBeUndefined();
    expect(cell(withExit([out])).notApplicable).toBe(true);
    expect(cell(withExit([zeroExit])).notApplicable).toBe(true);
    expect(cell(withExit([{ ...out, amount: 1000 }, { ...zeroExit, kind: undefined }])).notApplicable).toBe(true);
  });

  it("two loan cards with the same payments show the same Total invested, and no rate of return that does not exist", () => {
    const state = ["home-loan", "home-loan"].reduce(addInstance, createWorkspace(new Date("2026-04-01")));
    const withDestination = (destination: string, i: number) => ({ ...state.instances[i], inputs: { ...state.instances[i].inputs, yearlyPrepayment: 10_000, extraFrequency: "monthly", extraGoesTo: destination } });
    const runs = runWorkspace({ ...state, assumptions: { ...state.assumptions, horizonYears: 10 }, instances: [withDestination("prepayThenInvest", 0), withDestination("invest", 1)] });
    const rows = compareResults(runs.map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })));
    const row = (key: string) => rows.metrics.find((m) => m.metric.key === key)!;
    const [a, b] = row("totalInvested").values.map((v) => v.value as number);
    expect(a).toBeCloseTo(b, 4);
    expect(row("xirrPct").values.every((v) => v.notApplicable)).toBe(true);
    expect(row("xirrPct").winnerIds).toEqual([]);
  });
});
