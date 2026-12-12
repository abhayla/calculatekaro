import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { App } from "./App";

// The default view is now the home hub at "/"; the car calculator lives at its
// own indexable route. Render the app AT the car route so these assertions
// exercise the car calculator (substance preserved from the pre-routing suite).
beforeEach(() => {
  window.history.replaceState({}, "", "/car-cost-calculator");
});

afterEach(cleanup);

describe("App — multi-actor TCO", () => {
  it("renders without crashing and shows the title (no version label)", () => {
    render(<App />);
    expect(screen.getByText("Car Cost Calculator (India)")).toBeInTheDocument();
    expect(screen.queryByText(/Car Cost Calculator.*v2/i)).toBeNull();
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

  it("derives GST from generic specs (no brand/model/state asked)", () => {
    const { container } = render(<App />);
    // No picker selects exist any more.
    expect(screen.queryByLabelText("Brand")).toBeNull();
    expect(screen.queryByLabelText("Registration state")).toBeNull();
    const chips = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chips).toMatch(/GST/i);
    expect(chips).toMatch(/40%/); // default specs: 1462cc / 4345mm petrol → 40%
    expect(chips).toMatch(/On-road price/i);
  });

  it("re-derives GST to 18% when specs become a small car (no EV option exists)", () => {
    const { container } = render(<App />);
    expect((screen.getByLabelText("Fuel") as HTMLSelectElement).innerHTML).not.toMatch(/ev/i);
    fireEvent.change(screen.getByLabelText("Engine cc"), { target: { value: "1000" } });
    fireEvent.change(screen.getByLabelText("Length mm"), { target: { value: "3900" } });
    const chips = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chips).toMatch(/18%/); // ≤1200cc & ≤4000mm → small-car 18%
  });

  it("pre-fills road tax from the optional state reference", () => {
    const { container } = render(<App />);
    fireEvent.change(screen.getByLabelText("State road-tax reference"), { target: { value: "Karnataka" } });
    const chips = container.querySelector(".derived-chips")?.textContent ?? "";
    expect(chips).toMatch(/Road tax:.*17%/);
  });

  it("lets the user override GST% directly", () => {
    render(<App />);
    const gst = screen.getByLabelText("GST percent") as HTMLInputElement;
    fireEvent.change(gst, { target: { value: "28" } });
    expect(gst.value).toBe("28");
  });

  it("surfaces and lets the user edit each actor's own tax rate", () => {
    render(<App />);
    const coTax = screen.getByLabelText("Company (Pvt Ltd) tax rate") as HTMLInputElement;
    expect(Number(coTax.value)).toBeCloseTo(25.17, 1); // seeded from corp basis
    const salTax = screen.getByLabelText("Salaried — personal tax rate") as HTMLInputElement;
    expect(Number(salTax.value)).toBeCloseTo(30, 1); // slab
    fireEvent.change(coTax, { target: { value: "22" } });
    expect(coTax.value).toBe("22");
  });

  it("shows business-vs-individual interest difference per actor", () => {
    render(<App />);
    const salRate = screen.getByLabelText("Salaried — personal interest rate") as HTMLInputElement;
    const seRate = screen.getByLabelText("Self-employed / HUF (business income) interest rate") as HTMLInputElement;
    expect(Number(seRate.value)).toBeGreaterThan(Number(salRate.value)); // business carries a premium
  });

  it("exposes a per-actor editable buy price (defaults to the common price)", () => {
    render(<App />);
    const coPrice = screen.getByLabelText("Company (Pvt Ltd) buy price") as HTMLInputElement;
    const salPrice = screen.getByLabelText("Salaried — personal buy price") as HTMLInputElement;
    expect(coPrice.value).toBe(salPrice.value); // identical by default
    fireEvent.change(coPrice, { target: { value: "2200000" } });
    expect(coPrice.value).toBe("2200000");
  });

  it("shows a year-by-year depreciation schedule (not a single lump) + 180-day toggle", () => {
    render(<App />);
    expect(screen.getByText(/Depreciation schedule/i)).toBeInTheDocument();
    // the conditional half-year fix shipped (toggle present)
    expect(screen.getByLabelText("Car used 180 days or more in year 1")).toBeInTheDocument();
    // company is in the default selection and depreciates → a per-year row exists
    expect(screen.getByText(/^Year 1/i)).toBeInTheDocument();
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
    expect(screen.getByText("Compare any two money decisions")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Car Buy/i }));
    expect(screen.getByText("Car Cost Calculator (India)")).toBeInTheDocument();
  });

  it("has no top-level price/loan/interest/business-use (they are per-actor only)", () => {
    render(<App />);
    expect(screen.queryByLabelText("Car price")).toBeNull();
    expect(screen.queryByLabelText("Loan amount")).toBeNull();
    expect(screen.queryByLabelText("Interest rate")).toBeNull();
    expect(screen.queryByLabelText("Business use")).toBeNull();
    // tenure + holding period DO remain at the top
    expect(screen.getByLabelText("Tenure")).toBeInTheDocument();
    expect(screen.getByLabelText("Hold years")).toBeInTheDocument();
  });

  it("recomputes when a per-actor buy price changes (salaried-cash is the costliest)", async () => {
    render(<App />);
    const before = screen.getByTestId("kpi-save").textContent ?? "";
    expect(before.length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Salaried — personal buy price"), {
      target: { value: "3500000" },
    });
    await waitFor(
      () => expect(screen.getByTestId("kpi-save").textContent).not.toEqual(before),
      { timeout: 2000 },
    );
  });

  it("shows actor-conditional fields only where they apply", () => {
    render(<App />);
    // business-use only on business actors
    expect(screen.getByLabelText("Company (Pvt Ltd) business use")).toBeInTheDocument();
    expect(screen.queryByLabelText("Salaried — personal business use")).toBeNull();
    // perquisite only on CTC
    expect(screen.getByLabelText("Salaried — employer / CTC car perquisite")).toBeInTheDocument();
    // commercial deltas only on yellow-board actors
    expect(screen.getByLabelText("Hire / transport business commercial registration extra")).toBeInTheDocument();
    expect(screen.queryByLabelText("Company (Pvt Ltd) commercial registration extra")).toBeNull();
    // per-actor loan only on loan-mode actors
    expect(screen.getByLabelText("Company (Pvt Ltd) loan amount")).toBeInTheDocument();
  });
});
