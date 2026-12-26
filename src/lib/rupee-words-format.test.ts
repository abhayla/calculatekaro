import { describe, expect, it } from "vitest";
import { inrWords } from "./format";

describe("inrWords", () => {
  it("writes lakh and crore in words, trimming a trailing .0", () => {
    expect(inrWords(5_600_897)).toBe("₹56 lakh");
    expect(inrWords(2_021_364)).toBe("₹20.2 lakh");
    expect(inrWords(1_000_000)).toBe("₹10 lakh");
    expect(inrWords(12_345_678)).toBe("₹1.23 crore");
    expect(inrWords(30_000_000)).toBe("₹3 crore");
  });
  it("rolls 99.95 lakh or more over to crore instead of showing 100 lakh", () => {
    expect(inrWords(9_996_000)).toBe("₹1 crore");
  });
  it("keeps amounts under a lakh in grouped rupees", () => {
    expect(inrWords(25_000)).toBe("₹25,000");
    expect(inrWords(99_999)).toBe("₹99,999");
  });
  it("refuses NaN and Infinity instead of printing them", () => {
    expect(() => inrWords(NaN)).toThrow(/cannot write/);
    expect(() => inrWords(Infinity)).toThrow(/cannot write/);
  });
  it("puts the minus sign on negative amounts", () => {
    expect(inrWords(-1_234_567)).toBe("−₹12.3 lakh");
  });
});
