import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { App } from "./App";

afterEach(cleanup);

/** The net-effective-cost row in the breakdown table, as visible cell text. */
function netRowCells(): string[] {
  const row = screen.getByText("Net effective cost").closest("tr")!;
  return within(row)
    .getAllByRole("cell")
    .slice(1) // drop the label cell
    .map((c) => c.textContent ?? "");
}

describe("App — engine wiring", () => {
  it("renders the BEST badge on the Company · loan scenario card", () => {
    const { container } = render(<App />);

    // The winner card is Company · Loan; it carries the ★ BEST badge.
    const badges = screen.getAllByText("★ BEST");
    expect(badges.length).toBeGreaterThan(0);

    // The .s-cl scenario card is the only Company·loan card; it holds the badge.
    const winnerCard = container.querySelector("article.scard.s-cl") as HTMLElement;
    expect(winnerCard).not.toBeNull();
    expect(within(winnerCard).getByText(/Company · Loan/i)).toBeInTheDocument();
    expect(within(winnerCard).getByText("★ BEST")).toBeInTheDocument();

    // Sanity: the other three cards do NOT carry the best badge.
    for (const cls of ["s-pc", "s-pl", "s-cc"]) {
      const card = container.querySelector(`article.scard.${cls}`) as HTMLElement;
      expect(within(card).queryByText("★ BEST")).toBeNull();
    }
  });

  it("renders the depreciation section with a 6-year companion table", () => {
    const { container } = render(<App />);

    expect(screen.getByText("Car value over time (depreciation)")).toBeInTheDocument();

    const deprTable = container.querySelector("table.depr-table") as HTMLElement;
    expect(deprTable).not.toBeNull();
    // header (Y1) through (Y6) → 6 data rows in tbody.
    const bodyRows = deprTable.querySelectorAll("tbody tr");
    expect(bodyRows).toHaveLength(6);
    expect(within(deprTable).getByText("Y1")).toBeInTheDocument();
    expect(within(deprTable).getByText("Y6")).toBeInTheDocument();
  });

  it("recomputes the depreciation table's car value when car price changes", async () => {
    const { container } = render(<App />);
    const firstClosing = () =>
      (container.querySelector("table.depr-table tbody tr td.num") as HTMLElement)?.textContent ?? "";

    const before = firstClosing();
    expect(before.length).toBeGreaterThan(0);

    const priceInput = screen.getByLabelText("Car price") as HTMLInputElement;
    fireEvent.change(priceInput, { target: { value: "3000000" } });

    await waitFor(() => expect(firstClosing()).not.toEqual(before), { timeout: 2000 });
  });

  it("recomputes a displayed net cost when the car price input changes", async () => {
    render(<App />);

    const before = netRowCells();
    expect(before.some((t) => t.length > 0)).toBe(true);

    const priceInput = screen.getByLabelText("Car price") as HTMLInputElement;
    fireEvent.change(priceInput, { target: { value: "2500000" } });

    // Debounced ~200ms — wait for the displayed figures to change.
    await waitFor(
      () => {
        expect(netRowCells().join("|")).not.toEqual(before.join("|"));
      },
      { timeout: 2000 },
    );
  });
});
