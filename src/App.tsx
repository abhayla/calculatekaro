import { useState } from "react";
import { Nav } from "./components/Nav";
import { HomeGrid } from "./components/HomeGrid";
import { CarCalculator } from "./components/CarCalculator";
import { CtcCalculator } from "./components/CtcCalculator";
import { CashLoanCalculator } from "./components/CashLoanCalculator";

/** Thin view router: "home" → HomeGrid, "car" → CarCalculator, "salary" →
 *  CtcCalculator, "cash-loan" → CashLoanCalculator. The view id matches the
 *  calculators.ts registry id so the Nav
 *  mega-dropdown, HomeGrid cards and each calculator's breadcrumb all navigate
 *  through the same setView. */
export function App() {
  const [view, setView] = useState<string>("car");

  if (view === "home") {
    return (
      <div className="shell">
        <Nav current="home" onNavigate={setView} />
        <HomeGrid onOpen={setView} />
      </div>
    );
  }

  if (view === "salary") {
    return (
      <div className="shell">
        <Nav current="salary" onNavigate={setView} />
        <CtcCalculator onNavigate={setView} />
      </div>
    );
  }

  if (view === "cash-loan") {
    return (
      <div className="shell">
        <Nav current="cash-loan" onNavigate={setView} />
        <CashLoanCalculator onNavigate={setView} />
      </div>
    );
  }

  return (
    <div className="shell">
      <Nav current="car" onNavigate={setView} />
      <CarCalculator onNavigate={setView} />
    </div>
  );
}
