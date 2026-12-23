import { describe, expect, it } from "vitest";
import { groupByYear, monthRowAtOffset, monthRowFromIso, monthsFromResult, resultColumns, type YearMonthColumn } from "./year-month-table";

const COLUMNS: YearMonthColumn[] = [
  { key: "paid", label: "Paid", kind: "flow" },
  { key: "owed", label: "Owed", kind: "balance" },
];

describe("year-by-month grouping", () => {
  const start = "2027-11-15";
  const months = [
    monthRowAtOffset(0, start, 0, { paid: 100, owed: 900 }),
    monthRowAtOffset(1, start, 1, { paid: 100, owed: 800 }),
    monthRowAtOffset(2, start, 2, { paid: 50, owed: 750 }),
    monthRowAtOffset(3, start, 3, { paid: 25, owed: 725 }),
  ];
  it("groups by calendar year from the start date, with month labels", () => {
    const groups = groupByYear(months, COLUMNS);
    expect(groups.map((g) => [g.year, g.months.map((m) => m.label)])).toEqual([[2027, ["Nov 2027", "Dec 2027"]], [2028, ["Jan 2028", "Feb 2028"]]]);
  });
  it("sums flows and shows the year-end value of balances", () => {
    const [y2027, y2028] = groupByYear(months, COLUMNS);
    expect(y2027.values).toEqual({ paid: 200, owed: 800 });
    expect(y2028.values).toEqual({ paid: 75, owed: 725 });
  });
  it("a year's flows always add up to its months (substance check)", () => {
    for (const g of groupByYear(months, COLUMNS)) expect(g.values.paid).toBe(g.months.reduce((s, m) => s + (m.values.paid ?? 0), 0));
  });
  it("a column with no value in a year stays undefined, not zero", () => {
    const sparse = [monthRowFromIso(0, "2027-01-01", { paid: 5 }), monthRowFromIso(1, "2028-01-01", { paid: 7, owed: 3 })];
    expect(groupByYear(sparse, COLUMNS).map((g) => g.values)).toEqual([{ paid: 5, owed: undefined }, { paid: 7, owed: 3 }]);
  });
  it("a balance column can show another figure at year end", () => {
    const columns: YearMonthColumn[] = [{ key: "during", label: "Loan", kind: "balance", yearEndKey: "closing" }];
    const rows = [monthRowFromIso(0, "2027-01-01", { during: 10, closing: 8 }), monthRowFromIso(1, "2027-02-01", { during: 8, closing: 6 })];
    expect(groupByYear(rows, columns)[0].values.during).toBe(6);
    expect(rows[1].values.during).toBe(8);
  });
  it("a year never holds more than 12 months", () => {
    const long = Array.from({ length: 30 }, (_, i) => monthRowAtOffset(i, "2027-01-01", i, { paid: 1 }));
    for (const g of groupByYear(long, COLUMNS)) expect(g.months.length).toBeLessThanOrEqual(12);
  });
});

describe("table from a standard result", () => {
  const result = {
    cashflows: [
      { month: 0, amount: -1000 },
      { month: 1, amount: -100 },
      { month: 1, amount: 40 },
      { month: 13, amount: 1500 },
    ],
    timeline: Array.from({ length: 14 }, (_, m) => ({ month: m, date: `${2027 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-01`, value: 1000 + m })),
  };
  it("sums money out and in per year and shows the year-end value", () => {
    const [y2027, y2028] = groupByYear(monthsFromResult(result), resultColumns());
    expect(y2027.values).toEqual({ out: 1100, in: 40, value: 1011 });
    expect(y2028.values).toEqual({ out: 0, in: 1500, value: 1013 });
  });
  it("loses no money: every cashflow lands in exactly one year", () => {
    const total = groupByYear(monthsFromResult(result), resultColumns()).reduce((s, g) => s - (g.values.out ?? 0) + (g.values.in ?? 0), 0);
    expect(total).toBe(result.cashflows.reduce((s, c) => s + c.amount, 0));
  });
});

describe("table from a standard result: wording options", () => {
  const result = {
    cashflows: [{ month: 1, amount: -100 }, { month: 2, amount: -500, kind: "exit" }],
    timeline: [{ month: 0, date: "2027-01-01", value: -600 }, { month: 1, date: "2027-02-01", value: -500 }, { month: 2, date: "2027-03-01", value: 0 }],
  };
  it("a liability shows as a positive 'still owed', and the settlement lump can be left out", () => {
    const months = monthsFromResult(result, { valueSign: -1, skipExit: true });
    expect(months.map((m) => m.values)).toEqual([{ out: 0, in: 0, value: 600 }, { out: 100, in: 0, value: 500 }, { out: 0, in: 0, value: 0 }]);
    expect(months.some((m) => Object.values(m.values).some((v) => Object.is(v, -0)))).toBe(false);
  });
  it("can hide the received column and the last month is tagged as the end of the horizon", () => {
    expect(resultColumns({ inLabel: null }).map((c) => c.key)).toEqual(["out", "value"]);
    expect(monthsFromResult(result).map((m) => m.note)).toEqual([undefined, undefined, "end of horizon"]);
  });
});
