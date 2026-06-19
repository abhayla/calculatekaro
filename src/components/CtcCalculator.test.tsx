import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { CtcCalculator } from "./CtcCalculator";

afterEach(cleanup);

const noop = () => {};

describe("CtcCalculator — Salary & Tax Optimizer", () => {
  it("renders the optimizer title and a winning-regime badge", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByText("Salary & Tax Optimizer (India)")).toBeInTheDocument();
    expect(screen.getByTestId("regime-badge").textContent).toMatch(/regime wins for you/i);
  });

  it("shows a non-empty tax-saved figure in rupees", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const saved = screen.getByTestId("kpi-saved").textContent ?? "";
    expect(saved).toMatch(/₹/);
    expect(saved.replace(/[^0-9]/g, "").length).toBeGreaterThan(0);
  });

  it("opens in Optimize mode and toggles to Explore (and back)", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByTestId("pane-opt")).toBeInTheDocument();
    expect(screen.queryByTestId("pane-exp")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Explore/i }));
    expect(screen.getByTestId("pane-exp")).toBeInTheDocument();
    expect(screen.queryByTestId("pane-opt")).toBeNull();
    // Explore opens at the optimum.
    expect(screen.getByTestId("explore-saved").textContent ?? "").toMatch(/₹/);

    fireEvent.click(screen.getByRole("button", { name: /Optimize/i }));
    expect(screen.getByTestId("pane-opt")).toBeInTheDocument();
  });

  it("dialing an Explore lever down drops below optimal", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);
    fireEvent.click(screen.getByRole("button", { name: /Explore/i }));
    const before = (container.querySelector(".below") as HTMLElement).textContent ?? "";
    expect(before).toMatch(/optimum/i);

    const npsSlider = screen.getByLabelText(/Employer NPS/i) as HTMLInputElement;
    fireEvent.change(npsSlider, { target: { value: "0" } });
    const after = (container.querySelector(".below") as HTMLElement).textContent ?? "";
    expect(after).toMatch(/below optimal/i);
  });

  it("renders the regime comparison table and the ₹12.75L rebate-cliff callout", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);
    const table = container.querySelector("table.bd") as HTMLElement;
    expect(table).not.toBeNull();
    expect(table.textContent).toMatch(/Old regime/);
    expect(table.textContent).toMatch(/New regime/);
    expect(table.textContent).toMatch(/Income tax \+ 4% cess/);
    expect(screen.getByTestId("cliff-callout").textContent).toMatch(/12\.75L rebate cliff/i);
  });

  it("renders an HR memo recommending a regime", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByTestId("memo-body").textContent ?? "").toMatch(/Recommended tax regime/i);
  });

  it("recomputes the winning regime when the rent situation changes", () => {
    render(<CtcCalculator onNavigate={noop} />);
    // At a ₹15L CTC with rent the old-regime HRA lever wins; removing rent drops
    // HRA and flips the winner to New, proving the view recomputes from the engine.
    const ctcInput = screen.getByLabelText("Annual gross CTC") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "1500000" } });
    expect(screen.getByTestId("regime-badge").textContent).toMatch(/Old regime wins/i);

    fireEvent.click(screen.getByRole("button", { name: /No \/ own home/i }));
    expect(screen.getByTestId("regime-badge").textContent).toMatch(/New regime wins/i);
  });
});
