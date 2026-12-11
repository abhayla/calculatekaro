# Migration of pre-contract calculators (audit 2026-12-11)

Contract: `docs/plug-and-play/CONTRACT.md`. Foundation, FD (`fd`) and Mutual Fund SIP (`sip`) are done.
The three older calculators still run as bespoke views (`src/App.tsx`) and are NOT yet comparable.

| Calculator | Engine | Why not migrated yet | Mapping to StandardResult |
|---|---|---|---|
| Cash vs Loan (`cash-loan`) | `src/lib/cash-vs-loan.ts` | Returns a two-path verdict for two buyers, not one position | Two modules/instances: "Pay cash + SIP the EMI" and "Take loan + invest the lump". Cashflows = EMIs/SIPs out, corpus in post gain-tax; the verdict becomes the generic winner-by-metric. Reuse `core/tax-constants.ts` (already shared). |
| Car Buy (`car`) | `src/lib/car-finance.ts` | Net-TCO per actor×mode matrix | One liability-style module with `actor` and `mode` as select inputs: down payment + EMIs out, resale in, negative timeline of net cost. |
| Salary & Tax Optimizer (`salary`) | `src/lib/ctc-tax.ts` | Not an investment; take-home decomposition | Stays a standalone tool (tax planner), or later feeds `taxSlabPct` into Workspace assumptions. |

Rules for each migration PR: keep the old engine's numbers (add a parity test against the legacy engine), move inputs into a declarative schema, delete the bespoke form, keep `App.test.tsx` hooks working or update them in the same PR.
