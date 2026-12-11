import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getCalculatorView } from "../core/views";
import { addInstance, createWorkspace, effectiveGlobals, runWorkspace, updateInstance } from "../core/workspace";

describe("apartment result view with a funded FD", () => {
  it("shows the FD in the stress table and the month-by-month peer table", () => {
    let state = createWorkspace();
    state = addInstance(state, "apartment");
    state = addInstance(state, "fd");
    const runs = runWorkspace(state);
    const apt = runs.find((r) => r.instance.calculatorId === "apartment")!;
    const View = getCalculatorView("apartment")!;
    const whatIf = (inputs: Record<string, unknown>) =>
      runWorkspace(updateInstance(state, apt.instance.instanceId, { inputs: inputs as never }))
        .filter((x) => x.instance.instanceId !== apt.instance.instanceId && x.result)
        .map((x) => ({ name: x.instance.name, result: x.result! }));
    const peers = runs.filter((r) => r !== apt && r.result).map((r) => ({ name: r.instance.name, result: r.result! }));
    render(<View instanceName="Flat" inputs={apt.instance.inputs} globals={effectiveGlobals(state, apt.instance)} result={apt.result!} peers={peers} showTax={false} whatIf={whatIf as never} />);
    expect(screen.getByRole("table", { name: /same monthly money/i })).toBeTruthy();
  });
});
