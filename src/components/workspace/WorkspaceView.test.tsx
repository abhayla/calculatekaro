import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkspaceView } from "./WorkspaceView";

beforeEach(() => {
  window.history.replaceState(null, "", "/compare-investments/");
});

describe("WorkspaceView", () => {
  it("opens with FD and SIP compared on the default path, with a winner per metric", () => {
    render(<WorkspaceView />);
    const table = screen.getByRole("table", { name: "Summary metrics comparison" });
    expect(within(table).getByText("XIRR")).toBeInTheDocument();
    expect(within(table).getAllByText(/★ best/).length).toBeGreaterThanOrEqual(5);
    const xirrCells = table.querySelectorAll('td[data-metric="xirrPct"]');
    expect(xirrCells).toHaveLength(2);
    const values = [...xirrCells].map((c) => parseFloat(c.textContent!));
    expect(values.every((v) => v > 3 && v < 20)).toBe(true);
  });

  it("generates the form from the schema and recomputes when an input changes", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const fd = screen.getByRole("article", { name: "Fixed Deposit" });
    const rate = within(fd).getByLabelText("Interest rate");
    const before = document.querySelector('td[data-metric="moneyReceived"]')!.textContent;
    await user.clear(rate);
    await user.type(rate, "9");
    expect(document.querySelector('td[data-metric="moneyReceived"]')!.textContent).not.toBe(before);
  });

  it("adds the same calculator twice, removes one, and caps at five", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const picker = within(screen.getByRole("region", { name: "Add calculator" }));
    await user.click(picker.getByRole("button", { name: /Fixed Deposit/ }));
    expect(screen.getByRole("article", { name: "Fixed Deposit #2" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Fixed Deposit #2" }));
    expect(screen.queryByRole("article", { name: "Fixed Deposit #2" })).toBeNull();
    for (let i = 0; i < 3; i++) await user.click(picker.getByRole("button", { name: /Mutual Fund SIP/ }));
    expect(picker.getByRole("button", { name: /Mutual Fund SIP/ })).toBeDisabled();
  });

  it("keeps results before tax and adds after-tax rows only when 'Show tax impact' is switched on", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const table = screen.getByRole("table", { name: "Summary metrics comparison" });
    expect(within(table).queryByText(/after tax/i)).toBeNull();
    await user.click(screen.getByLabelText(/Show tax impact/));
    expect(within(table).getByText("Net gain after tax (estimate)")).toBeInTheDocument();
    expect(window.location.hash.length).toBeGreaterThan(3);
  });

  it("shows the apartment result page (verdict, stress cases, checklist) and the rent guarantee is off by default", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const picker = within(screen.getByRole("region", { name: "Add calculator" }));
    await user.click(picker.getByRole("button", { name: /Pre-leased apartment/ }));
    const results = screen.getByRole("region", { name: "Pre-leased apartment results" });
    expect(within(results).getByText("The short answer")).toBeInTheDocument();
    expect(within(results).getByText(/no builder guarantee is assumed/)).toBeInTheDocument();
    expect(within(results).getByRole("table", { name: "Stress cases" })).toBeInTheDocument();
    expect(within(results).getByText(/Check before you pay/)).toBeInTheDocument();
    const apt = screen.getByRole("article", { name: "Pre-leased apartment" });
    const guarantee = within(apt).getByLabelText("Builder guarantees the rent") as HTMLInputElement;
    expect(guarantee.checked).toBe(false);
    await user.click(guarantee);
    expect(within(results).getByText(/builder guarantee of ₹20,000 a month/)).toBeInTheDocument();
    expect(within(results).getByText("Builder stops paying in month 12")).toBeInTheDocument();
  });

  it("restores a shared workspace from the URL hash", async () => {
    const first = render(<WorkspaceView />);
    const hash = window.location.hash;
    expect(hash.startsWith("#w=")).toBe(true);
    first.unmount();
    window.history.replaceState(null, "", `/compare-investments/${hash}`);
    render(<WorkspaceView />);
    expect(screen.getByRole("article", { name: "Mutual Fund SIP" })).toBeInTheDocument();
  });

  it("shows a field error instead of crashing on invalid input", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const fd = screen.getByRole("article", { name: "Fixed Deposit" });
    const rate = within(fd).getByLabelText("Interest rate");
    await user.clear(rate);
    await user.type(rate, "99");
    expect(within(fd).getByRole("alert")).toHaveTextContent(/at most 20/);
    expect(screen.getByRole("article", { name: "Mutual Fund SIP" })).toBeInTheDocument();
  });
});
