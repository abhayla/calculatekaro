/** GST on financial services, the rule behind the No-cost EMI numbers.
 * `checkedOn` is the day the sources were last read; the daily rules check (scripts/rules-check.mjs) opens an issue when it is older than 90 days. */
export interface GstRule {
  id: string;
  /** Percent charged on the bank's interest on a card EMI and on its processing fee. */
  ratePct: number;
  /** Notification, heading and circular the rate and the "interest on credit cards is taxed" reading rest on, as the page words them. */
  notes: string;
  sources: string[];
  quote: string;
  /** ISO date the sources were last read. */
  checkedOn: string;
}

export const GST_FINANCIAL_SERVICES: GstRule = {
  id: "gst-financial-services",
  ratePct: 18,
  notes: "Notification 11/2017-Central Tax (Rate), heading 9971, and Circular 218/12/2024-GST on credit-card interest",
  sources: [
    "https://gstcouncil.gov.in/sites/default/files/2024-02/11-rate_notification-cgst-01.04.2019.pdf",
    "https://gstcouncil.gov.in/sites/default/files/2024-09/circular-no-218-12-2024.pdf",
  ],
  quote: "Other financial and related services: CGST 9% plus SGST 9% (18% in all); interest in credit card services is not covered by the exemption for interest on loans, and the processing fee is taxable (Circular 218/12/2024-GST, 26 June 2024)",
  checkedOn: "2026-12-23",
};
