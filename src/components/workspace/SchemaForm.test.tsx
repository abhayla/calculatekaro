import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { InputSchema } from "../../calculators/core/types";
import { SchemaForm } from "./SchemaForm";

const schema: InputSchema = [
  { key: "units", label: "Units held", type: "quantity", unit: "shares", default: 2.5, optional: true },
  { key: "price", label: "Price per share", type: "amount", unit: "INR", default: 98.76, fractional: true },
  { key: "total", label: "Total", type: "amount", unit: "INR", default: 125000 },
];

describe("SchemaForm quantity and fractional amount", () => {
  it("shows the schema's unit, a decimal step of any, and no rounded-rupee hint for a fractional price", () => {
    render(<SchemaForm schema={schema} values={{ units: 2.5, price: 98.76, total: 125000 }} errors={[]} idPrefix="f" onChange={() => {}} />);
    const units = screen.getByLabelText("Units held") as HTMLInputElement;
    expect(units.getAttribute("step")).toBe("any");
    expect(units.getAttribute("inputmode")).toBe("decimal");
    expect(screen.getByText("shares")).toBeTruthy();
    expect((screen.getByLabelText("Price per share") as HTMLInputElement).getAttribute("step")).toBe("any");
    expect((screen.getByLabelText("Total") as HTMLInputElement).getAttribute("step")).toBe("1000");
    expect(screen.queryByText("₹99")).toBeNull();
  });
});
