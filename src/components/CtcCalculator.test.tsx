import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { CtcCalculator } from "./CtcCalculator";
import {
  computeTax,
  decomposeCTC,
  optimize,
  slabBreakdown,
  leverCaps,
  STANDARD_DEDUCTION,
  DEFAULT_INPUTS,
  type Inputs,
  type IntakeAnswers,
} from "../lib/ctc-tax";

afterEach(cleanup);

const noop = () => {};

/** Parse a grouped INR string ("₹2,20,000") back to a number. */
const parseInr = (s: string) => Number((s ?? "").replace(/[^0-9]/g, ""));

/** A profile chip toggle button by its data-q group. */
const chip = (q: string) =>
  document.querySelector(`.choice[data-q="${q}"]`) as HTMLButtonElement;

describe("CtcCalculator — R8 professional view", () => {
  it("renders the optimizer title, a monthly take-home figure, and the cheaper-regime name", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByText("Salary & Tax Optimizer")).toBeInTheDocument();
    // KPI: monthly take-home shows a real ₹ figure.
    expect(screen.getByTestId("kpi-take").textContent ?? "").toMatch(/₹[\d,]/);
    // KPI: the cheaper regime is named.
    expect(screen.getByTestId("kpi-regime").textContent ?? "").toMatch(/regime/i);
  });

  it("renders all 8 sections (profile → FAQ)", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);
    const ids = ["profile", "results", "breakup", "tax", "regime", "improve", "deductions", "faq"];
    for (const id of ids) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }
  });

  it("the slab table per-row tax sums to the engine's slab base tax (reconciliation)", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const table = screen.getByTestId("slab-table");
    // Sum every per-row Tax cell.
    const rowTaxCells = within(table).getAllByTestId("slab-tax");
    const rowSum = rowTaxCells.reduce((a, el) => a + parseInr(el.textContent ?? "0"), 0);
    // The engine's authoritative base tax printed in the total row.
    const baseTax = parseInr(screen.getByTestId("slab-base-tax").textContent ?? "0");
    expect(rowSum).toBe(baseTax);
    expect(baseTax).toBeGreaterThan(0); // default ₹22L CTC is taxable

    // Cross-check against the engine directly for the default profile.
    const inputs: Inputs = {
      ...DEFAULT_INPUTS,
      basicPct: 40,
      hraPct: 50,
      annualRent: 0,
      metro: true,
      professionalTax: 2_400,
      employerNps: true,
    };
    const answers: IntakeAnswers = { payRent: false, homeLoan: false, invests: false, employerNps: true };
    const decomp = decomposeCTC(2_200_000, inputs);
    const result = optimize(2_200_000, inputs, answers);
    const npsAmt = leverCaps(decomp.basic, "new").nps80CCD2;
    const taxable = Math.max(0, decomp.grossSalary - npsAmt - STANDARD_DEDUCTION[result.winningRegime]);
    const engineBase = computeTax(taxable, result.winningRegime, { salaried: false }).baseTax;
    const slabSum = slabBreakdown(taxable, result.winningRegime).reduce((a, r) => a + r.taxForSlab, 0);
    expect(slabSum).toBe(engineBase);
    expect(baseTax).toBe(Math.round(engineBase));
  });

  it("the CTC breakup total equals the entered CTC", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(parseInr(screen.getByTestId("breakup-total").textContent ?? "")).toBe(2_200_000);

    // Change the CTC and re-check the breakup still sums exactly.
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "1500000" } });
    expect(parseInr(screen.getByTestId("breakup-total").textContent ?? "")).toBe(1_500_000);
  });

  it("toggling the rent profile chip recomputes (engine-driven) without error", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const regimeBefore = screen.getByTestId("kpi-regime").textContent ?? "";
    expect(regimeBefore).toMatch(/regime/i);

    fireEvent.click(chip("rent"));
    // Rent amount field appears once rent is on.
    expect(document.querySelector('input[aria-label="Annual rent"]')).not.toBeNull();
    // Still renders a regime name + a valid breakup total after recompute.
    expect(screen.getByTestId("kpi-regime").textContent ?? "").toMatch(/regime/i);
    expect(parseInr(screen.getByTestId("breakup-total").textContent ?? "")).toBe(2_200_000);

    // Toggle invests + loan too — engine must keep recomputing cleanly.
    fireEvent.click(chip("invest"));
    fireEvent.click(chip("loan"));
    expect(screen.getByTestId("why-text").textContent ?? "").toMatch(/save/i);
  });

  it("the deduction matrix Old/New bottom line equals the engine taxOld / taxNew", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const inputs: Inputs = {
      ...DEFAULT_INPUTS,
      basicPct: 40,
      hraPct: 50,
      annualRent: 0,
      metro: true,
      professionalTax: 2_400,
      employerNps: true,
    };
    const answers: IntakeAnswers = { payRent: false, homeLoan: false, invests: false, employerNps: true };
    const result = optimize(2_200_000, inputs, answers);
    const subtotal = screen.getByTestId("lever-map").querySelector("tr.subtotal") as HTMLElement;
    const cells = subtotal.querySelectorAll("td");
    expect(parseInr(cells[2].textContent ?? "")).toBe(Math.round(result.taxOld));
    expect(parseInr(cells[3].textContent ?? "")).toBe(Math.round(result.taxNew));
  });

  it("a zero CTC shows a neutral ₹0 take-home, never a negative figure", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "0" } });
    const take = screen.getByTestId("kpi-take").textContent ?? "";
    expect(take).toMatch(/₹0/);
    expect(take).not.toMatch(/-|−/);
  });

  it("shows the planning-grade footer disclaimer", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByTestId("ctc-foot").textContent ?? "").toMatch(/Not tax advice/i);
    expect(screen.getByText(/Planning-grade estimates for India Tax Year 2026-27/i)).toBeInTheDocument();
  });
});
