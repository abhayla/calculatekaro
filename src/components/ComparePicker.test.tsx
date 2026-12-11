import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ComparePicker } from "./ComparePicker";
import { parseWorkspace } from "../calculators/core/workspace";

describe("ComparePicker", () => {
  it("keeps Continue disabled until something is ticked, then opens the workspace with the ticked calculators", async () => {
    const opened: string[] = [];
    render(<ComparePicker onOpen={(id) => opened.push(id)} />);
    const go = screen.getByRole("button", { name: /continue/i });
    expect(go).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /Car Buy/i }));
    await userEvent.click(screen.getByRole("checkbox", { name: /Fixed Deposit/i }));
    await userEvent.click(screen.getByRole("button", { name: /continue with 2/i }));
    expect(opened).toEqual(["workspace"]);
    const state = parseWorkspace(window.location.hash.slice(3));
    expect(state?.instances.map((i) => i.calculatorId)).toEqual(["car", "fd"]);
  });
});
