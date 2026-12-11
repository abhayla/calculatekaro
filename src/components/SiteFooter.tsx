import {
  AP_DISCLOSURE_BLOCK,
  MARKET_RISK_WARNING,
  REFERRAL_NOTE,
  ZERODHA_REFERRAL_LABEL,
  ZERODHA_REFERRAL_URL,
} from "../lib/zerodha-referral";

/** Site-wide regulatory footer: rendered on every view so the AP disclosure is always present. */
export function SiteFooter() {
  return (
    <footer className="site-foot" data-testid="site-foot">
      <p className="site-foot-block">{AP_DISCLOSURE_BLOCK}</p>
      <p>{MARKET_RISK_WARNING}</p>
      <p>
        <a href={ZERODHA_REFERRAL_URL} target="_blank" rel="sponsored noopener noreferrer" data-track="zerodha-referral" data-section="footer">
          {ZERODHA_REFERRAL_LABEL}
        </a>{" "}
        {REFERRAL_NOTE}
      </p>
    </footer>
  );
}
