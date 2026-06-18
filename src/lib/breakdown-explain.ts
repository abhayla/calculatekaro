/**
 * Plain-language "why" layer for the Full TCO breakdown (UI option A + C).
 *
 * Two pure, engine-driven helpers:
 *  - `actorTaxDna`  → the handful of tax attributes that explain why a whole
 *    column behaves the way it does (rate, depreciation, deductibility, GST
 *    input-credit, financing) — rendered as the per-column "Tax-DNA" strip.
 *  - `lineExplain`  → the exact, India-tax-aware reason behind a single cell's
 *    number — rendered as the per-cell tooltip.
 *
 * Everything is derived from the same ActorConfig + Inputs the engine uses, so
 * the explanations can never drift from the computed figures.
 */
import {
  type ActorConfig,
  type Inputs,
  type Mode,
  type ScenarioResult,
  actorTaxRate,
  actorLoanRatePct,
  actorLoanAmount,
  actorBuyPrice,
  actorBizFraction,
} from "./car-finance";
import { inrShort } from "./format";

/** A single Tax-DNA chip. `on` = an active benefit/trait; `off` = an absence (greyed). */
export interface DnaChip {
  label: string;
  on: boolean;
}

function pctLabel(n: number): string {
  // round to 2 dp, then drop trailing zeros: 9.5 -> "9.5%", 25.17 -> "25.17%", 10 -> "10%"
  return `${parseFloat(n.toFixed(2))}%`;
}

function tick(b: boolean): string {
  return b ? "✓" : "✗";
}

/**
 * The actor's "tax DNA" for the given mode: the few attributes that drive why
 * this column differs from the others. Order is stable (rate, depreciation,
 * deductibility, GST-ITC, financing).
 */
export function actorTaxDna(actor: ActorConfig, inp: Inputs, mode: Mode): DnaChip[] {
  const chips: DnaChip[] = [];
  const leased = mode === "lease";
  const presumptive = mode === "presumptive" || !!actor.presumptive;

  // 1 — tax rate / basis
  if (actor.taxBasis === "exempt") {
    chips.push({ label: "tax-exempt", on: false });
  } else {
    const rate = actorTaxRate(actor, inp) * 100;
    const basis =
      actor.taxBasis === "corp" ? "corp" : actor.taxBasis === "flat" ? "flat" : "slab";
    chips.push({ label: `${pctLabel(rate)} ${basis}`, on: true });
  }

  // 2 — depreciation
  if (leased) {
    chips.push({ label: "no deprec (leased)", on: false });
  } else if (actor.deductsDep && actor.dep > 0 && !presumptive) {
    chips.push({ label: `deprec ${Math.round(actor.dep * 100)}%`, on: true });
  } else {
    chips.push({ label: "no depreciation", on: false });
  }

  // 3 — interest / opex deductibility
  if (leased && actor.deductsOpex) {
    chips.push({ label: "rental ✓ deduct", on: true });
  } else if (presumptive) {
    chips.push({ label: "presumptive", on: false });
  } else if (actor.deductsInt || actor.deductsOpex) {
    chips.push({ label: `int ${tick(actor.deductsInt)} opex ${tick(actor.deductsOpex)}`, on: true });
  } else {
    chips.push({ label: "no deductions", on: false });
  }

  // 4 — GST input credit
  chips.push(
    actor.gstItc ? { label: "GST-ITC ✓", on: true } : { label: "GST-ITC ✗", on: false },
  );

  // 5 — financing flavour
  if (mode === "cash") {
    chips.push({ label: "paid cash", on: false });
  } else if (mode === "lease") {
    chips.push({ label: "leased", on: false });
  } else if (mode === "ctc" || mode === "stock") {
    chips.push({ label: mode === "ctc" ? "employer car" : "inventory", on: false });
  } else {
    const prem = actor.loanRatePremiumPct ?? 0;
    chips.push({ label: prem > 0 ? `loan +${pctLabel(prem)}` : "loan base", on: true });
  }

  return chips;
}

