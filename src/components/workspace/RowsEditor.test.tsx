import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { RowValue, RowsField } from "../../calculators/core/types";
import { RowsEditor } from "./RowsEditor";

const field: RowsField = {
  key: "plan", label: "Builder's payment plan", type: "rows", maxRows: 3, addLabel: "+ Add a row",
  columns: [
    { key: "stage", label: "Stage", type: "text", default: "" },
    { key: "date", label: "Date", type: "date" },
    { key: "pct", label: "This stage's %", type: "percent", default: 0, runningTotal: true },
  ],
  default: [],
};

function Harness({ initial, error }: { initial: RowValue[]; error?: string }) {
  const [rows, setRows] = useState(initial);
  return (
    <>
      <RowsEditor field={field} rows={rows} idPrefix="t" error={error} onChange={setRows} />
      <output data-testid="rows">{JSON.stringify(rows)}</output>
    </>
  );
}

const rowsOut = (): RowValue[] => JSON.parse(screen.getByTestId("rows").textContent!);

describe("RowsEditor", () => {
  const initial: RowValue[] = [{ stage: "On booking", date: "2027-01-10", pct: 10 }, { stage: "Plinth", date: "2027-07-01", pct: 20 }];

  it("shows each row on one line with its date and the running total", () => {
    render(<Harness initial={initial} />);
    expect(screen.getByRole("button", { name: "Row 1: On booking" }).textContent).toContain("Jan 2027");
    expect(screen.getByRole("button", { name: "Row 1: On booking" }).textContent).toContain("10% → 10%");
    expect(screen.getByRole("button", { name: "Row 2: Plinth" }).textContent).toContain("20% → 30%");
  });

  it("opens a row for editing and updates the running total as the percentage is typed", () => {
    render(<Harness initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Row 2: Plinth" }));
    fireEvent.change(screen.getByLabelText("This stage's %"), { target: { value: "25" } });
    expect(rowsOut()[1].pct).toBe(25);
    expect(screen.getByRole("button", { name: "Row 2: Plinth" }).textContent).toContain("25% → 35%");
  });

  it("adds a blank row, opens it, and deletes a row", () => {
    render(<Harness initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut()).toHaveLength(3);
    expect(rowsOut()[2]).toEqual({ stage: "", date: "", pct: 0 });
    expect(screen.getByLabelText("Stage")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Row 3: Untitled" }).textContent).toContain("No date");
    fireEvent.click(screen.getByRole("button", { name: "Delete row 3" }));
    expect(rowsOut()).toHaveLength(2);
  });

  it("stops offering to add rows at the maximum", () => {
    render(<Harness initial={[...initial, { stage: "x", date: "", pct: 1 }]} />);
    expect(screen.queryByRole("button", { name: "+ Add a row" })).toBeNull();
  });

  it("shows the error under the rows", () => {
    render(<Harness initial={initial} error="The stages add up to 30% of the price; they must add up to 100%." />);
    expect(screen.getByRole("alert").textContent).toContain("add up to 30%");
  });
});
