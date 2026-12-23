import { describe, expect, it } from "vitest";
import { monthlyNetSeries } from "./cashflow-math";
import { runFundedAccount } from "./funded-account";
import { addInstance, createWorkspace, fundingSourceFor, isMonthlyOutflow, linkInput, parseWorkspace, removeInstance, runWorkspace, serializeWorkspace, unlinkInput } from "./workspace";

describe("runFundedAccount", () => {
  it("deposits negative months and withdraws positive months at zero growth", () => {
    const r = runFundedAccount([-1000, -1000, 500], 0, 0);
    expect(r).toMatchObject({ totalDeposited: 2000, totalWithdrawn: 500, finalBalance: 1500, totalShortfall: 0 });
  });
  it("caps withdrawals at the balance and reports the shortfall", () => {
    const r = runFundedAccount([-100, 500], 0, 0);
    expect(r.totalWithdrawn).toBe(100);
    expect(r.totalShortfall).toBe(400);
    expect(r.finalBalance).toBe(0);
  });
  it("grows the balance monthly before each month's movement", () => {
    const r = runFundedAccount([-1000, 0, 0], 0, 0.01);
    expect(r.balance[2]).toBeCloseTo(1000 * 1.01 * 1.01, 8);
  });
});

describe("monthlyNetSeries", () => {
  it("sums cashflows per month and leaves out the exit lump", () => {
    const series = monthlyNetSeries({
      horizonMonths: 3,
      cashflows: [
        { month: 0, date: "", amount: -100, label: "a" },
        { month: 0, date: "", amount: 10, label: "b" },
        { month: 2, date: "", amount: 5, label: "c" },
        { month: 3, date: "", amount: 999, label: "sale", kind: "exit" },
      ],
    });
    expect(series).toEqual([-90, 0, 5, 0]);
  });
});

const base = () => createWorkspace(new Date("2026-04-01"));

describe("series links in a Workspace", () => {
  it("auto-links a funding input to an existing base card and funds the FD from its monthly net", () => {
    const ws = addInstance(addInstance(base(), "apartment"), "fd");
    const fd = ws.instances[1];
    expect(fd.links).toEqual({ funding: { fromInstanceId: "w1", exportKey: "monthlyNet" } });
    const [apt, fdRun] = runWorkspace(ws);
    expect(fdRun.errors).toEqual([]);
    const net = monthlyNetSeries(apt.result!);
    const outflows = net.filter((n) => n < 0).reduce((s, n) => s - n, 0);
    const deposited = fdRun.result!.breakdown.find((b) => b.key === "fundedDeposits")!.value as number;
    expect(deposited).toBeCloseTo(outflows, 4);
    expect(fdRun.result!.summary.totalInvested).toBeCloseTo(outflows - (fdRun.result!.breakdown.find((b) => b.key === "fundedWithdrawals")!.value as number), 0);
    expect(fdRun.result!.cashflows.at(-1)!.kind).toBe("exit");
    expect(fdRun.result!.warnings.join(" ")).toMatch(/Funded mode/);
  });

  it("does not auto-link when there is no base card, and a funded card is never a base", () => {
    const ws = addInstance(addInstance(base(), "fd"), "sip");
    expect(ws.instances.every((i) => i.links === undefined)).toBe(true);
  });

  it("unlinking restores the card's own standalone calculation", () => {
    let ws = addInstance(addInstance(base(), "apartment"), "sip");
    const linked = runWorkspace(ws)[1].result!.summary.totalInvested;
    ws = unlinkInput(ws, "w2", "funding");
    const alone = runWorkspace(ws)[1].result!;
    expect(alone.summary.totalInvested).toBe(25_000 * 120);
    expect(linked).not.toBe(alone.summary.totalInvested);
  });

  it("refuses unknown inputs and cycles", () => {
    let ws = addInstance(addInstance(base(), "fd"), "fd");
    expect(() => linkInput(ws, "w1", "principal", "w2")).toThrow(/not a linkable input/);
    ws = linkInput(ws, "w2", "funding", "w1");
    expect(() => linkInput(ws, "w1", "funding", "w2")).toThrow(/cycle/);
  });

  it("round-trips links and drops them when the source is removed", () => {
    const ws = addInstance(addInstance(base(), "apartment"), "fd");
    expect(parseWorkspace(serializeWorkspace(ws))).toEqual(ws);
    const without = removeInstance(ws, "w1");
    expect(without.instances[0].links).toEqual({});
    expect(runWorkspace(without)[0].errors).toEqual([]);
  });

  it("reports a clear error for a card linked to a failing source", () => {
    let ws = addInstance(addInstance(base(), "apartment"), "fd");
    ws = { ...ws, instances: ws.instances.map((i) => (i.instanceId === "w1" ? { ...i, inputs: { ...i.inputs, nonsense: 1 } } : i)) };
    const runs = runWorkspace(ws);
    expect(runs[0].errors.length).toBeGreaterThan(0);
    expect(runs[1].errors[0].message).toMatch(/no valid result/);
  });

  it("keeps the funded FD plausible on the default path: a positive balance, finite XIRR below the FD rate band", () => {
    const [, fd] = runWorkspace(addInstance(addInstance(base(), "apartment"), "fd"));
    expect(fd.result!.summary.finalValue).toBeGreaterThan(0);
    expect(Number.isFinite(fd.result!.summary.xirrPct)).toBe(true);
    expect(fd.result!.summary.xirrPct).toBeGreaterThan(5);
    expect(fd.result!.summary.xirrPct).toBeLessThan(9);
  });
});

describe("when a new card is funded from another (general rule, never per pair)", () => {
  it("a card that pays income out each month (a withdrawal plan) is not a funding source", () => {
    expect(isMonthlyOutflow([-1_000_000, 8_000, 8_000, 8_000])).toBe(false);
    expect(isMonthlyOutflow([-1_000_000, -8_000, -8_000])).toBe(true);
    expect(isMonthlyOutflow([-1_000_000, 0, 0])).toBe(false);
  });

  it("cards that pay out every month (apartment, home loan, car) stay funding sources for a new FD or SIP", () => {
    for (const id of ["apartment", "home-loan", "car", "under-construction"]) {
      const ws = addInstance(addInstance(base(), id), "fd");
      expect(ws.instances[1].links, id).toEqual({ funding: { fromInstanceId: "w1", exportKey: "monthlyNet" } });
    }
  });

  it("an FD or SIP is never a funding source, so two investments compare on their own inputs", () => {
    const ws = addInstance(addInstance(base(), "sip"), "fd");
    expect(fundingSourceFor(ws, ws.instances[1])).toBeUndefined();
  });
});
