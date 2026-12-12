import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import car, { carEngineInputs, carTaxBands } from "./index";
import { carTaxSaved, costLines, netCostPerMonth } from "./cost-lines";
import { ACTORS, DEFAULT_INPUTS, computeScenario } from "../../lib/car-finance";
import { ALL_SCENARIO_KEYS, DEFAULT_ON } from "../../lib/scenario-model";
import { inr, inrShort } from "../../lib/format";
import type { GlobalAssumptions, InputValues } from "../core/types";
import { createOwnPageWorkspace, effectiveGlobals } from "../core/workspace";

/** The globals the Car Buy page opens with (product default path). */
function pageGlobals(): GlobalAssumptions {
  const ws = createOwnPageWorkspace("car", new Date("2026-04-01"));
  return effectiveGlobals(ws, ws.instances[0]);
}

function renderView(inputs: InputValues = {}, g: GlobalAssumptions = pageGlobals()) {
  const View = getCalculatorView("car")!;
  return render(<View instanceName="Car Buy" inputs={inputs} globals={g} result={car.compute(inputs, g)} peers={[]} showTax={false} whatIf={() => []} />);
}

const salaried = ACTORS.find((a) => a.id === "sal")!;

describe("car buy result view", () => {
  it("product default (page opens on a 6-year hold, salaried, loan): headline equals the original engine and is a sane share of the price", () => {
    const g = pageGlobals();
    expect(g.horizonMonths).toBe(72);
    const engine = computeScenario(salaried, "loan", { ...DEFAULT_INPUTS, years: 6, slabPct: 30 }, 6);
    renderView();
    expect(screen.getByTestId("car-headline").textContent).toBe(`Net cost over 6 years: ${inrShort(engine.net)} (${inr(Math.round(engine.net / 72))} a month)`);
    // Plausibility: owning a ₹20L car for 6 years costs more than half its price and less than twice its price.
    expect(engine.net).toBeGreaterThan(1_000_000);
    expect(engine.net).toBeLessThan(4_000_000);
  });

  it("the cost lines add up to the net cost for every buyer type and mode, across cars, loans and hold periods", () => {
    const variants: InputValues[] = [{}, { price: 800_000, loan: 0, engineBand: "upto1200", lengthBand: "upto4m" }, { price: 5_000_000, loan: 6_000_000, engineBand: "above1600", firstYearFullDep: true }];
    for (const years of [1, 3, 6, 10]) {
      const g = { ...pageGlobals(), horizonMonths: years * 12 };
      for (const variant of variants) {
        const inp = carEngineInputs(variant, g);
        for (const actor of ACTORS) {
          for (const m of actor.modes) {
            const r = computeScenario(actor, m.key, inp, years);
            const total = costLines(r, actor.special === "ctc").reduce((sum, line) => sum + line.value, 0);
            expect(total, `${actor.id}:${m.key}:${years}`).toBeCloseTo(r.net, 4);
          }
        }
      }
    }
  });

  it("the view's headline and the card's own figures agree for a non-default buyer, a fallback mode and a different horizon", () => {
    const g = { ...pageGlobals(), horizonMonths: 48, taxSlabPct: 20 };
    for (const inputs of [{ actor: "hire", mode: "cash" }, { actor: "dealer", mode: "loan" }, { actor: "ctc", mode: "ctc", engineBand: "above1600" }] as InputValues[]) {
      const result = car.compute(inputs, g);
      const net = result.breakdown.find((b) => b.key === "netAfterTaxCost")!.value as number;
      const { unmount } = renderView(inputs, g);
      expect(screen.getByTestId("car-headline").textContent).toBe(`Net cost over 4 years: ${inrShort(net)} (${inr(netCostPerMonth(net, 4))} a month)`);
      unmount();
    }
  });

  it("the card's tax saved is the same figure the view shows, net of tax on sale and without the TCS wash", () => {
    const g = pageGlobals();
    const hire = ACTORS.find((a) => a.id === "hire")!;
    const r = computeScenario(hire, "loan", carEngineInputs({}, g), 6);
    expect(r.clawback).toBeGreaterThan(0);
    expect(car.compute({ actor: "hire", mode: "loan" }, g).breakdown.find((b) => b.key === "taxSaved")!.value).toBeCloseTo(carTaxSaved(r), 6);
    // A salaried personal buyer has no tax benefit: no "Tax saved" line at all.
    const sal = computeScenario(salaried, "loan", carEngineInputs({}, g), 6);
    expect(costLines(sal, false).map((l) => l.label)).not.toContain("Tax saved");
  });

  it("employer car on the default path: perquisite tax only, 5,000 a month at the 30% slab for 6 years", () => {
    renderView({ actor: "ctc", mode: "ctc" });
    expect(screen.getByTestId("car-headline").textContent).toBe("Net cost over 6 years: ₹1.08L (₹1,500 a month)");
  });

  it("lists the same car for other buyer types, cheapest first, with the employer car cheapest by default", () => {
    const { container } = renderView();
    const rows = within(screen.getByTestId("car-others")).getAllByRole("listitem");
    // Salaried loan (this card) plus the six default comparisons.
    expect(rows).toHaveLength(DEFAULT_ON.length + 1);
    expect(rows[0].textContent).toMatch(/Salaried · Employer-provided/);
    expect(rows[0].textContent).toMatch(/★/);
    expect(rows.filter((r) => /this card/.test(r.textContent ?? ""))).toHaveLength(1);
    const ranked = container.querySelectorAll(".ranks .rankrow");
    expect(ranked).toHaveLength(DEFAULT_ON.length + 1);
    expect(within(ranked[0] as HTMLElement).getByText("CHEAPEST")).toBeTruthy();
  });

  it("ticking a buyer type adds it to the list, ranking and breakdown; the chosen one cannot be removed", () => {
    const { container } = renderView();
    const chosen = screen.getByLabelText("Car Buy: Salaried — personal · Loan (this card, always shown)") as HTMLInputElement;
    expect(chosen.checked).toBe(true);
    expect(chosen.disabled).toBe(true);
    expect(screen.getAllByRole("checkbox")).toHaveLength(ALL_SCENARIO_KEYS.length);
    expect(ALL_SCENARIO_KEYS).toHaveLength(22);
    const llp = screen.getByLabelText("Car Buy: Partnership / LLP · Loan") as HTMLInputElement;
    expect(llp.checked).toBe(false);
    fireEvent.click(llp);
    expect(container.querySelectorAll(".ranks .rankrow")).toHaveLength(DEFAULT_ON.length + 2);
    fireEvent.click(screen.getByLabelText("Car Buy: Company (Pvt Ltd) · Lease"));
    expect(container.querySelectorAll(".ranks .rankrow")).toHaveLength(DEFAULT_ON.length + 1);
  });

  it("derives GST from fuel, engine size and length: 40% by default, 18% for a small car", () => {
    expect(carTaxBands({})).toEqual({ gstPct: 40, perqMonthly: 5_000 });
    expect(carTaxBands({ fuel: "petrol", engineBand: "upto1200", lengthBand: "upto4m" }).gstPct).toBe(18);
    expect(carTaxBands({ fuel: "diesel", engineBand: "upto1500", lengthBand: "upto4m" }).gstPct).toBe(18);
    expect(carTaxBands({ fuel: "petrol", engineBand: "upto1500", lengthBand: "upto4m" }).gstPct).toBe(40);
    expect(carTaxBands({ fuel: "petrol", engineBand: "upto1200", lengthBand: "over4m" }).gstPct).toBe(40);
    renderView({ fuel: "petrol", engineBand: "upto1200", lengthBand: "upto4m" });
    expect(screen.getByText(/GST inside the price: 18%/)).toBeTruthy();
  });

  it("shows a year-by-year depreciation schedule for the business buyers compared", () => {
    renderView();
    expect(screen.getByText(/^Year 1/i)).toBeTruthy();
  });

  it("a hire business recovers less tax when GST is 18% than 40% (the derived band reaches the engine)", () => {
    const g = pageGlobals();
    const taxSaved = (inputs: InputValues) => car.compute({ actor: "hire", mode: "cash", ...inputs }, g).breakdown.find((b) => b.key === "taxSaved")!.value as number;
    expect(taxSaved({ engineBand: "upto1200", lengthBand: "upto4m" })).toBeLessThan(taxSaved({}));
  });
});
