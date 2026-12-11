import { ZERODHA_REFERRAL_LABEL, ZERODHA_REFERRAL_URL } from "../lib/zerodha-referral";

/** Standalone referral button. All declarations live in SiteFooter by design (see docs/zerodha-referral/DESIGN.md). */
export function ZerodhaReferralButton() {
  return (
    <div className="zref">
      <a
        className="zref-btn"
        href={ZERODHA_REFERRAL_URL}
        target="_blank"
        rel="sponsored noopener noreferrer"
        data-track="zerodha-referral"
        data-section="results"
      >
        {ZERODHA_REFERRAL_LABEL}
      </a>
    </div>
  );
}
