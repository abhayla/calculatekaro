import { describe, expect, it } from "vitest";
import fd from "../fd";
import sip from "../sip";
import { defaultsFor } from "./schema-validation";
import type { CalculatorModule, GlobalAssumptions } from "./types";

const G10: GlobalAssumptions = { startDate: "2027-01-01", horizonMonths: 120, inflationPct: 6, taxSlabPct: 30 };

function shareAnswerAtDefaults(calc: CalculatorModule) {
  const inputs = defaultsFor(calc.schema);
  return calc.shareAnswer?.(inputs, calc.compute(inputs, G10));
}

describe("share answers (the one line on a page's share image)", () => {
  it("SIP: ₹25,000 a month for 10 years at 12% becomes about ₹56 lakh (saved reference ₹56,00,897)", () => {
    expect(shareAnswerAtDefaults(sip)).toEqual({
      question: "₹25,000 a month for 10 years at 12%",
      answer: "₹56 lakh",
      note: "you put in ₹30 lakh · before tax",
    });
  });
  it("FD: ₹10 lakh for 10 years at 7.1% becomes about ₹20.2 lakh (saved reference ₹20,21,364)", () => {
    expect(shareAnswerAtDefaults(fd)).toEqual({
      question: "₹10 lakh for 10 years at 7.1%",
      answer: "₹20.2 lakh",
      note: "you put in ₹10 lakh · before tax",
    });
  });
});
