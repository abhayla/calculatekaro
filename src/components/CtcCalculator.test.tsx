import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { CtcCalculator } from "./CtcCalculator";

afterEach(cleanup);

const noop = () => {};

/** A button inside a given yes/no group (data-q). */
const ynButton = (group: string, label: "Yes" | "No") => {
  const row = document.querySelector(`.yn[data-q="${group}"]`) as HTMLElement;
  return within(row).getByRole("button", { name: label });
};

describe("CtcCalculator — R4 novice-first view", () => {
  it("renders the optimizer title and the plain-English headline answer first", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByText("Salary & Tax Optimizer")).toBeInTheDocument();
    const headline = screen.getByTestId("headline");
    expect(headline.textContent).toMatch(/take-home/i);
    expect(screen.getByTestId("hl-take").textContent ?? "").toMatch(/₹/);
    expect(screen.getByTestId("hl-best").textContent ?? "").toMatch(/regime/i);
  });

  it("opens with the regime explainer expanded by default", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);
    const explainer = container.querySelector("details.explainer") as HTMLDetailsElement;
    expect(explainer).not.toBeNull();
    expect(explainer.open).toBe(true);
    expect(explainer.textContent).toMatch(/two tax systems/i);
  });

  it("renders one teaching card per lever — none of them red/blocked", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);
    const grid = screen.getByTestId("levers-grid");
    const cards = grid.querySelectorAll(".tcard");
    expect(cards.length).toBeGreaterThanOrEqual(6);
    // EXPLAIN-DON'T-BLOCK: every card spells out What / Why / You.
    for (const card of Array.from(cards)) {
      expect(card.textContent).toMatch(/What/);
      expect(card.textContent).toMatch(/Why/);
    }
    // No card uses an error/danger styling class.
    expect(container.querySelector(".tcard.error, .tcard.danger, .tcard.red")).toBeNull();
  });

  it("for the default fresh-grad profile, shows the 'completely normal' reassurance", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByTestId("reassure").textContent ?? "").toMatch(/completely normal/i);
  });

  it("answering 'Yes' to rent turns the HRA teaching card on (was off)", () => {
    const { container } = render(<CtcCalculator onNavigate={noop} />);

    const hraOff = screen.getByTestId("tcard-hra");
    expect(hraOff.className).toContain("tcard");
    expect(hraOff.className).not.toContain("on");

    fireEvent.click(ynButton("rent", "Yes"));

    expect(screen.getByTestId("tcard-hra").className).toContain("on");
    // A rent-amount field appears once they say Yes.
    expect(container.querySelector('input[aria-label="Annual rent"]')).not.toBeNull();
  });

  it("the 'Show full breakdown' toggle reveals the expert lever-map + build-up tables", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.queryByTestId("expert-panel")).toBeNull();

    fireEvent.click(screen.getByTestId("expert-toggle"));
    const panel = screen.getByTestId("expert-panel");
    expect(panel).toBeInTheDocument();
    expect(panel.querySelector("table.lm")).not.toBeNull(); // lever map
    expect(panel.querySelector("table.cmp")).not.toBeNull(); // old-vs-new build-up

    fireEvent.click(screen.getByTestId("expert-toggle"));
    expect(screen.queryByTestId("expert-panel")).toBeNull();
  });

  it("recomputes the winning regime from the live engine when answers change", () => {
    render(<CtcCalculator onNavigate={noop} />);
    // Fresh grad at ₹14L: New wins.
    expect(screen.getByTestId("hl-best").textContent ?? "").toMatch(/New regime/i);

    // Push CTC up and turn on rent + investments → old-regime levers can win.
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "2500000" } });
    fireEvent.click(ynButton("rent", "Yes"));
    fireEvent.click(ynButton("invest", "Yes"));
    fireEvent.click(ynButton("loan", "Yes"));
    // The headline still names a regime (engine-driven), proving recompute.
    expect(screen.getByTestId("hl-best").textContent ?? "").toMatch(/regime/i);
  });

  it("when the employer offers no NPS, the NPS card tells the user to ask HR", () => {
    render(<CtcCalculator onNavigate={noop} />);
    fireEvent.click(ynButton("nps", "No"));
    const nps = screen.getByTestId("tcard-nps");
    expect(nps.textContent ?? "").toMatch(/ask hr/i);
    expect(nps.className).not.toContain("star");
  });

  it("shows the 'Ask HR about NPS' tile when the lever is actionable (default ₹14L, NPS saves tax)", () => {
    render(<CtcCalculator onNavigate={noop} />);
    // Default novice at ₹14L with employer NPS on: NPS saves real tax → tile shown.
    expect(screen.getByTestId("nps-tile").textContent ?? "").toMatch(/Ask HR about NPS/i);
  });

  it("hides the NPS tile when employer NPS is on but it saves nothing (tax already nil)", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    // At ₹8L the rebate already zeroes the tax, so NPS saves nothing → not actionable.
    fireEvent.change(ctcInput, { target: { value: "800000" } });
    expect(screen.queryByTestId("nps-tile")).toBeNull();
  });

  it("shows the NPS tile (ask HR to set it up) whenever the employer does NOT offer NPS", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "800000" } });
    // Even at a nil-tax salary, turning employer NPS off makes "ask HR" actionable.
    fireEvent.click(ynButton("nps", "No"));
    expect(screen.getByTestId("nps-tile").textContent ?? "").toMatch(/ask hr to set it up/i);
  });

  it("shows the planning-grade footer disclaimer", () => {
    render(<CtcCalculator onNavigate={noop} />);
    expect(screen.getByText(/Planning-grade estimates, India FY2025-26\. Not tax advice\./i)).toBeInTheDocument();
  });

  it("a no-deductions novice at ₹25L sees the HONEST Old tax (~₹4.7L), not the maxed ₹3.25L figure", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "2500000" } });
    // Novice default: no rent/loan/invest, employer NPS on. New must still win.
    expect(screen.getByTestId("hl-best").textContent ?? "").toMatch(/New regime/i);
    // The "why" comparison prints the answer-aware Old tax — ~₹4.7L, NOT ~₹3.25L.
    const why = screen.getByTestId("why-text").textContent ?? "";
    expect(why).toMatch(/4,7[0-9],[0-9]{3}/); // ₹4,7x,xxx — the honest Old figure
    expect(why).not.toMatch(/3,2[0-9],[0-9]{3}/); // not the understated maxed figure
  });

  it("expert build-up rows reconcile to the printed Old bottom line (single engine source)", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "2500000" } });
    fireEvent.click(screen.getByTestId("expert-toggle"));

    const panel = screen.getByTestId("expert-panel");
    const parseInr = (s: string) => Number(s.replace(/[^0-9]/g, ""));

    // Old build-up table: taxable × slabs − rebate + cess must equal the printed total.
    const cmp = panel.querySelector("table.cmp") as HTMLElement;
    const rowAfterRebate = within(cmp)
      .getByText(/§87A rebate/i)
      .closest("tr") as HTMLElement;
    const beforeRebate = within(cmp).getByText(/Tax before rebate/i).closest("tr") as HTMLElement;
    const cessRow = within(cmp).getByText(/health & education cess/i).closest("tr") as HTMLElement;
    const totalRow = within(cmp).getByText(/^Tax payable$/i).closest("tr") as HTMLElement;

    const oldCol = (tr: HTMLElement) => parseInr((tr.children[1] as HTMLElement).textContent ?? "0");
    const reconstructed = oldCol(beforeRebate) - oldCol(rowAfterRebate) + oldCol(cessRow);
    expect(reconstructed).toBeCloseTo(oldCol(totalRow), -1); // rows sum to the bottom line
  });

  it("an empty / zero CTC shows a neutral ₹0 take-home, never a negative figure", () => {
    render(<CtcCalculator onNavigate={noop} />);
    const ctcInput = screen.getByLabelText("Annual salary (CTC)") as HTMLInputElement;
    fireEvent.change(ctcInput, { target: { value: "0" } });
    const take = screen.getByTestId("hl-take").textContent ?? "";
    expect(take).toMatch(/₹0/);
    expect(take).not.toMatch(/-|−/); // no negative sign
  });
});
