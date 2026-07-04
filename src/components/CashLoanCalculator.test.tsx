import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { CashLoanCalculator } from "./CashLoanCalculator";
import { computeCashVsLoan, DEFAULT_INPUTS } from "../lib/cash-vs-loan";
import { inr } from "../lib/format";

afterEach(cleanup);

const noop = () => {};

/** Guards the display axis: the rendered verdict must faithfully reflect the
 *  engine's winner + delta on the DEFAULT path — no inverted badge, no mislabeled
 *  rupee value (the substance check, not just "it renders"). */
describe("CashLoanCalculator — display faithfulness (default path)", () => {
  it("renders the verdict badge and delta that MATCH the engine result", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const r = computeCashVsLoan(DEFAULT_INPUTS);

    // Default inputs are the domain-sane case: loan wins by ~₹97k (DESIGN §8).
    expect(r.winner).toBe("loan");

    const badge = screen.getByTestId("verdict-badge");
    expect(badge).toHaveTextContent(r.winner === "loan" ? "Take the loan" : "Pay cash");

    const delta = screen.getByTestId("verdict-delta");
    expect(delta).toHaveTextContent(inr(Math.abs(r.deltaAfterTax)));

    // The winning path's corpus is shown and is the larger of the two.
    expect(screen.getByTestId("corpus-loan")).toHaveTextContent(inr(r.corpusLoanNet));
    expect(r.corpusLoanNet).toBeGreaterThan(r.corpusCashNet);
  });
});
