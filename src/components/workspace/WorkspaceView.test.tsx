import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkspaceView } from "./WorkspaceView";
import { addInstance, createWorkspace, serializeWorkspace } from "../../calculators/core/workspace";

beforeEach(() => {
  window.history.replaceState(null, "", "/compare-investments/");
});

describe("WorkspaceView", () => {
  it("lists the calculators to add under their category headings, not as one flat wall", () => {
    render(<WorkspaceView />);
    const picker = document.querySelector(".ws-picker")!;
    const headings = [...picker.querySelectorAll("h3")].map((h) => h.textContent);
    expect(headings).toEqual(expect.arrayContaining(["Investing", "Loans"]));
    expect(picker.querySelectorAll("h3 + .ws-picker-row button").length).toBe(picker.querySelectorAll("button").length);
    expect(picker.textContent).not.toMatch(/Salary/);
  });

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
    await user.click(picker.getByRole("button", { name: /Pre-leased Apartment/ }));
    const results = screen.getByRole("region", { name: "Pre-leased Apartment results" });
    expect(within(results).getByText("The short answer")).toBeInTheDocument();
    expect(within(results).getByText(/No builder guarantee is assumed/)).toBeInTheDocument();
    expect(within(results).getByRole("table", { name: "Stress cases" })).toBeInTheDocument();
    expect(within(results).getByText(/Check before you pay/)).toBeInTheDocument();
    const apt = screen.getByRole("article", { name: "Pre-leased Apartment" });
    const guarantee = within(apt).getByLabelText("Builder guarantees the rent") as HTMLInputElement;
    expect(guarantee.checked).toBe(false);
    await user.click(guarantee);
    expect(within(results).getByText(/guaranteed for 15 years/)).toBeInTheDocument();
    expect(within(results).getByText("Builder stops paying in month 12, rent then halves")).toBeInTheDocument();
  });

  it("keeps the apartment form simple: fixed name, fields only when they apply, no stress-only fields, no figure list under the inputs, chart in the results", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    const picker = within(screen.getByRole("region", { name: "Add calculator" }));
    await user.click(picker.getByRole("button", { name: /Pre-leased Apartment/ }));
    const apt = within(screen.getByRole("article", { name: "Pre-leased Apartment" }));
    expect(apt.queryByRole("textbox", { name: /Name for/ })).toBeNull();
    expect(apt.queryByLabelText("Rent starts")).toBeNull();
    expect(apt.queryByLabelText("Guarantee lasts")).toBeNull();
    expect(apt.queryByLabelText("Possession delay")).toBeNull();
    expect(apt.queryByLabelText(/GST/)).toBeNull();
    await user.click(apt.getByLabelText("Builder guarantees the rent"));
    expect(apt.getByLabelText("Rent starts")).toBeInTheDocument();
    expect(apt.getByLabelText("Guarantee lasts")).toBeInTheDocument();
    await user.selectOptions(apt.getByLabelText("How you pay"), "cash");
    expect(apt.queryByLabelText("Loan amount")).toBeNull();
    expect(screen.getByRole("article", { name: "Pre-leased Apartment" }).querySelector(".ws-breakdown")).toBeNull();
    const results = screen.getByRole("region", { name: "Pre-leased Apartment results" });
    expect(results.querySelector("figure")).not.toBeNull();
    expect(screen.getByRole("region", { name: "Comparison" }).querySelector("figure")).toBeNull();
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

  it("a standalone tool's own page (Salary) is just its form and result; the Workspace picker never offers it", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/salary-tax-optimizer/");
    const { unmount } = render(<WorkspaceView calculatorId="salary" />);
    expect(screen.getByRole("heading", { level: 1, name: "Salary Take-home Calculator" })).toBeInTheDocument();
    expect(screen.getByTestId("salary-headline")).toHaveTextContent("In hand: ₹1.18L a month");
    expect(screen.queryByRole("region", { name: "Shared assumptions" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Add calculator" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Comparison" })).toBeNull();
    expect(screen.queryByText("Override shared assumptions")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
    const ctc = screen.getByLabelText("Annual CTC");
    await user.clear(ctc);
    await user.type(ctc, "1200000");
    expect(screen.getByTestId("salary-headline")).toHaveTextContent("In hand: ₹85,396 a month");
    unmount();

    window.history.replaceState(null, "", "/compare-investments/");
    render(<WorkspaceView />);
    const picker = screen.getByRole("region", { name: "Add calculator" });
    expect(within(picker).getByRole("button", { name: /Fixed Deposit/ })).toBeInTheDocument();
    expect(within(picker).queryByRole("button", { name: /Salary/ })).toBeNull();
  });

  it("a hand-made share link cannot bring a standalone tool into the Workspace, where it would fund or outrank investments", () => {
    const state = ["salary", "fd", "sip"].reduce(addInstance, createWorkspace());
    expect(state.instances.find((x) => x.calculatorId === "sip")!.links ?? {}).toEqual({});
    window.history.replaceState(null, "", `/compare-investments/#w=${serializeWorkspace(state)}`);
    render(<WorkspaceView />);
    expect(screen.queryByRole("article", { name: "Salary Take-home" })).toBeNull();
    expect(screen.getByRole("article", { name: "Fixed Deposit" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Mutual Fund SIP" })).toBeInTheDocument();
    expect(screen.queryByText(/needed .* more than this account held/)).toBeNull();
  });

  it("shows the default for every input a shared link leaves out, so the form matches the result", () => {
    const base = addInstance(createWorkspace(new Date("2026-04-01")), "under-construction");
    const partial = { ...base, instances: base.instances.map((i) => ({ ...i, inputs: { stampDuty: 600000 } })) };
    window.history.replaceState(null, "", `/under-construction-home-calculator/#w=${serializeWorkspace(partial)}`);
    render(<WorkspaceView />);
    const card = screen.getByRole("article", { name: /Under-construction Home/ });
    expect((within(card).getByLabelText(/Flat price/) as HTMLInputElement).value).not.toBe("");
    expect((within(card).getByLabelText(/Upfront/i) as HTMLInputElement).value).not.toBe("");
  });

  it("shows n/a, not 0.00%, for the rate of return of a purchase that pays money out only", () => {
    const ws = ["fd", "under-construction"].reduce(addInstance, createWorkspace(new Date("2026-04-01")));
    window.history.replaceState(null, "", `/compare-investments/#w=${serializeWorkspace(ws)}`);
    render(<WorkspaceView />);
    const cells = [...document.querySelectorAll('td[data-metric="xirrPct"]')].map((c) => c.textContent);
    expect(cells).toContain("n/a");
    expect(cells.some((c) => c === "0.00%")).toBe(false);
  });

  it("an optional number opens blank, counts a sale only once typed, and goes back to no sale when cleared", async () => {
    const user = userEvent.setup();
    const ws = addInstance(createWorkspace(new Date("2026-04-01")), "under-construction");
    window.history.replaceState(null, "", `/under-construction-home-calculator/#w=${serializeWorkspace(ws)}`);
    render(<WorkspaceView />);
    const card = screen.getByRole("article", { name: /Under-construction Home/ });
    const growth = within(card).getByLabelText(/Expected yearly price growth/) as HTMLInputElement;
    expect(growth.value).toBe("");
    const xirr = () => document.querySelector('td[data-metric="xirrPct"]')?.textContent ?? null;
    // No sale, so no return exists: the row is left out rather than showing n/a on every card.
    expect(xirr()).toBeNull();
    await user.type(growth, "6");
    expect(xirr()).toMatch(/^-?\d+\.\d+%$/);
    await user.clear(growth);
    expect(growth.value).toBe("");
    expect(xirr()).toBeNull();
  });

  it("shows whose cashflow an FD is funded from and lets the user switch to its own inputs and back", async () => {
    const user = userEvent.setup();
    const state = addInstance(addInstance(createWorkspace(), "home-loan"), "fd");
    window.history.replaceState(null, "", `/compare-investments/#w=${serializeWorkspace(state)}`);
    render(<WorkspaceView />);
    const fd = screen.getByRole("article", { name: "Fixed Deposit" });
    expect(within(fd).getByTestId("funding-linked")).toHaveTextContent("Funded from Home Loan");
    await user.click(within(fd).getByRole("button", { name: "Use its own inputs for Fixed Deposit" }));
    expect(within(fd).queryByTestId("funding-linked")).toBeNull();
    expect(within(fd).getByRole("button", { name: "Fund Fixed Deposit from Home Loan" })).toBeInTheDocument();
    await user.click(within(fd).getByRole("button", { name: "Fund Fixed Deposit from Home Loan" }));
    expect(within(fd).getByTestId("funding-linked")).toBeInTheDocument();
  });

  it("offers no funding control when no card pays out every month (FD next to SIP)", () => {
    render(<WorkspaceView />);
    expect(screen.queryByTestId("funding-linked")).toBeNull();
    expect(screen.queryByTestId("funding-unlinked")).toBeNull();
  });

  it("on a calculator's own page the answer comes right after the form, before shared assumptions and the picker", () => {
    window.history.replaceState(null, "", "/home-loan-emi-calculator/");
    render(<WorkspaceView calculatorId="home-loan" />);
    const results = screen.getByRole("region", { name: /results/ });
    const assumptions = screen.getByRole("region", { name: "Shared assumptions" });
    const picker = screen.getByRole("region", { name: "Add calculator" });
    expect(results.compareDocumentPosition(assumptions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(results.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("on an own page the years box sits with the inputs, once, and drives the result; the Compare page keeps it in Shared assumptions", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/car-cost-calculator/");
    const { unmount } = render(<WorkspaceView calculatorId="car" />);
    const years = screen.getAllByRole("spinbutton", { name: "Years to look ahead" });
    expect(years).toHaveLength(1);
    expect(screen.getByRole("spinbutton", { name: "Years to look ahead" })).toBeInTheDocument();
    const assumptions = screen.getByRole("region", { name: "Shared assumptions" });
    expect(within(assumptions).queryByRole("spinbutton", { name: "Years to look ahead" })).toBeNull();
    const card = screen.getByRole("region", { name: "Years to look ahead" });
    expect(card.compareDocumentPosition(screen.getByRole("article", { name: "Car Buy" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const box = screen.getByRole("spinbutton", { name: "Years to look ahead" });
    const before = screen.getByRole("region", { name: /results/ }).textContent;
    await user.clear(box);
    await user.type(box, "5");
    expect(screen.getByRole("region", { name: /results/ }).textContent).not.toBe(before);
    unmount();

    window.history.replaceState(null, "", "/compare-investments/");
    render(<WorkspaceView />);
    const inAssumptions = within(screen.getByRole("region", { name: "Shared assumptions" }));
    expect(inAssumptions.getByRole("spinbutton", { name: "Years to look ahead" })).toBeInTheDocument();
  });

  it("shows a bottom answer bar only while the headline is scrolled out of view", async () => {
    let notify: (visible: boolean) => void = () => {};
    class FakeObserver {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { notify = (v) => cb([{ isIntersecting: v }]); }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    window.history.replaceState(null, "", "/home-loan-emi-calculator/");
    render(<WorkspaceView calculatorId="home-loan" />);
    const headline = document.querySelector(".ws-results .rv-headline")!.textContent;
    expect(screen.queryByTestId("answer-bar")).toBeNull();
    act(() => notify(false));
    expect(screen.getByTestId("answer-bar")).toHaveTextContent(headline!);
    act(() => notify(true));
    expect(screen.queryByTestId("answer-bar")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("the answer bar for a calculator with no headline says it in plain words: 'After 10 years you have ₹…'", () => {
    let notify: (visible: boolean) => void = () => {};
    class FakeObserver {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { notify = (v) => cb([{ isIntersecting: v }]); }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    window.history.replaceState(null, "", "/sip-calculator/");
    render(<WorkspaceView calculatorId="sip" />);
    act(() => notify(false));
    const bar = screen.getByTestId("answer-bar");
    expect(bar).toHaveTextContent(/^After 10 years you have ₹56,00,897$/);
    expect(bar.textContent).not.toMatch(/horizon/i);
    vi.unstubAllGlobals();
  });

  it("a calculator whose 'value at horizon' is not its answer (credit card) gets no fallback bar", () => {
    let fired = false;
    class FakeObserver {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { fired = true; cb([{ isIntersecting: false }]); }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    window.history.replaceState(null, "", "/credit-card-interest-calculator/");
    render(<WorkspaceView calculatorId="credit-card" />);
    expect(fired).toBe(false);
    expect(screen.queryByTestId("answer-bar")).toBeNull();
    vi.unstubAllGlobals();
  });

  describe("a ready-made comparison's own page", () => {
    it("opens with the declared cards filled in, the declared heading, and the page text below the comparison", () => {
      window.history.replaceState(null, "", "/prepay-home-loan-vs-sip/");
      render(<WorkspaceView comparisonView="comparison-prepay-vs-invest" />);
      expect(screen.getByRole("heading", { level: 1, name: /Prepay your home loan or invest in a SIP/ })).toBeInTheDocument();
      expect(screen.getByRole("article", { name: "Prepay the loan" })).toBeInTheDocument();
      expect(screen.getByRole("article", { name: "Invest in a SIP" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { level: 2, name: /Is it better to prepay a home loan or invest in a SIP/ })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Home loan EMI calculator" })).toHaveAttribute("href", "/home-loan-emi-calculator/");
    });

    it("shows the table in plain words with the lead sentence and the tax note, and no gain, XIRR or ₹0 rows", () => {
      window.history.replaceState(null, "", "/prepay-home-loan-vs-sip/");
      render(<WorkspaceView comparisonView="comparison-prepay-vs-invest" />);
      const table = screen.getByRole("table", { name: "Summary metrics comparison" });
      expect(within(table).getByRole("rowheader", { name: "Savings minus loan still owed at the end" })).toBeInTheDocument();
      for (const gone of [/Net gain/, /XIRR/, /Money received/, /Real value/]) expect(within(table).queryByRole("rowheader", { name: gone })).toBeNull();
      expect(screen.getByText(/Invest in a SIP ends ₹3,11,271 ahead of Prepay the loan, before tax\./)).toBeInTheDocument();
      expect(screen.getByText(/All figures are before tax/)).toBeInTheDocument();
    });

    it("offers Send on WhatsApp, titled with the page heading", async () => {
      window.history.replaceState(null, "", "/prepay-home-loan-vs-sip/");
      const open = vi.spyOn(window, "open").mockReturnValue(null);
      render(<WorkspaceView comparisonView="comparison-prepay-vs-invest" />);
      await userEvent.click(screen.getByRole("button", { name: "Send on WhatsApp" }));
      const text = new URL(open.mock.calls[0][0] as string).searchParams.get("text")!;
      expect(text).toMatch(/^Prepay your home loan or invest in a SIP/);
      expect(text).toContain("/prepay-home-loan-vs-sip/");
      open.mockRestore();
    });

    it("a shared #w= link on that address still wins, so saved links and edited numbers survive a reload", () => {
      const own = ["fd", "sip"].reduce(addInstance, createWorkspace());
      window.history.replaceState(null, "", `/prepay-home-loan-vs-sip/#w=${serializeWorkspace(own)}`);
      render(<WorkspaceView comparisonView="comparison-prepay-vs-invest" />);
      expect(screen.getByRole("article", { name: "Fixed Deposit" })).toBeInTheDocument();
      expect(screen.queryByRole("article", { name: "Prepay the loan" })).toBeNull();
    });
  });
});

describe("WhatsApp share", () => {
  it("opens a wa.me link carrying the comparison result and the same-inputs link", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<WorkspaceView />);
    await userEvent.click(screen.getByRole("button", { name: "Send on WhatsApp" }));
    const url = new URL(open.mock.calls[0][0] as string);
    const text = url.searchParams.get("text")!;
    expect(url.origin).toBe("https://wa.me");
    expect(text).toMatch(/^Comparison: .*₹.*after \d+ years/);
    expect(text).toContain("#w=");
    expect(open.mock.calls[0][2]).toContain("noopener");
    open.mockRestore();
  });
});
