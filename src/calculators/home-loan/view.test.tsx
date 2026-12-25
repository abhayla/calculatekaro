import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import homeLoan from "./index";
import type { GlobalAssumptions } from "../core/types";

const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };

function renderView(inputs = {}) {
  const View = getCalculatorView("home-loan")!;
  render(<View instanceName="Home Loan" inputs={inputs} globals={globals} result={homeLoan.compute(inputs, globals)} peers={[]} showTax={false} whatIf={() => []} />);
}

describe("home loan result view", () => {
  it("states the default answer in one line: EMI, time saved and interest saved", () => {
    renderView();
    expect(screen.getByText(/EMI ₹44,186 a month\. Prepaying ends the loan 6 years 1 month early and saves ₹19\.36L of interest\./)).toBeTruthy();
  });

  it("shows the whole loan year by year and opens a year into its months", () => {
    renderView();
    const table = screen.getByRole("table", { name: "Loan repayment schedule" });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 15); // header + calendar years 2026..2040
    expect(within(table).queryByText("May 2026")).toBeNull();
    fireEvent.click(within(table).getByRole("button", { name: "Months of 2026" }));
    const may = within(table).getByText("May 2026").closest("tr")!;
    expect(within(may).getByText("₹44,186")).toBeTruthy();
    expect(within(may).getByText("₹36,458")).toBeTruthy(); // first month's interest = 50L × 8.75% / 12
  });

  it("says so when there is no prepayment", () => {
    renderView({ yearlyPrepayment: 0 });
    expect(screen.getByText(/No prepayment, so nothing is saved yet/)).toBeTruthy();
  });

  it("links to the ready-made prepay-versus-invest comparison", () => {
    renderView();
    const link = screen.getByRole("link", { name: /Compare prepaying this loan with investing/ }) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toMatch(/^\/compare-investments\/#w=/);
  });

  it("when the extra money is invested, states what you hold, what you owe and the net, not a prepayment saving", () => {
    renderView({ yearlyPrepayment: 10_000, extraFrequency: "monthly", extraGoesTo: "invest", investReturnPct: 12 });
    expect(screen.getByText(/Extra money invested, loan runs its full term: after 10 years you hold ₹[\d.]+(L|Cr) and owe ₹[\d.]+(L|Cr), a net of −?₹[\d.]+(L|Cr)\./)).toBeTruthy();
    expect(screen.queryByText(/nothing is saved yet/)).toBeNull();
    expect(screen.getByRole("table", { name: "Loan repayment schedule" })).toBeTruthy();
  });
});
