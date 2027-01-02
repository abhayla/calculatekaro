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
  // January to March 2027, read 1 Jan 2027. `source` is a third-party copy of the memo's text: it has no rate table and says
  // the third-quarter rates stay, so 7.1% is the third-quarter figure, also reported by Business Today:
  // https://www.businesstoday.in/personal-finance/story/ppf-at-7-1-scss-and-sukanya-samriddhi-at-8-2-govt-keeps-small-savings-rates-unchanged-for-q4-576697-2026-12-31
  // The official scan (dea.gov.in/files/budget_division_documents/Revision_of_interest_rates_for_Small_Savings_Schemes_for_Q4_2026-27.pdf)
  // has no text layer and was not read.
  {
    id: "ppf",
    name: "Public Provident Fund",
    ratePct: 7.1,
    quarter: "January to March 2027",
    notice: "Ministry of Finance memo of 31 Dec 2026",
    source: "https://www.potoolsblog.in/2027/01/revision-of-interest-rates-for-small.html",
    quote: "Rates for 1 January to 31 March 2027 remain unchanged from the third quarter (Office Memorandum F.No.1/4/2019-NS dated 31.12.2026)",
    checkedOn: "2027-01-01",
  },
  // January to March 2027, read 1 Jan 2027. Same sources as the PPF entry above: 8.2% is the third-quarter figure, which the
  // memo copy says stays, and Business Today (31 Dec 2026) reports it. The official scan was not read.
  {
    id: "sukanya",
    name: "Sukanya Samriddhi Account",
    ratePct: 8.2,
    quarter: "January to March 2027",
    notice: "Ministry of Finance memo of 31 Dec 2026",
    source: "https://www.potoolsblog.in/2027/01/revision-of-interest-rates-for-small.html",
    quote: "Rates for 1 January to 31 March 2027 remain unchanged from the third quarter (Office Memorandum F.No.1/4/2019-NS dated 31.12.2026)",
    checkedOn: "2027-01-01",
  },
];

export function smallSavingsRate(id: string): SmallSavingsRate {
  const entry = SMALL_SAVINGS_RATES.find((e) => e.id === id);
  if (!entry) throw new Error(`[small-savings-constants.smallSavingsRate] no rate for "${id}"`);
  return entry;
}
