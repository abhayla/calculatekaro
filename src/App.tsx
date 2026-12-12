import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Nav } from "./components/Nav";
import { HomeGrid } from "./components/HomeGrid";
import { CarCalculator } from "./components/CarCalculator";
import { CtcCalculator } from "./components/CtcCalculator";
import { CashLoanCalculator } from "./components/CashLoanCalculator";
import { NotFound } from "./components/NotFound";
import { NOT_FOUND_VIEW, pathForView, viewForPath } from "./lib/seo-routes";
import { WorkspaceView } from "./components/workspace/WorkspaceView";
import { SiteFooter } from "./components/SiteFooter";
import { useSeoHead } from "./hooks/useSeoHead";
import { getCalculator } from "./calculators/core/registry";

type Navigate = (view: string) => void;

/**
 * Hand-built pages that still serve a calculator's own URL. Each is replaced by the
 * calculator's registry page when its rich results move into the module
 * (docs/plug-and-play/MIGRATION.md); until then the id maps here first.
 */
const LEGACY_PAGES: Record<string, (navigate: Navigate) => ReactNode> = {
  car: (navigate) => <CarCalculator onNavigate={navigate} />,
  salary: (navigate) => <CtcCalculator onNavigate={navigate} />,
  "cash-loan": (navigate) => <CashLoanCalculator onNavigate={navigate} />,
};

function pageFor(view: string, navigate: Navigate): ReactNode {
  if (view === "home") return <HomeGrid onOpen={navigate} />;
  if (view === "workspace") return <WorkspaceView onNavigate={navigate} />;
  if (LEGACY_PAGES[view]) return LEGACY_PAGES[view](navigate);
  // Any registered calculator gets its own page with no code here: the Workspace opened with it alone.
  if (getCalculator(view)) return <WorkspaceView key={view} calculatorId={view} onNavigate={navigate} />;
  return <NotFound onNavigate={navigate} />;
}

/** Thin path-based router: every view maps to its own indexable URL through the route
 *  records (`seo-routes.json` + each calculator folder's `seo.json`). The view id is the
 *  catalogue id, so the menu, the home list and breadcrumbs all go through `navigate`,
 *  which pushes the slug. `popstate` keeps the view in sync with back/forward and
 *  `useSeoHead` swaps per-page metadata. One shell renders the footer on every view. */
export function App() {
  const [view, setView] = useState<string>(() => viewForPath(window.location.pathname));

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

  return (
    <div className="shell">
      <Nav current={view === NOT_FOUND_VIEW ? "home" : view} onNavigate={navigate} />
      {pageFor(view, navigate)}
      <SiteFooter />
    </div>
  );
}
