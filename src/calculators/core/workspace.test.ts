import { describe, expect, it } from "vitest";
import { compareResults } from "./comparison";
import {
  MAX_INSTANCES,
  addInstance,
  createOwnPageWorkspace,
  createWorkspace,
  effectiveGlobals,
  parseWorkspace,
  removeInstance,
  runWorkspace,
  serializeWorkspace,
  updateInstance,
} from "./workspace";

const base = () => createWorkspace(new Date("2026-04-01"));

describe("workspace", () => {
  it("lets the same calculator be added twice with different inputs (FD 7% vs 7.5%)", () => {
    let ws = addInstance(addInstance(base(), "fd"), "fd");
    expect(ws.instances.map((i) => i.name)).toEqual(["Fixed Deposit", "Fixed Deposit #2"]);
    ws = updateInstance(ws, "w1", { inputs: { ...ws.instances[0].inputs, ratePct: 7 } });
    ws = updateInstance(ws, "w2", { inputs: { ...ws.instances[1].inputs, ratePct: 7.5 } });
    const [a, b] = runWorkspace(ws);
    expect(b.result!.summary.moneyReceived).toBeGreaterThan(a.result!.summary.moneyReceived);
    const cmp = compareResults(runWorkspace(ws).map((r) => ({ instanceId: r.instance.instanceId, name: r.instance.name, result: r.result! })));
    const xirr = cmp.metrics.find((m) => m.metric.key === "xirrPct")!;
    expect(xirr.winnerIds).toEqual(["w2"]);
  });

  it("caps the workspace at 5 calculators and rejects unknown ids", () => {
    let ws = base();
    for (let i = 0; i < MAX_INSTANCES; i++) ws = addInstance(ws, "sip");
    expect(() => addInstance(ws, "fd")).toThrow(/at most 5/);
    expect(() => addInstance(base(), "nope")).toThrow(/unknown calculator/);
  });

  it("applies per-instance overrides but never to start date or horizon", () => {
    let ws = addInstance(base(), "fd");
    ws = updateInstance(ws, "w1", { overrides: { taxSlabPct: 0 } });
    const g = effectiveGlobals(ws, ws.instances[0]);
    expect(g.taxSlabPct).toBe(0);
    expect(g.horizonMonths).toBe(120);
    expect(g.startDate).toBe("2026-04-01");
  });

  it("round-trips through the shareable string", () => {
    let ws = addInstance(addInstance(base(), "fd"), "sip");
    ws = updateInstance(ws, "w2", { name: "SIP ₹50k — रोज़", inputs: { ...ws.instances[1].inputs, monthlyAmount: 50_000 } });
    const text = serializeWorkspace(ws);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseWorkspace(text)).toEqual(ws);
  });

  it("round-trips the 'show tax impact' switch and leaves it off when absent", () => {
    const on = { ...addInstance(base(), "fd"), assumptions: { ...base().assumptions, taxImpact: true } };
    expect(parseWorkspace(serializeWorkspace(on))!.assumptions.taxImpact).toBe(true);
    expect(parseWorkspace(serializeWorkspace(addInstance(base(), "fd")))!.assumptions.taxImpact).toBeUndefined();
  });

  it("parseWorkspace returns null for garbage, wrong version or hostile horizon", () => {
    expect(parseWorkspace("not base64 !!")).toBeNull();
    expect(parseWorkspace(serializeWorkspace({ ...base(), version: 2 as unknown as 1 }))).toBeNull();
    const bad = { ...base(), assumptions: { ...base().assumptions, horizonYears: 9999 } };
    expect(parseWorkspace(serializeWorkspace(bad))).toBeNull();
  });

  it("reports invalid inputs per instance without blocking the others", () => {
    let ws = addInstance(addInstance(base(), "fd"), "sip");
    ws = updateInstance(ws, "w1", { inputs: { ...ws.instances[0].inputs, ratePct: 500 } });
    const runs = runWorkspace(ws);
    expect(runs[0].errors[0].key).toBe("ratePct");
    expect(runs[1].result).toBeDefined();
  });

  it("removes an instance", () => {
    const ws = removeInstance(addInstance(addInstance(base(), "fd"), "sip"), "w1");
    expect(ws.instances.map((i) => i.calculatorId)).toEqual(["sip"]);
  });

  it("a calculator's own page opens on the horizon its manifest asks for, else the default", () => {
    expect(createOwnPageWorkspace("car", new Date("2026-04-01")).assumptions.horizonYears).toBe(6);
    const fd = createOwnPageWorkspace("fd", new Date("2026-04-01"));
    expect(fd.assumptions.horizonYears).toBe(10);
    expect(fd.instances.map((i) => i.calculatorId)).toEqual(["fd"]);
  });

  it("a saved link that carries inputs a calculator has since retired still opens (car v1 had gstPct and perqMonthly)", () => {
    const ws = addInstance(base(), "car");
    const v1 = { ...ws, instances: [{ ...ws.instances[0], inputs: { ...ws.instances[0].inputs, gstPct: 40, perqMonthly: 5000, price: 1_200_000 } }] };
    const parsed = parseWorkspace(serializeWorkspace(v1))!;
    expect(parsed.instances[0].inputs).not.toHaveProperty("gstPct");
    expect(parsed.instances[0].inputs.price).toBe(1_200_000);
    const [run] = runWorkspace(parsed);
    expect(run.errors).toEqual([]);
    expect(run.result).toBeDefined();
  });

  it("aligns different calculators on one start date and horizon", () => {
    const runs = runWorkspace(addInstance(addInstance(base(), "fd"), "sip"));
    for (const r of runs) {
      expect(r.result!.startDate).toBe("2026-04-01");
      expect(r.result!.timeline).toHaveLength(121);
    }
  });
});

describe("workspace link with repeating rows", () => {
  it("keeps every row of a builder's plan through a shared link and computes the same result from it", () => {
    const rows = [
      { stage: "On booking", date: "2026-04-10", pct: 10 },
      { stage: "Plinth", date: "2026-10-01", pct: 40 },
      { stage: "Possession", date: "2031-04-01", pct: 50 },
    ];
    let ws = addInstance(base(), "under-construction");
    ws = updateInstance(ws, ws.instances[0].instanceId, { inputs: { customPlan: true, paymentPlan: rows } });
    const restored = parseWorkspace(serializeWorkspace(ws))!;
    expect(restored.instances[0].inputs.paymentPlan).toEqual(rows);
    const [before] = runWorkspace(ws);
    const [after] = runWorkspace(restored);
    expect(before.errors).toEqual([]);
    expect(after.result).toEqual(before.result);
  });
});

describe("workspace link with a blank optional number", () => {
  it("keeps blank as blank (not 0) through a shared link", () => {
    const ws = addInstance(createWorkspace(new Date("2026-04-01")), "under-construction");
    const again = parseWorkspace(serializeWorkspace(ws))!;
    expect(again.instances[0].inputs.growthPct).toBeNull();
    const withZero = parseWorkspace(serializeWorkspace({ ...ws, instances: [{ ...ws.instances[0], inputs: { ...ws.instances[0].inputs, growthPct: 0 } }] }))!;
    expect(withZero.instances[0].inputs.growthPct).toBe(0);
  });
});
