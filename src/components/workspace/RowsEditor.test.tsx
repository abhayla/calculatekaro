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
    expect(screen.getByRole("button", { name: /On booking/ }).textContent).toContain("Jan 2027");
    expect(screen.getByRole("button", { name: /On booking/ }).textContent).toContain("10% → 10%");
    expect(screen.getByRole("button", { name: /Plinth/ }).textContent).toContain("20% → 30%");
  });

  it("opens a row for editing and updates the running total as the percentage is typed", () => {
    render(<Harness initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: /Plinth/ }));
    fireEvent.change(screen.getByLabelText("This stage's %"), { target: { value: "25" } });
    expect(rowsOut()[1].pct).toBe(25);
    expect(screen.getByRole("button", { name: /Plinth/ }).textContent).toContain("25% → 35%");
  });

  it("adds a blank row, opens it, and deletes a row", () => {
    render(<Harness initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Add a row" }));
    expect(rowsOut()).toHaveLength(3);
    expect(rowsOut()[2]).toEqual({ stage: "", date: "", pct: 0 });
    expect(screen.getByLabelText("Stage")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Untitled/ }).textContent).toContain("No date");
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

describe("RowsEditor inline mode", () => {
  const inlineField: RowsField = {
    key: "buys", label: "Purchases", type: "rows", maxRows: 4, addLabel: "+ Add another purchase", inline: true, addCopiesPrevious: true,
    columns: [
      { key: "qty", label: "Shares", type: "quantity", unit: "shares", default: null, optional: true, min: 0 },
      { key: "price", label: "Price per share", type: "amount", default: null, optional: true, min: 0 },
      { key: "date", label: "Date", type: "date" },
      { key: "side", label: "Direction", type: "choice", options: [{ value: "in", label: "Money in" }, { value: "out", label: "Money out" }], default: "out" },
    ],
    default: [],
  };
  function InlineHarness({ initial }: { initial: RowValue[] }) {
    const [rows, setRows] = useState(initial);
    return (
      <>
        <RowsEditor field={inlineField} rows={rows} idPrefix="i" onChange={setRows} />
        <output data-testid="rows">{JSON.stringify(rows)}</output>
      </>
    );
  }
  const start: RowValue[] = [{ qty: 100, price: 250.5, date: "2027-01-31", side: "out" }, { qty: 200, price: 275, date: "2027-02-10", side: "in" }];

  it("shows every row's values as editable fields without tapping anything open", () => {
    render(<InlineHarness initial={start} />);
    expect((screen.getByLabelText("Shares, row 1") as HTMLInputElement).value).toBe("100");
    expect((screen.getByLabelText("Price per share, row 1") as HTMLInputElement).value).toBe("250.5");
    expect((screen.getByLabelText("Price per share, row 2") as HTMLInputElement).value).toBe("275");
    expect(screen.queryByRole("button", { name: /expand/i })).toBeNull();
    expect(screen.getAllByText("shares")).toHaveLength(2);
  });

  it("keeps paise as typed, uses a decimal step, and turns a cleared cell into null", () => {
    render(<InlineHarness initial={start} />);
    const price = screen.getByLabelText("Price per share, row 1") as HTMLInputElement;
    expect(price.getAttribute("step")).toBe("any");
    fireEvent.change(price, { target: { value: "250.55" } });
    expect(rowsOut()[0].price).toBe(250.55);
    fireEvent.change(screen.getByLabelText("Shares, row 2"), { target: { value: "" } });
    expect(rowsOut()[1].qty).toBeNull();
  });

  it("picks a choice with two radio buttons named after the row", () => {
    render(<InlineHarness initial={start} />);
    const group = screen.getByRole("radiogroup", { name: "Direction, row 1" });
    expect(group).toBeTruthy();
    fireEvent.click(screen.getAllByRole("radio", { name: "Money in" })[0]);
    expect(rowsOut()[0].side).toBe("in");
  });

  it("adds a copy of the last row with its date one month later, and deletes a row", () => {
    render(<InlineHarness initial={[{ qty: 5, price: 10, date: "2027-01-31", side: "out" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "+ Add another purchase" }));
    expect(rowsOut()[1]).toEqual({ qty: 5, price: 10, date: "2027-02-28", side: "out" });
    fireEvent.click(screen.getByRole("button", { name: "Delete row 2" }));
    expect(rowsOut()).toHaveLength(1);
  });

  it("adds a blank row when addCopiesPrevious is off", () => {
    const plain = { ...inlineField, addCopiesPrevious: false };
    const Plain = () => {
      const [rows, setRows] = useState<RowValue[]>(start.slice(0, 1));
      return (<><RowsEditor field={plain} rows={rows} idPrefix="p" onChange={setRows} /><output data-testid="rows">{JSON.stringify(rows)}</output></>);
    };
    render(<Plain />);
    fireEvent.click(screen.getByRole("button", { name: "+ Add another purchase" }));
    expect(rowsOut()[1]).toEqual({ qty: null, price: null, date: "", side: "out" });
  });
});
