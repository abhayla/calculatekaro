import { describe, expect, it } from "vitest";
import { compareResults } from "../calculators/core/comparison";
import { displayComparison } from "./comparison-display";
import { addInstance, createWorkspace, runWorkspace, type WorkspaceState } from "../calculators/core/workspace";

const TODAY = new Date("2026-04-01");

function entriesFor(state: WorkspaceState) {
  return runWorkspace(state).map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! }));
}

/** Two Home Loan cards with the same payments; only where the extra money goes differs. */
function loanPair(): WorkspaceState {
  const state = ["home-loan", "home-loan"].reduce(addInstance, createWorkspace(TODAY));
  const named = [["Prepay the loan", "prepayThenInvest"], ["Invest in a SIP", "invest"]];
  return {
    ...state,
    assumptions: { ...state.assumptions, horizonYears: 10 },
    instances: state.instances.map((inst, i) => ({ ...inst, name: named[i][0], inputs: { ...inst.inputs, yearlyPrepayment: 10_000, extraFrequency: "monthly", investReturnPct: 12, extraGoesTo: named[i][1] } })),
  };
}

describe("displayComparison for a loan that is still owed", () => {
  const entries = entriesFor(loanPair());
  const table = displayComparison(compareResults(entries), entries, { taxImpact: false });
  const labels = table.rows.map((r) => r.label);

  it("uses plain labels and hides rows that mean nothing for any card", () => {
    expect(labels).toEqual(expect.arrayContaining(["Paid out over the period", "Savings minus loan still owed at the end"]));
    for (const hidden of ["Net gain", "Money received", "XIRR", "Real value (today's ₹)", "Total invested", "Value at horizon"]) expect(labels).not.toContain(hidden);
  });

  it("states in one sentence who ends ahead and by how much, before tax", () => {
    expect(table.lead).toMatch(/^Invest in a SIP ends ₹3,11,271 ahead of Prepay the loan/);
    expect(table.lead).toMatch(/before tax/);
  });

  it("says the figures are before tax", () => {
    expect(table.taxNote).toMatch(/before tax/i);
  });

  it("does not claim high risk or a quick exit for a card that only prepays the loan: days to cash is n/a and nothing is starred", () => {
    const risk = table.rows.find((r) => r.metric.key === "risk");
    const liquidity = table.rows.find((r) => r.metric.key === "liquidityDays")!;
    const [prepay, invest] = entries.map((e) => e.instanceId);
    expect(risk?.values.find((v) => v.instanceId === prepay)?.value).toBe("low");
    expect(risk?.values.find((v) => v.instanceId === invest)?.value).toBe("high");
    expect(liquidity.values.find((v) => v.instanceId === prepay)?.notApplicable).toBe(true);
    expect(liquidity.values.find((v) => v.instanceId === invest)?.notApplicable).toBeUndefined();
    expect(liquidity.winnerIds).toEqual([]);
  });
});

describe("displayComparison when nothing is owed", () => {
  const state = ["fd", "sip"].reduce(addInstance, createWorkspace(TODAY));
  const entries = entriesFor(state);
  const table = displayComparison(compareResults(entries), entries, { taxImpact: false });

  it("keeps the usual rows and labels and adds no lead sentence", () => {
    const labels = table.rows.map((r) => r.label);
    expect(labels).toEqual(expect.arrayContaining(["Total invested", "Value at horizon", "Net gain", "XIRR"]));
    expect(table.lead).toBeUndefined();
  });

  it("switching tax impact on changes the tax note", () => {
    const withTax = displayComparison(compareResults(entries, { taxImpact: true }), entries, { taxImpact: true });
    expect(withTax.taxNote).toMatch(/after tax/i);
    expect(withTax.rows.map((r) => r.label)).toContain("Net gain after tax (estimate)");
  });
});

describe("displayComparison keeps a real zero answer", () => {
  const flat = {
    flows: [{ date: "2023-01-01", kind: "in", amount: 100000 }],
    worthNow: 100000,
    worthDate: "2024-01-01",
  };
  const state = (() => {
    const s = addInstance(createWorkspace(TODAY), "xirr");
    return { ...s, instances: s.instances.map((i) => ({ ...i, inputs: { ...i.inputs, ...flat } })) };
  })();
  const entries = entriesFor(state);
  const table = displayComparison(compareResults(entries), entries, { taxImpact: false });

  it("shows XIRR 0.00% and Net gain ₹0 when money in equals money back (XIRR scenario S22)", () => {
    const xirrRow = table.rows.find((r) => r.metric.key === "xirrPct");
    const gainRow = table.rows.find((r) => r.metric.key === "totalGain");
    expect(xirrRow?.values[0].notApplicable).toBeUndefined();
    expect(xirrRow?.values[0].value).toBe(0);
    expect(gainRow?.values[0].value).toBe(0);
  });
});
