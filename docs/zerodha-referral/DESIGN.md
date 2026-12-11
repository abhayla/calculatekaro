# Zerodha referral link: design record (SSOT)

Decided 2026-12-11 with Abhay (Passive Income Financial Solutions Pvt Ltd, Zerodha Authorised Person).

## Scope and acceptance
- "Open Zerodha Account" button (`src/components/ZerodhaReferralButton.tsx`) shows in the Compare Workspace results whenever any valid calculator instance has `manifest.securitiesExposure` (today: SIP). Not shown for FD-only, apartment-only, or the car, salary and cash-vs-loan calculators.
- Trigger is "equity or SIP option present", NOT "when it wins": a winner-only button reads as a recommendation backed by an assumed return (NSE/COMP/55482 §5.9, §5.10).
- `SiteFooter` renders on every view with the canonical AP block, the verbatim market-risk warning (§4.2) and the referral/earnings note.
- All wording and the URL live in `src/lib/zerodha-referral.ts`.

## Decision: footer-only declarations
Abhay decided the AP declaration and the market-risk warning appear in the footer only, with nothing beside each button. Risk: Zerodha compliance may still require the warning (§4.2) and referral note near the button. Must be flagged in the Zerodha submission. If they object, add the strings from `zerodha-referral.ts` beside `ZerodhaReferralButton`.

## Out of scope / rules
- No MCX line (no MCX AP registration on file). No mutual fund distribution wording (ARN-314013 is a separate regime).
- No superlatives, incentives, brokerage rates, named securities or return promises near the link. A test guards the footer copy.
- Prior approval from Zerodha (§3.1) is still the owner's responsibility; deployment was explicitly authorised by Abhay.
