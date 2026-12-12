import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import salary from "./index";
import type { GlobalAssumptions, InputValues } from "../core/types";

const globals: GlobalAssumptions = { startDate: "2026-04-01", horizonMonths: 12, inflationPct: 6, taxSlabPct: 30 };

function renderView(inputs: InputValues = {}) {
  const View = getCalculatorView("salary")!;
  return render(<View instanceName="Salary Take-home" inputs={inputs} globals={globals} result={salary.compute(inputs, globals)} peers={[]} showTax={false} whatIf={() => []} />);
}

describe("salary result view", () => {
  it("product default: ₹1.18L a month in hand, and the path from CTC adds up to it", () => {
    renderView();
    expect(screen.getByTestId("salary-headline").textContent).toBe("In hand: ₹1.18L a month");
    const path = within(screen.getByTestId("salary-path"));
    expect(path.getByText("₹18,00,000")).toBeTruthy();
    expect(path.getByText("−₹43,269")).toBeTruthy();
    expect(path.getByText("₹16,48,731")).toBeTruthy();
    expect(path.getByText("−₹1,20,702")).toBeTruthy();
    expect(path.getByText("₹14,17,629")).toBeTruthy();
    // 18,00,000 − 1,08,000 − 43,269 = 16,48,731; − 1,08,000 − 2,400 − 1,20,702 = 14,17,629.
    expect(1_800_000 - 108_000 - 43_269 - 108_000 - 2_400 - 120_702).toBe(1_417_629);
  });

  it("shows the tax slab by slab, new regime only: no old-regime or HRA inputs anywhere", () => {
    const { container } = renderView();
    const table = within(screen.getByRole("table", { name: "Income tax working" }));
    expect(table.getByText("−₹75,000")).toBeTruthy();
    expect(table.getByText("₹15,73,731")).toBeTruthy();
    expect(table.getByText("₹12 lakh to ₹16 lakh at 15%")).toBeTruthy();
    expect(table.getByText("Up to ₹4 lakh at 0%")).toBeTruthy();
    expect(table.getByText("₹56,060")).toBeTruthy();
    expect(table.getAllByText("₹1,20,702")).toHaveLength(1);
    expect(container.textContent).not.toMatch(/old regime|old vs new/i);
  });

  it("offers employer NPS and a car lease with the tax saved and the in-hand change", () => {
    renderView();
    const levers = screen.getByTestId("salary-levers").textContent ?? "";
    expect(levers).toMatch(/Employer NPS at 14% of basic: saves ₹19,656 of tax a year\. ₹1,26,000 a year moves out of cash salary, so in hand falls by ₹1,06,344 a year/);
    expect(levers).toMatch(/Employer car lease \(example: ₹30,000 a month\): saves ₹46,800 of tax a year/);
  });

  it("says so when no income tax is due", () => {
    renderView({ ctc: 1_200_000 });
    expect(screen.getByText(/No income tax: taxable income is within ₹12 lakh/)).toBeTruthy();
    expect(screen.getByTestId("salary-levers").textContent).toMatch(/no tax to save at this salary/);
  });

  it("shows the car perquisite, the ₹7.5 lakh excess and the surcharge when they apply", () => {
    renderView({ ctc: 70_000_000, employerNpsPct: 14, carLeaseMonthly: 30_000 });
    const table = within(screen.getByRole("table", { name: "Income tax working" }));
    expect(table.getByText("Taxable value of the leased car").nextElementSibling?.textContent).toBe("₹60,000");
    // Basic 3.5 Cr: employer PF 42,00,000 + NPS 49,00,000 − 7,50,000 = 83,50,000.
    expect(table.getByText("Employer PF and NPS above ₹7.5 lakh").nextElementSibling?.textContent).toBe("₹83,50,000");
    expect(table.getByText("Surcharge")).toBeTruthy();
  });

  it("inputs that do not fit together show the reason, never a negative salary", () => {
    const { container } = renderView({ ctc: 100_000, carLeaseMonthly: 1_000_000 });
    expect(screen.getByTestId("salary-headline").textContent).toBe("These inputs do not fit together");
    expect(container.textContent).not.toMatch(/[−-]₹|₹-/);
    expect(screen.queryByTestId("salary-path")).toBeNull();
  });
});
