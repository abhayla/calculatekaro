/**
 * Tax facts used by the apartment calculator (new regime, FY 2026-27 planning grade, not tax advice).
 * Kept in ONE place so a regime or rate change touches this file only.
 */

/** Health and education cess on income tax (s.2(11) Finance Act cess). */
export const CESS = 0.04;

/** Let-out house property: 30% standard deduction on net annual value (Income-tax Act s.24(a)). */
export const HOUSE_PROPERTY_STD_DEDUCTION = 0.3;

/**
 * Loss from house property set off against other income: ₹0 in the new regime
 * (s.115BAC), and carry-forward is not modelled, so a loss is simply lost.
 */
export const HOUSE_PROPERTY_LOSS_SETOFF_LIMIT = 0;

/** Pre-possession interest is deductible in five equal yearly parts starting the year of possession (s.24(b)). */
export const PRE_CONSTRUCTION_INTEREST_YEARS = 5;

/** Long-term capital gains on a flat held over 24 months: 12.5%, no indexation, sale on/after 23-Jul-2024 (s.112). */
export const PROPERTY_LTCG_PCT = 12.5;
