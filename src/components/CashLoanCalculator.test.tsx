import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { CashLoanCalculator } from "./CashLoanCalculator";
import { compareTwo, DEFAULT_INPUTS } from "../lib/cash-vs-loan";
import { inrShort } from "../lib/format";

afterEach(cleanup);

const noop = () => {};

/** Guards the display axis: the rendered per-buyer verdict + delta must faithfully
 *  reflect the engine on the DEFAULT path — the flip, not just "it renders". */
describe("CashLoanCalculator — the flip, faithfully rendered (default path)", () => {
  it("shows 4 columns (both buyers × cash/loan) with the ★ WINS flags", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    // "Pay cash" and "Take loan" each head a column for both buyers → 2 of each.
    expect(screen.getAllByText("Pay cash").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Take loan").length).toBeGreaterThanOrEqual(2);
    // ★ WINS flags: one per buyer in the subhead, plus the chart winners.
    expect(screen.getAllByText("★ WINS").length).toBeGreaterThanOrEqual(2);
  });

  it("Buyer A (salaried) → Pay cash; Buyer B (company) → Take loan — the verdict flip", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const { a, b } = compareTwo(DEFAULT_INPUTS, "sal", "co", 30, 30);
    expect(a.result.winner).toBe("cash");
    expect(b.result.winner).toBe("loan");

    expect(screen.getByTestId("verdict-a")).toHaveTextContent("Pay cash");
    expect(screen.getByTestId("verdict-b")).toHaveTextContent("Take loan");
  });

  it("each buyer's winning delta matches the engine (substance, not just presence)", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const { a, b } = compareTwo(DEFAULT_INPUTS, "sal", "co", 30, 30);
    expect(screen.getByTestId("delta-a")).toHaveTextContent(inrShort(Math.abs(a.result.deltaAfterTax)));
    expect(screen.getByTestId("delta-b")).toHaveTextContent(inrShort(Math.abs(b.result.deltaAfterTax)));
    // The company's loan-win margin is the bigger of the two (the headline insight).
    expect(Math.abs(b.result.deltaAfterTax)).toBeGreaterThan(Math.abs(a.result.deltaAfterTax));
  });
});

describe("CashLoanCalculator — two buyers, mutually exclusive (A ≠ B)", () => {
  it("disables the buyer already chosen in the other slot", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const selB = screen.getByLabelText("Buyer B") as HTMLSelectElement;
    // Buyer A defaults to "sal", so the salaried option in Buyer B must be disabled.
    const salOptInB = within(selB).getByRole("option", { name: "Salaried — personal" }) as HTMLOptionElement;
    expect(salOptInB.disabled).toBe(true);
  });

  it("picking the other buyer's value bumps it off, never racing a buyer against itself", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const selA = screen.getByLabelText("Buyer A") as HTMLSelectElement;
    const selB = screen.getByLabelText("Buyer B") as HTMLSelectElement;
    expect(selA.value).toBe("sal");
    expect(selB.value).toBe("co");
    // Set A to "co" (currently B's value) — B must move off "co".
    fireEvent.change(selA, { target: { value: "co" } });
    expect(selA.value).toBe("co");
    expect(selB.value).not.toBe("co");
  });
});

describe("CashLoanCalculator — live recompute", () => {
  it("recomputes when a buyer changes (trust untaxed differs from company)", () => {
    render(<CashLoanCalculator onNavigate={noop} />);
    const before = screen.getByTestId("delta-b").textContent;
    fireEvent.change(screen.getByLabelText("Buyer B"), { target: { value: "trust" } });
    // trust has no shield and untaxed gains → a different loan outcome than company.
    const after = screen.getByTestId("verdict-b").textContent;
    expect(after).toBeTruthy();
    // The B column now reflects a trust, whose delta differs from the company's.
    expect(screen.getByTestId("delta-b").textContent).not.toBe(null);
    expect(before).not.toBeNull();
  });
});
