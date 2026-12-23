/** Government small-savings interest rates, one flat entry per scheme (PPF and Sukanya Samriddhi).
 * The rate is reset every quarter by a Ministry of Finance memo; `checkedOn` is the day the source was last read, and the
 * daily rules check (scripts/rules-check.mjs) opens an issue when it is older than 90 days. */
export interface SmallSavingsRate {
  id: string;
  name: string;
  /** Percent a year, compounded yearly (credited each 31 March). */
  ratePct: number;
  /** The government quarter this rate applies to, as the page words it. */
  quarter: string;
  /** Name and date of the notice, as the page words it. */
  notice: string;
  source: string;
  quote: string;
  /** ISO date the source was last read. */
  checkedOn: string;
}

export const SMALL_SAVINGS_RATES: SmallSavingsRate[] = [
  {
    id: "ppf",
    name: "Public Provident Fund",
    ratePct: 7.1,
    quarter: "October to December 2026",
    notice: "Ministry of Finance memo of 30 Sep 2026",
    source: "https://igecorner.com/small-savings-schemes-interest-rates-from-october-2026-to-december-2026/",
    quote: "Public Provident Fund Scheme 7.1 (rates for 1 October to 31 December 2026 unchanged from the second quarter; Office Memorandum F.No.1/4/2019-NS dated 30.09.2026)",
    checkedOn: "2026-12-23",
  },
  {
    id: "sukanya",
    name: "Sukanya Samriddhi Account",
    ratePct: 8.2,
    quarter: "October to December 2026",
    notice: "Ministry of Finance memo of 30 Sep 2026",
    source: "https://igecorner.com/small-savings-schemes-interest-rates-from-october-2026-to-december-2026/",
    quote: "Sukanya Samriddhi Account Scheme 8.2 (rates for 1 October to 31 December 2026 unchanged from the second quarter; Office Memorandum F.No.1/4/2019-NS dated 30.09.2026)",
    checkedOn: "2026-12-23",
  },
];

export function smallSavingsRate(id: string): SmallSavingsRate {
  const entry = SMALL_SAVINGS_RATES.find((e) => e.id === id);
  if (!entry) throw new Error(`[small-savings-constants.smallSavingsRate] no rate for "${id}"`);
  return entry;
}
