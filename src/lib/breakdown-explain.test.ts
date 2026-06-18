import { describe, it, expect } from "vitest";
import {
  ACTORS,
  DEFAULT_INPUTS,
  computeScenario,
  type ActorConfig,
  type Inputs,
  type Mode,
} from "./car-finance";
import { actorTaxDna, lineExplain } from "./breakdown-explain";

const inp: Inputs = { ...DEFAULT_INPUTS };
const actor = (id: string): ActorConfig => {
  const a = ACTORS.find((x) => x.id === id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
};
const labels = (a: ActorConfig, mode: Mode) => actorTaxDna(a, inp, mode).map((c) => c.label);
const explain = (key: Parameters<typeof lineExplain>[0], id: string, mode: Mode) => {
  const a = actor(id);
  return lineExplain(key, a, mode, inp, computeScenario(a, mode, inp, inp.years), inp.years);
};

describe("actorTaxDna — the per-column tax profile", () => {
  it("company (Pvt Ltd) on a loan: corp rate, 15% WDV, deducts, no ITC, +0.5% loan", () => {
    expect(labels(actor("co"), "loan")).toEqual([
      "25.17% corp",
      "deprec 15%",
      "int ✓ opex ✓",
      "GST-ITC ✗",
      "loan +0.5%",
    ]);
  });

  it("salaried personal on cash: slab, no depreciation, no deductions, no ITC, cash", () => {
    expect(labels(actor("sal"), "cash")).toEqual([
      "30% slab",
      "no depreciation",
      "no deductions",
      "GST-ITC ✗",
      "paid cash",
    ]);
  });

  it("hire/transport on a loan: flat rate, 30% WDV, deducts, has GST-ITC", () => {
    const l = labels(actor("hire"), "loan");
    expect(l[0]).toBe("30% flat");
    expect(l[1]).toBe("deprec 30%");
    expect(l[3]).toBe("GST-ITC ✓");
  });

  it("a leased column shows 'no deprec (leased)' and a deductible rental, not depreciation", () => {
    const l = labels(actor("co"), "lease");
    expect(l).toContain("no deprec (leased)");
    expect(l).toContain("rental ✓ deduct");
    expect(l).toContain("leased");
  });

  it("trust/NGO is tax-exempt", () => {
    expect(labels(actor("trust"), "loan")[0]).toBe("tax-exempt");
  });
});

describe("lineExplain — per-cell reasons", () => {
  it("loan interest names the rate, headline and risk premium", () => {
    const s = explain("interest", "co", "loan");
    expect(s).toContain("10%");
    expect(s).toContain("9.5% headline");
    expect(s).toContain("0.5% risk premium");
  });

  it("a cash buyer's (zero) interest explains there is no loan", () => {
    expect(explain("interest", "sal", "cash")).toBe("Paid in full cash — no loan, so no interest.");
  });

  it("depreciation tax saved names the WDV rate and the tax rate it shields at", () => {
    const s = explain("depSaved", "co", "loan");
    expect(s).toContain("15% WDV depreciation");
    expect(s).toContain("25.17% tax");
  });

  it("a salaried personal buyer is told a personal car can't be depreciated", () => {
    expect(explain("depSaved", "sal", "loan")).toContain("No depreciation");
  });

  it("opportunity cost distinguishes all-cash (whole price) from financed (down-payment)", () => {
    expect(explain("opp", "sal", "cash")).toContain("tied up");
    expect(explain("opp", "sal", "cash")).toContain("no loan to spread it");
    expect(explain("opp", "co", "loan")).toContain("down-payment");
  });

  it("GST input credit is explained only where it applies", () => {
    expect(explain("itc", "hire", "loan")).toContain("input credit");
  });

  it("a flat, self-evident line (running costs) gets no tooltip", () => {
    expect(explain("opex", "co", "loan")).toBeNull();
  });
});
