import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";
import { WorkspaceView } from "./workspace/WorkspaceView";
import { AP_DISCLOSURE_BLOCK, MARKET_RISK_WARNING, ZERODHA_REFERRAL_URL } from "../lib/zerodha-referral";

beforeEach(() => {
  window.history.replaceState(null, "", "/compare-investments/");
});

describe("Zerodha referral", () => {
  it("shows the button on the default FD-vs-SIP workspace, with the sponsored referral URL", () => {
    render(<WorkspaceView />);
    const link = screen.getByRole("link", { name: "Open Zerodha Account" });
    expect(link).toHaveAttribute("href", ZERODHA_REFERRAL_URL);
    expect(link.getAttribute("rel")).toContain("sponsored");
  });

  it("hides the button when the workspace has no securities-exposed calculator", async () => {
    const user = userEvent.setup();
    render(<WorkspaceView />);
    await user.click(screen.getByRole("button", { name: "Remove Mutual Fund SIP" }));
    expect(screen.queryByRole("link", { name: "Open Zerodha Account" })).toBeNull();
  });

  it("keeps the AP disclosure and risk warning verbatim in the site footer on every view", () => {
    for (const path of ["/", "/compare-investments/", "/car-cost-calculator", "/salary-tax-optimizer", "/cash-vs-loan"]) {
      window.history.replaceState(null, "", path);
      const { unmount } = render(<App />);
      const foot = within(screen.getByTestId("site-foot"));
      expect(foot.getByText(AP_DISCLOSURE_BLOCK)).toBeInTheDocument();
      expect(foot.getByText(MARKET_RISK_WARNING)).toBeInTheDocument();
      expect(foot.getByText(/Authorised Person of Zerodha Broking Ltd\./)).toBeInTheDocument();
      unmount();
    }
  });

  it("uses no prohibited promotional words in the referral copy", () => {
    window.history.replaceState(null, "", "/");
    render(<App />);
    const text = screen.getByTestId("site-foot").textContent ?? "";
    expect(text).not.toMatch(/\b(best|lowest|cheapest|free|cashback|bonus|guaranteed|no\. ?1)\b/i);
  });
});
