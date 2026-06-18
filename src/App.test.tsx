import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { App } from "./App";

afterEach(cleanup);

describe("App — multi-actor TCO", () => {
  it("renders without crashing and shows the title (no version label)", () => {
    render(<App />);
    expect(screen.getByText("Car Buy Calculator")).toBeInTheDocument();
    expect(screen.queryByText(/Car Buy Calculator v2/i)).toBeNull();
    expect(screen.getByText(/Full TCO breakdown/i)).toBeInTheDocument();
  });

  it("starts with the 6 default scenarios and counts them in the KPI + pill", () => {
    render(<App />);
    // Default-checked set: sal:cash, co:loan, co:lease, ctc:ctc, se:loan, hire:loan.
    expect(screen.getByTestId("kpi-cmp")).toHaveTextContent("6");
    expect(screen.getByTestId("pill-count")).toHaveTextContent("6 scenarios");
  });

  it("ranks the employer/CTC car as the cheapest scenario", () => {
    const { container } = render(<App />);

    // The cheapest row carries the CHEAPEST tag; its label is the winner.
    const cheapestTag = screen.getByText("CHEAPEST");
    const winnerRow = cheapestTag.closest(".rankrow") as HTMLElement;
    expect(winnerRow).not.toBeNull();
    expect(within(winnerRow).getByText(/Salaried · Employer-provided/i)).toBeInTheDocument();

    // It is the first ranked row in the list.
    const rows = container.querySelectorAll("#ranks .rankrow");
    expect(within(rows[0] as HTMLElement).getByText("CHEAPEST")).toBeInTheDocument();

    // The winning scenario card carries the ★ BEST badge.
    const winnerCard = container.querySelector("article.scard.win") as HTMLElement;
    expect(winnerCard).not.toBeNull();
    expect(within(winnerCard).getByText("★ BEST")).toBeInTheDocument();
    expect(
      within(winnerCard).getByText("Salaried — employer / CTC car"),
    ).toBeInTheDocument();
  });

  it("changes the compared count when a scenario checkbox is toggled", () => {
    render(<App />);
    expect(screen.getByTestId("kpi-cmp")).toHaveTextContent("6");

    // Tick an unchecked scenario (Salaried — personal · Full cash is on; use its Loan instead).
    const checkbox = screen.getByLabelText("Salaried — personal · Loan") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);

    expect(screen.getByTestId("kpi-cmp")).toHaveTextContent("7");
    expect(screen.getByTestId("pill-count")).toHaveTextContent("7 scenarios");

    // Un-tick a default scenario → count drops.
    const onBox = screen.getByLabelText("Company (Pvt Ltd) · Lease") as HTMLInputElement;
    expect(onBox.checked).toBe(true);
    fireEvent.click(onBox);
    expect(screen.getByTestId("kpi-cmp")).toHaveTextContent("6");
  });

  it("shows the empty state when all scenarios are cleared", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));

    await waitFor(() => {
      expect(screen.getByTestId("kpi-cmp")).toHaveTextContent("0");
    });
    expect(screen.getByText("Tick scenarios above to compare.")).toBeInTheDocument();
    expect(screen.getByText("Select scenarios to compare")).toBeInTheDocument();
  });

  it("shows derived GST + on-road chips for the default car (no GST asked)", () => {
    const { container } = render(<App />);
    const chips = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chips).toMatch(/GST \(derived\)/i);
    expect(chips).toMatch(/40%/); // default Grand Vitara is a >4m SUV → 40%
    expect(chips).toMatch(/On-road price/i);
  });

  it("re-derives GST to 5% when an EV model is picked", () => {
    const { container } = render(<App />);
    fireEvent.change(screen.getByLabelText("Brand"), { target: { value: "Tata" } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "Nexon EV" } });
    const chips = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chips).toMatch(/5%/);
  });

  it("surfaces each scenario's own tax rate on its card", () => {
    const { container } = render(<App />);
    const meta = container.querySelector(".scard .actor-meta")?.textContent ?? "";
    expect(meta).toMatch(/Tax/);
    expect(meta).toMatch(/%/);
  });

  it("navigates to the home grid and back into the calculator", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /CalculateKaro home/i }));
    expect(screen.getByText("All calculators")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Car Buy/i }));
    expect(screen.getByText("Car Buy Calculator")).toBeInTheDocument();
  });

  it("re-derives the road-tax chip when the ex-showroom price is edited across a band", () => {
    const { container } = render(<App />);
    const chipsBefore = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chipsBefore).toMatch(/Road tax \(derived\)/i);
    // Default Grand Vitara (~₹16.9L, Maharashtra) sits in the ≤20L band (12%);
    // drop to ₹9L → ≤10L band (11%). The chip must follow.
    fireEvent.change(screen.getByLabelText("Car price"), { target: { value: "900000" } });
    const chipsAfter = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chipsAfter).toMatch(/11%/);
    expect(chipsAfter).not.toEqual(chipsBefore);
  });

  it("recomputes the comparison when the car price changes", async () => {
    render(<App />);
    // The CTC winner is price-independent, but the costliest scenario (and thus
    // the "save vs costliest" KPI) moves with price — assert on that.
    const before = screen.getByTestId("kpi-save").textContent ?? "";
    expect(before.length).toBeGreaterThan(0);

    const priceInput = screen.getByLabelText("Car price") as HTMLInputElement;
    fireEvent.change(priceInput, { target: { value: "3500000" } });

    await waitFor(
      () => expect(screen.getByTestId("kpi-save").textContent).not.toEqual(before),
      { timeout: 2000 },
    );
  });
});
