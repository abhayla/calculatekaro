/**
 * The ONE place the site's tax year lives. From 1-Apr-2026 the Income-tax Act 2025 replaces
 * "financial year / assessment year" with a single "tax year"; every label, title and
 * disclaimer reads these constants, so rolling to the next year is a one-line change here
 * plus `src/lib/seo-routes.json` and `index.html` (static files; guarded by tax-year.test.ts).
 * Source: https://cleartax.in/c/changes-from-income-tax-april-2026
 */
export const TAX_YEAR = "2026-27";
export const TAX_YEAR_LABEL = `Tax Year ${TAX_YEAR}`;
export const TAX_YEAR_CONTEXT = `India · ${TAX_YEAR_LABEL}`;
