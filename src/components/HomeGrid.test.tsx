import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { HomeGrid } from "./HomeGrid";
import { listCatalogue } from "../lib/catalogue";
import { parseWorkspace } from "../calculators/core/workspace";

afterEach(() => window.history.pushState({}, "", "/"));

describe("HomeGrid: one list, Open and Compare", () => {
  it("shows every catalogue entry once, with no Soon label and the tax year", () => {
    render(<HomeGrid onOpen={() => {}} />);
    for (const e of listCatalogue()) expect(screen.getAllByText(e.name)).toHaveLength(1);
    expect(screen.queryByText(/soon/i)).toBeNull();
    expect(screen.getByText(/Tax Year 2026-27/)).toBeInTheDocument();
  });

  it("opens a calculator from its card", async () => {
    const opened: string[] = [];
    render(<HomeGrid onOpen={(id) => opened.push(id)} />);
    await userEvent.click(screen.getByRole("button", { name: /Fixed Deposit/ }));
    expect(opened).toEqual(["fd"]);
  });

  it("offers a Compare tick only on comparable entries", () => {
    render(<HomeGrid onOpen={() => {}} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(listCatalogue().filter((e) => e.comparable).length);
    expect(screen.queryByRole("checkbox", { name: /Salary/ })).toBeNull();
  });

  it("needs two ticks, then opens the Workspace with exactly the ticked calculators", async () => {
    const user = userEvent.setup();
    const opened: string[] = [];
    render(<HomeGrid onOpen={(id) => opened.push(id)} />);
    expect(screen.queryByRole("region", { name: "Compare selection" })).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: "Compare Fixed Deposit" }));
    const bar = within(screen.getByRole("region", { name: "Compare selection" }));
    expect(bar.getByRole("button", { name: /Compare/ })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Compare Pre-leased Apartment" }));
    await user.click(bar.getByRole("button", { name: /Compare/ }));
    expect(opened).toEqual(["workspace"]);
    const state = parseWorkspace(window.location.hash.slice("#w=".length));
    expect(state?.instances.map((i) => i.calculatorId)).toEqual(["fd", "apartment"]);
  });
});

describe("a calculator's own page", () => {
  it("opens FD alone on its own URL with the footer, and can go back to the list", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/fd-calculator/");
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Fixed Deposit Calculator" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByTestId("site-foot")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All calculators" }));
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("heading", { level: 1, name: "Compare any two money decisions" })).toBeInTheDocument();
  });

  it("shows a not-found page for an unknown URL", () => {
    window.history.pushState({}, "", "/no-such-page/");
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex");
    expect(document.title).toMatch(/not found/i);
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it("offers a way back: all calculators plus real links to popular calculators and the compare page", () => {
    window.history.pushState({}, "", "/no-such-page/");
    render(<App />);
    expect(screen.getByRole("link", { name: "See all calculators" })).toHaveAttribute("href", "/");
    const popular = within(screen.getByRole("region", { name: "Popular calculators" }));
    const hrefs = popular.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/sip-calculator/", "/fd-calculator/", "/home-loan-emi-calculator/", "/salary-tax-optimizer/", "/compare-investments/"]);
  });
});

describe("HomeGrid: search", () => {
  it("filters the list as the visitor types and says so when nothing matches", async () => {
    const user = userEvent.setup();
    render(<HomeGrid onOpen={() => {}} />);
    const box = screen.getByRole("searchbox", { name: /search calculators/i });
    await user.type(box, "pension");
    expect(screen.getByText("NPS")).toBeInTheDocument();
    expect(screen.queryByText("Fixed Deposit")).toBeNull();
    await user.clear(box);
    await user.type(box, "qqqq");
    expect(screen.getByText(/no calculator matches/i)).toBeInTheDocument();
    await user.clear(box);
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(5);
  });
  it("keeps a ticked calculator ticked while the visitor searches for another", async () => {
    const user = userEvent.setup();
    render(<HomeGrid onOpen={() => {}} />);
    await user.click(screen.getByRole("checkbox", { name: "Compare Fixed Deposit" }));
    await user.type(screen.getByRole("searchbox"), "ppf");
    await user.click(screen.getByRole("checkbox", { name: "Compare PPF" }));
    expect(screen.getByRole("region", { name: "Compare selection" })).toHaveTextContent("2 selected");
  });

  it("offers the ready-made prepay-versus-invest comparison as a link, and hides it while searching", async () => {
    const user = userEvent.setup();
    render(<HomeGrid onOpen={() => {}} />);
    const link = screen.getByRole("link", { name: /Prepay your home loan or invest in a SIP/ }) as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("/prepay-home-loan-vs-sip/");
    await user.type(screen.getByRole("searchbox"), "ppf");
    expect(screen.queryByRole("link", { name: /Prepay your home loan or invest/ })).toBeNull();
  });
});
