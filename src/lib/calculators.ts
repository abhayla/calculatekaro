/**
 * Catalogue of CalculateKaro calculators — drives the home-grid landing and the
 * "Calculators" mega-dropdown. "car" and "salary" are live; the rest are seeded
 * as "soon" so the shell is ready as each calculator ships. Adding a calculator =
 * one entry here (plus its view).
 */

export type CalcCategory = "Vehicle" | "Loans" | "Investing" | "Tax";

export interface CalcEntry {
  id: string;
  name: string;
  icon: string;
  category: CalcCategory;
  blurb: string;
  live: boolean;
}

export const CALCULATORS: CalcEntry[] = [
  { id: "car", name: "Car Buy", icon: "🚗", category: "Vehicle", blurb: "After-tax cost of owning a car by buyer type & financing.", live: true },
  { id: "cash-loan", name: "Cash vs Loan", icon: "💸", category: "Loans", blurb: "Pay cash or take a loan & invest? Opportunity-cost, tax-aware.", live: true },
  { id: "home-loan", name: "Home Loan", icon: "🏠", category: "Loans", blurb: "EMI, prepayment & tax-benefit planner.", live: false },
  { id: "rent-vs-buy", name: "Rent vs Buy", icon: "🔁", category: "Loans", blurb: "Should you rent or buy a home?", live: false },
  { id: "workspace", name: "Compare Workspace", icon: "⚖️", category: "Investing", blurb: "Add FD, SIP and more, then compare them side by side on one horizon.", live: true },
  { id: "salary", name: "Salary & Tax Optimizer", icon: "🧾", category: "Tax", blurb: "Tax-optimal CTC structure + HR memo, old vs new regime, Tax Year 2026-27.", live: true },
  { id: "credit-card", name: "Credit Card", icon: "💳", category: "Loans", blurb: "Interest & minimum-due trap calculator.", live: false },
];

export const CATEGORY_ORDER: CalcCategory[] = ["Vehicle", "Loans", "Investing", "Tax"];
