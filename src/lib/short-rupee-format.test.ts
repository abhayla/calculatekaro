import { describe, expect, it } from "vitest";
import { inrShort } from "./format";

describe("inrShort", () => {
  it("keeps small amounts in full and uses lakh and crore above", () => {
    expect(inrShort(25_000)).toBe("₹25,000");
    expect(inrShort(1_234_567)).toBe("₹12.35L");
    expect(inrShort(12_345_678)).toBe("₹1.23Cr");
  });
  it("rolls 99.995 lakh or more over to crore instead of showing 100.00L", () => {
    expect(inrShort(9_999_999)).toBe("₹1.00Cr");
    expect(inrShort(9_999_000)).toBe("₹99.99L");
  });
  it("puts the minus sign on negative amounts", () => {
    expect(inrShort(-1_234_567)).toBe("−₹12.35L");
  });
});