/** Breakdown line ids — one per row in the Full TCO breakdown. */
export type LineKey =
  | "acq"
  | "rental"
  | "tcs"
  | "interest"
  | "opex"
  | "commercial"
  | "clawback"
  | "opp"
  | "depSaved"
  | "intSaved"
  | "opexSaved"
  | "itc"
  | "itcOpex"
  | "tcsCredit"
  | "resale";

/**
 * The plain-language reason behind one cell's value, or `null` when the line
 * needs no tooltip (a flat, self-evident, or zero line). India-tax-aware and
 * derived from the same inputs the engine computed the number from.
 */
export function lineExplain(
  key: LineKey,
  actor: ActorConfig,
  mode: Mode,
  inp: Inputs,
  r: ScenarioResult,
  years: number,
): string | null {
  const taxPct = pctLabel(actorTaxRate(actor, inp) * 100);
  const bizPct = Math.round(actorBizFraction(actor, inp) * 100);
  const bizClause = actor.biz ? (bizPct < 100 ? ` × ${bizPct}% business use` : " (business use)") : "";

  switch (key) {
    case "interest": {
      if (!r.interest) return mode === "cash" ? "Paid in full cash — no loan, so no interest." : null;
      const rate = pctLabel(actorLoanRatePct(actor, inp));
      const prem = actor.loanRatePremiumPct ?? 0;
      const premClause = prem > 0 ? ` (${pctLabel(inp.ratePct)} headline + ${pctLabel(prem)} risk premium)` : "";
      return `EMI on ${inrShort(actorLoanAmount(actor, inp))} at ${rate}${premClause} over ${Math.round(inp.tenureMonths / 12)} yrs.`;
    }
    case "depSaved": {
      if (!r.depSaved) {
        if (mode === "lease") return "Leased — you don't own the car, so no depreciation (the lease rental is deductible instead).";
        return "No depreciation — a personal car isn't a business asset, so there's nothing to write off.";
      }
      return `${Math.round(actor.dep * 100)}% WDV depreciation × ${taxPct} tax${bizClause}.`;
    }
    case "intSaved":
      return r.intSaved ? `Loan interest deducted at ${taxPct} tax${bizClause}.` : null;
    case "opexSaved":
      if (!r.opexSaved) return null;
      return mode === "lease"
        ? `Lease rental deducted at ${taxPct} tax${bizClause}.`
        : `Running costs deducted at ${taxPct} tax${bizClause}.`;
    case "opp":
      if (!r.opp) return null;
      return mode === "cash"
        ? `The whole ${inrShort(actorBuyPrice(actor, inp))} paid in cash is tied up × ${pctLabel(inp.oppPct)}/yr over ${years} yrs — no loan to spread it.`
        : `Only the down-payment is tied up (the rest is financed) × ${pctLabel(inp.oppPct)}/yr over ${years} yrs.`;
    case "itc":
      return r.itc ? "Hire/transport businesses & dealers reclaim the embedded GST as input credit; other buyers can't." : null;
    case "itcOpex":
      return r.itcOpex ? "GST input credit on insurance + maintenance — claimable only by GST-ITC actors." : null;
    case "commercial":
      return r.commercial ? "Yellow-board commercial registration — higher insurance + a one-time extra registration cost." : null;
    case "clawback":
      return r.clawback ? "Sec 50: selling above the written-down value claws the depreciation back as a taxable gain." : null;
    case "rental":
      return r.rental ? `Lease rental ≈ ${pctLabel(inp.leasePct)} of price per year over ${years} yrs.` : null;
    case "acq":
      return r.acq ? "Ex-showroom price incl. GST + road tax. The embedded GST is a dead cost unless you can claim input credit." : null;
    case "tcs":
      return r.tcs ? "1% tax collected at source on cars over ₹10L (Sec 206C) — credited back when you file." : null;
    case "tcsCredit":
      return r.tcsCredit ? "The TCS collected at purchase is credited back against your tax on return." : null;
    default:
      return null;
  }
}
