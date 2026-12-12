import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAX_YEAR, TAX_YEAR_LABEL } from "./tax-year";
import { DEFAULT_INPUTS } from "./car-finance";
import { takeHome } from "../calculators/salary/take-home";
import { carPerquisiteMonthly } from "./derive";
import { carTaxBands } from "../calculators/car";

const STALE = /2025-26|FY\s?25-26|FY2025/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx|json)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

/** Labels and blurbs that reach the screen from plain .ts files. */
function labelFiles(): string[] {
  return ["src/lib/catalogue.ts", ...readdirSync("src/calculators").map((id) => join("src/calculators", id, "index.ts"))].filter((f) => {
    try {
      return statSync(f).isFile();
    } catch {
      return false;
    }
  });
}

describe("tax year", () => {
  it("is Tax Year 2026-27", () => {
    expect(TAX_YEAR).toBe("2026-27");
    expect(TAX_YEAR_LABEL).toBe("Tax Year 2026-27");
  });

  it("no user-facing file still says 2025-26 (every .tsx, seo-routes.json, index.html)", () => {
    const stale = [...sourceFiles("src"), ...labelFiles(), "index.html"].filter((f) => STALE.test(readFileSync(f, "utf8")));
    expect(stale).toEqual([]);
  });

  // Income-tax Rules 2026 (effective 1-Apr-2026): employer car, employer pays running costs —
  // ₹5,000/month up to 1.6L, ₹7,000/month above 1.6L (was ₹1,800 / ₹2,400).
  // https://upstox.com/news/personal-finance/tax/final-income-tax-rules-2026-notified-hra-to-new-vs-old-regime-what-salaried-employees-must-know/article-191015
  it("uses the 2026-27 employer-car perquisite values", () => {
    expect(carPerquisiteMonthly(1462)).toBe(5_000);
    expect(carPerquisiteMonthly(1600)).toBe(5_000);
    expect(carPerquisiteMonthly(1997)).toBe(7_000);
    expect(DEFAULT_INPUTS.perqMonthly).toBe(carTaxBands({}).perqMonthly);
    expect(carTaxBands({ fuel: "diesel", engineBand: "above1600", lengthBand: "over4m" }).perqMonthly).toBe(7_000);
    const base = { ctc: 3_000_000, basicPct: 50, employerNpsPct: 0, carLeaseMonthly: 30_000, pfMode: "basic" as const, gratuityInCtc: true, professionalTax: 2_400 };
    expect(takeHome({ ...base, carAbove1600cc: false }).carPerquisite).toBe(60_000);
    expect(takeHome({ ...base, carAbove1600cc: true }).carPerquisite).toBe(84_000);
  });
});
