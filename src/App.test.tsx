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
