import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import underConstruction from "./index";
import type { GlobalAssumptions, InputValues } from "../core/types";

const globals: GlobalAssumptions = { startDate: "2027-01-01", horizonMonths: 300, inflationPct: 6, taxSlabPct: 30 };

function renderView(inputs: InputValues = {}) {
  const View = getCalculatorView("under-construction")!;
  render(<View instanceName="Under-construction Home" inputs={inputs} globals={globals} result={underConstruction.compute(inputs, globals)} peers={[]} showTax={false} whatIf={() => []} />);
}

describe("under-construction result view", () => {
  it("states the two real costs in one line", () => {
    renderView();
    expect(screen.getByText(/Real cost ₹1\.18Cr by possession \(Jan 2032\) and ₹2\.04Cr when the loan ends\./)).toBeTruthy();
  });

  it("shows the four figures: costs, loan owed at possession and EMI", () => {
    renderView();
    expect(screen.getByText("Loan owed at possession").nextSibling?.textContent).toBe("₹80.00L");
    expect(screen.getByText("EMI after possession").nextSibling?.textContent).toBe("₹69,426");
  });

  it("opens a year into months and separates your own payment to the builder from the bank's", () => {
    renderView();
    const table = screen.getByRole("table", { name: "Payment schedule" });
    expect(within(table).getByRole("columnheader", { name: "To builder (you)" })).toBeTruthy();
    fireEvent.click(within(table).getByRole("button", { name: "Months of 2027" }));
    const jan = within(table).getByText("Jan 2027").closest("tr")!;
    expect(within(jan).getAllByRole("cell").map((c) => c.textContent)).toEqual(["₹4,00,000", "₹20,00,000", "₹2,833", "₹0", "₹2,833"]);
  });

  it("adds stamp duty to the real cost and says so", () => {
    renderView({ stampDuty: 600_000 });
    expect(screen.getByText(/stamp duty and registration ₹6\.00L/)).toBeTruthy();
    expect(screen.getByText(/Real cost ₹1\.24Cr by possession/)).toBeTruthy();
  });

  it("with a custom plan shows each stage's split between you and the bank, taken from the engine", () => {
    const rows = [
      { stage: "On booking", date: "2027-01-10", pct: 10 },
      { stage: "Agreement", date: "2027-02-15", pct: 15 },
      { stage: "Plinth", date: "2027-07-01", pct: 20 },
      { stage: "Possession", date: "2032-01-01", pct: 55 },
    ];
    renderView({ customPlan: true, paymentPlan: rows });
    const plan = screen.getByRole("table", { name: "Builder payment plan" });
    const cells = (name: string) => within(within(plan).getByText(name).closest("tr")!).getAllByRole("cell").map((c) => c.textContent);
    expect(cells("On booking")).toEqual(["Jan 2027", "₹10,00,000", "₹10,00,000", "₹0"]);
    expect(cells("Agreement")).toEqual(["Feb 2027", "₹15,00,000", "₹10,00,000", "₹5,00,000"]);
    expect(cells("Plinth")).toEqual(["Jul 2027", "₹20,00,000", "₹0", "₹20,00,000"]);
    expect(cells("Possession")).toEqual(["Jan 2032", "₹55,00,000", "₹0", "₹55,00,000"]);
  });

  it("without a custom plan there is no plan table", () => {
    renderView();
    expect(screen.queryByRole("table", { name: "Builder payment plan" })).toBeNull();
  });

  it("says what to fix instead of a result when the plan is incomplete", () => {
    const View = getCalculatorView("under-construction")!;
    const inputs = { customPlan: true, paymentPlan: [{ stage: "A", date: "", pct: 100 }] };
    render(<View instanceName="x" inputs={inputs} globals={globals} result={underConstruction.compute({}, globals)} peers={[]} showTax={false} whatIf={() => []} />);
    expect(screen.getByText(/Fix the highlighted fields/)).toBeTruthy();
  });

  it("with no loan shows only the real cost", () => {
    renderView({ hasLoan: false });
    expect(screen.getByText(/With no loan you pay ₹1\.00Cr in all/)).toBeTruthy();
    expect(screen.queryByText("EMI after possession")).toBeNull();
  });

  it("lists the expected sale price in the breakdown only when a sale is counted", () => {
    const sold = underConstruction.compute({ sellAtEnd: true, growthPct: 6 }, { ...globals, horizonMonths: 120 });
    expect(sold.breakdown.find((b) => b.key === "salePrice")?.value).toBeCloseTo(17_908_477, -1);
    expect(underConstruction.compute({}, globals).breakdown.find((b) => b.key === "salePrice")).toBeUndefined();
  });
});
