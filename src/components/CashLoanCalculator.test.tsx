import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { CashLoanCalculator } from "./CashLoanCalculator";
import { computeCashVsLoan, resolveActor, CASH_LOAN_ACTORS, DEFAULT_INPUTS } from "../lib/cash-vs-loan";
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

describe("CashLoanCalculator — per-buyer ranked comparison (v2 actor dimension)", () => {
  it("renders a verdict row for each default-selected buyer (salaried, self-employed, company)", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    for (const id of ["sal", "se", "co"]) {
      expect(screen.getByTestId(`verdict-${id}`)).toBeInTheDocument();
    }
    // A non-selected buyer has no row until the user checks it.
    expect(screen.queryByTestId("verdict-llp")).not.toBeInTheDocument();
  });

  it("company (deductible) out-ranks salaried and shows a larger loan delta", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const co = computeCashVsLoan(DEFAULT_INPUTS, resolveActor(CASH_LOAN_ACTORS.find((a) => a.id === "co")!, DEFAULT_INPUTS.slabPct));
    const sal = computeCashVsLoan(DEFAULT_INPUTS, resolveActor(CASH_LOAN_ACTORS.find((a) => a.id === "sal")!, DEFAULT_INPUTS.slabPct));
    expect(co.deltaAfterTax).toBeGreaterThan(sal.deltaAfterTax);
    // The company row shows its (larger) delta as a substance check, not just presence.
    expect(screen.getByTestId("verdict-co")).toHaveTextContent(inr(Math.abs(co.deltaAfterTax)));
  });

  it("CTC is checked-in by no default, but shows the not-applicable row when selected", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    // default set is sal/se/co, so ctc is absent
    expect(screen.queryByTestId("verdict-ctc")).not.toBeInTheDocument();
    // check the CTC box; its row must render the muted not-applicable message
    fireEvent.click(screen.getByLabelText("Salaried — employer / CTC"));
    const row = screen.getByTestId("verdict-ctc");
    expect(row).toHaveTextContent(/no cash-vs-loan choice/i);
  });
});
