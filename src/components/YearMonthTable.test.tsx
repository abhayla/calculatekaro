import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { YearMonthTable } from "./YearMonthTable";

const columns = [{ key: "value", label: "Balance", kind: "balance" as const }];
const months = [{ id: 1, year: 2027, label: "Jan 2027", values: { value: 12_345_678 } }];

afterEach(() => vi.unstubAllGlobals());

describe("YearMonthTable on a phone", () => {
  it("shows full rupee figures on a wide screen", () => {
    render(<YearMonthTable ariaLabel="t" columns={columns} months={months} />);
    expect(screen.getByText("₹1,23,45,678")).toBeInTheDocument();
  });

  it("shows lakh/crore figures at phone width so three columns fit", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    render(<YearMonthTable ariaLabel="t" columns={columns} months={months} />);
    expect(screen.getByText("₹1.23Cr")).toBeInTheDocument();
    expect(screen.queryByText("₹1,23,45,678")).toBeNull();
  });

  it("says in words that the table can be swiped when it is wider than its card", () => {
    const widths = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);
    const client = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
    render(<YearMonthTable ariaLabel="t" columns={columns} months={months} />);
    expect(screen.getByText(/Swipe the table sideways/)).toBeInTheDocument();
    widths.mockRestore();
    client.mockRestore();
  });

  it("says nothing when the table fits", () => {
    render(<YearMonthTable ariaLabel="t" columns={columns} months={months} />);
    expect(screen.queryByText(/Swipe the table sideways/)).toBeNull();
  });
});
