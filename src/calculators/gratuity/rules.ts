/**
 * Gratuity rules, as of 23 Dec 2026. Sources: Ministry of Labour FAQs on the labour codes (in force 21 Nov 2025),
 * Code on Social Security 2020 section 53, Income-tax Act 2025 section 19. Details: docs/calc-evidence/gratuity/research.md.
 */

/** Legal maximum gratuity (₹), "currently ₹20 lakhs" per the Labour ministry FAQ; also the tax-free limit (CBDT S.O. 1213(E), 8 Mar 2019). */
export const GRATUITY_CAP = 2_000_000;
/** Service (months) needed for a permanent employee, and for a fixed-term employee under the Code on Social Security. */
export const MIN_SERVICE_MONTHS_PERMANENT = 60;
export const MIN_SERVICE_MONTHS_FIXED_TERM = 12;
/** 15 days' wages per completed year of service, over days in the month: 26 when the Act covers the employer, 30 otherwise. */
export const DAYS_PER_YEAR_OF_SERVICE = 15;
export const DIVISOR_COVERED = 26;
export const DIVISOR_NOT_COVERED = 30;
/** Under the labour codes, wages are at least this share of total pay. */
export const MIN_WAGE_SHARE_OF_PAY = 0.5;
/** A part year counts as a full year only above this many months (covered employers). */
export const PART_YEAR_ROUNDING_MONTHS = 6;
export const MONTHS_PER_YEAR = 12;
/** A formula amount above the cap by no more than this (₹) is treated as equal to it. */
export const CAP_TOLERANCE_RUPEES = 0.005;
export const RATES_AS_OF = "23 Dec 2026";
