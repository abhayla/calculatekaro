/** India tax facts shared by calculators (Tax Year 2026-27; equity LTCG confirmed unchanged by Budget 2026:
 * https://www.business-standard.com/budget/news/budget-2026-ltcg-tax-rates-unchanged-for-fy27-fm-sitharaman-126020100424_1.html). Single source of truth. */

/**
 * Equity / equity-MF long-term capital-gains rate (%) and annual exemption (₹), taxed on each withdrawal and on the balance redeemed at the horizon.
 * Source: Budget 2024 (Finance (No.2) Act 2024), s.112A — 12.5% and ₹1.25 lakh, effective transfers
 * on/after 23-Jul-2024. https://www.businesstoday.in/personal-finance/tax/story/budget-2024-income-tax-dept-issues-faqs-on-new-capital-gains-tax-regime-check-details-438651-2024-07-24
 */
export const EQUITY_LTCG_PCT = 12.5;
/**
 * Equity / equity-MF short-term capital-gains rate (%) for units sold within 12 months (s.111A, 20% from 23-Jul-2024).
 * Income-tax Act 2025 s.196 (20% STCG) and s.198 (12.5% LTCG above ₹1.25 lakh), Income Tax Department:
 * https://www.incometaxindia.gov.in/w/determination-of-tax-in-certain-special-cases
 * SWP gain-only / FIFO treatment: https://www.dspim.com/knowledge-hub/personal-finance-guide/capital-gains-filing-in-india-what-to-report-where-and-how/how-swp-is-taxed-in-mutual-funds
 */
export const EQUITY_STCG_PCT = 20;
/** Units held longer than this many months are long-term for equity funds. */
export const EQUITY_LONG_TERM_MONTHS = 12;
export const EQUITY_EXEMPT = 125_000;

/**
 * TDS on bank FD interest (s.194A): 10% once a depositor's interest from one bank exceeds ₹50,000
 * per financial year (non-senior; raised from ₹40,000 by Budget 2025, effective 1-Apr-2025). Carried over unchanged for Tax Year 2026-27 as section 393(1) of the
 * Income-tax Act 2025: https://taxguru.in/income-tax/tds-rates-thresholds-fy-2026-27-effective-01-04-2026-income-tax-act-2025.html
 * Seniors (60+) have a ₹1 lakh threshold, not modelled. https://www.business-standard.com/amp/budget/news/fixed-depositors-your-tds-limit-hiked-to-rs-50-000-rs-1-lakh-for-seniors-125020101255_1.html
 */
export const FD_TDS_PCT = 10;
export const FD_TDS_THRESHOLD = 50_000;
