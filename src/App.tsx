import { useCallback, useEffect, useState } from "react";
import { Nav } from "./components/Nav";
import { HomeGrid } from "./components/HomeGrid";
import { CarCalculator } from "./components/CarCalculator";
import { CtcCalculator } from "./components/CtcCalculator";
import { CashLoanCalculator } from "./components/CashLoanCalculator";
import { pathForView, viewForPath } from "./lib/seo-routes";
import { WorkspaceView } from "./components/workspace/WorkspaceView";
import { SiteFooter } from "./components/SiteFooter";
import { useSeoHead } from "./hooks/useSeoHead";

/** Thin path-based router: each view maps to its own indexable URL via the
 *  `seo-routes.json` SSOT ("/" → home, "/car-cost-calculator" → car,
 *  "/salary-tax-optimizer" → salary, "/cash-vs-loan" → cash-loan). The view id
 *  matches the calculators.ts registry id so the Nav mega-dropdown, HomeGrid
 *  cards and each calculator's breadcrumb all navigate through the same
 *  `navigate`, which pushes the slug and updates the view. `popstate` keeps the
 *  view in sync with browser back/forward. `useSeoHead` swaps per-page metadata
 *  on each navigation. */
export function App() {
  const [view, setView] = useState<string>(() =>
    viewForPath(window.location.pathname),
  );

  useSeoHead(view);

  const navigate = useCallback((next: string) => {
    setView(next);
    const path = pathForView(next);
    if (window.location.pathname !== path) {
      window.history.pushState({ view: next }, "", path);
    }
  }, []);

  useEffect(() => {
    const onPop = () => setView(viewForPath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  if (view === "home") {
    return (
      <div className="shell">
        <Nav current="home" onNavigate={navigate} />
        <HomeGrid onOpen={navigate} />
        <SiteFooter />
      </div>
    );
  }

  if (view === "workspace") {
    return (
      <div className="shell">
        <Nav current="workspace" onNavigate={navigate} />
        <WorkspaceView />
        <SiteFooter />
      </div>
    );
  }

  if (view === "salary") {
    return (
      <div className="shell">
        <Nav current="salary" onNavigate={navigate} />
        <CtcCalculator onNavigate={navigate} />
        <SiteFooter />
      </div>
    );
  }

  if (view === "cash-loan") {
    return (
      <div className="shell">
        <Nav current="cash-loan" onNavigate={navigate} />
        <CashLoanCalculator onNavigate={navigate} />
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="shell">
      <Nav current="car" onNavigate={navigate} />
      <CarCalculator onNavigate={navigate} />
      <SiteFooter />
    </div>
  );
}
