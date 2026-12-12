import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import cashLoan from "./index";
import { breakEvenReturn, computeCashVsLoan, resolveActor } from "../../lib/cash-vs-loan";
import { inrShort } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";

const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 60, inflationPct: 6, taxSlabPct: 30 };

function renderView(inputs: InputValues = {}) {
  const View = getCalculatorView("cash-loan")!;
  render(<View instanceName="Cash vs Loan" inputs={inputs} globals={globals} result={cashLoan.compute(inputs, globals)} peers={[]} showTax={false} whatIf={() => []} />);
}

describe("cash vs loan result view", () => {
  it("default path (₹25L, 9% loan, 10% equity, salaried, 5 years): cash wins, with the engine's own figures", () => {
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

  it("shows the same verdict whichever path the card models", () => {
    renderView({ path: "cash" });
    expect(screen.getByText(/^Paying cash wins by/)).toBeTruthy();
  });
});
