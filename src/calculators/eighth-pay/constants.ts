/** Facts the 8th Pay Commission page states as of a date. Each one has its source and the day it was read. */

/** Shown on the page as "Rates as of". Read 2026-12-23. */
export const ESTIMATE_AS_OF = "23 Dec 2026";

/**
 * The Commission's 18-month deadline runs from its constitution on 3 Nov 2025, so its report is due about 3 May 2027.
 * Source: https://www.psuconnect.in/news/8th-pay-commission-latest-update-december-2026-when-will-the-report-come-and-salary-hike-begin/68928
 * and https://businesstoday.in/personal-finance/story/8th-pay-commission-18-month-deadline-ends-in-may-2027-what-happens-next-549222-2026-08-14 (read 2026-12-23).
 */
export const REVIEW_BY_ISO = "2027-05-03";
export const REVIEW_BY_TEXT = "3 May 2027";

/**
 * Expected effective date of the 8th Pay (not notified). Source: same psuconnect page, read 2026-12-23: "1 January 2026 is a stated expectation".
 */
export const DEFAULT_APPLIES_FROM = "2026-01-01";

/** Reported in the news: DA 63% from 1 July 2026, Department of Expenditure memorandum of 29 Oct 2026. https://www.gconnect.in/top-stories/da-increased-to-63-percent-july-2026.html (read 2026-12-23). */
export const DEFAULT_DA_PCT = 63;

/**
 * Widely quoted estimate: JPMorgan and Axis Bank repeat the 2016 real rise of about 14.3% over 60% DA, which gives 1.83.
 * Source: https://8thpc.in/8th-pay-commission-fitment-factor-estimates-explained/ (page dated 2026-12-16; a blog, secondhand). Nothing is announced.
 */
export const DEFAULT_FITMENT = 1.83;

/** Guess for when the new pay reaches the bank: after the report (May 2027) and the government's decision; see docs/calc-evidence/eighth-pay/research.md. */
export const DEFAULT_PAID_FROM = "2028-01-01";

/** A difference between the new pay and the pay now smaller than this (₹) counts as no change. */
export const SAME_PAY_TOLERANCE_RUPEES = 0.5;

/** More months of arrears than this earns a warning (the dates were probably mistyped). */
export const LONG_ARREARS_MONTHS = 120;
