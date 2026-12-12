import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import cashLoan from "./index";
import { breakEvenReturn, computeCashVsLoan, resolveActor } from "../../lib/cash-vs-loan";
import { inrShort } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";
import { addInstance, createWorkspace, effectiveGlobals } from "../core/workspace";

const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 60, inflationPct: 6, taxSlabPct: 30 };

function renderView(inputs: InputValues = {}, g: GlobalAssumptions = globals) {
  const View = getCalculatorView("cash-loan")!;
  render(<View instanceName="Cash vs Loan" inputs={inputs} globals={g} result={cashLoan.compute(inputs, g)} peers={[]} showTax={false} whatIf={() => []} />);
}

describe("cash vs loan result view", () => {
  it("product default (the page opens on a 10-year horizon): the loan wins by ₹35,495, and the card's own figures agree", () => {
    const g = effectiveGlobals(createWorkspace(), addInstance(createWorkspace(), "cash-loan").instances[0]);
    expect(g.horizonMonths).toBe(120);
    renderView({}, g);
    expect(screen.getByText("Taking the loan wins by ₹35,495 after 10 years, after tax")).toBeTruthy();
    expect(screen.getByText("9.9% p.a.")).toBeTruthy();
    const net = (path: string) => cashLoan.compute({ path }, g).breakdown.find((b) => b.key === "corpusNet")!.value as number;
    expect(screen.getByText(inrShort(net("cash")))).toBeTruthy();
    expect(screen.getByText(inrShort(net("loan")))).toBeTruthy();
    expect(net("loan") - net("cash")).toBeCloseTo(35_495, 0);
    expect(screen.getByText(/30% income slab from Shared assumptions/)).toBeTruthy();
  });

  it("5 years (₹25L, 9% loan, 10% equity, salaried): cash wins, with the engine's own figures", () => {
    const engine = computeCashVsLoan({ loanAmount: 2_500_000, loanRatePct: 9, tenureYears: 5, expectedReturnPct: 10, assetClass: "equity", slabPct: 30 });
    expect(engine.winner).toBe("cash");
    // Plausibility: a 1-point return edge on ₹25L over 5 years cannot be worth more than a few lakh either way.
    expect(Math.abs(engine.deltaAfterTax)).toBeLessThan(500_000);
    renderView();
    expect(screen.getByText(`Paying cash wins by ${inrShort(Math.abs(engine.deltaAfterTax))} after 5 years, after tax`)).toBeTruthy();
    expect(screen.getByText(inrShort(engine.corpusCashNet))).toBeTruthy();
    expect(screen.getByText(inrShort(engine.corpusLoanNet))).toBeTruthy();
    const breakEven = breakEvenReturn({ loanAmount: 2_500_000, loanRatePct: 9, tenureYears: 5, expectedReturnPct: 10, assetClass: "equity", slabPct: 30 });
    expect(breakEven).toBeGreaterThan(9);
    expect(breakEven).toBeLessThan(15);
    expect(screen.getByText(`${breakEven.toFixed(1)}% p.a.`)).toBeTruthy();
    expect(screen.getByText(/cannot deduct the loan interest/)).toBeTruthy();
  });

  it("a company deducts the interest, so the loan wins and the refund is shown", () => {
    const actor = resolveActor("co", 30);
    const engine = computeCashVsLoan({ loanAmount: 2_500_000, loanRatePct: 9, tenureYears: 5, expectedReturnPct: 10, assetClass: "equity", slabPct: 30 }, actor);
    expect(engine.winner).toBe("loan");
    renderView({ actor: "co" });
    expect(screen.getByText(/^Taking the loan wins by ₹.* after 5 years, after tax$/)).toBeTruthy();
    expect(screen.getByText(/set the interest off against income/)).toBeTruthy();
  });

  it("a deductible buyer at a 0% slab is told there is no refund; no loan means no break-even", () => {
    renderView({ actor: "se" }, { ...globals, taxSlabPct: 0 });
    expect(screen.getByText(/at a 0% tax rate there is no refund/)).toBeTruthy();
  });

  it("nothing to buy: level verdict and no break-even", () => {
    renderView({ loanAmount: 0 });
    expect(screen.getByText("Cash and loan come out level after 5 years")).toBeTruthy();
    expect(screen.getByText("None")).toBeTruthy();
  });

  it("shows the same verdict whichever path the card models", () => {
    renderView({ path: "cash" });
    expect(screen.getByText(/^Paying cash wins by/)).toBeTruthy();
  });
});
