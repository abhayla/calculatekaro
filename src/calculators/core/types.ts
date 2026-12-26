/**
 * Plug-and-play calculator contract — the ONE place these shapes are defined.
 * Calculators, the registry, the Workspace and the comparison engine all speak
 * only these types. Spec + rationale: docs/plug-and-play/CONTRACT.md.
 */

export type FieldType = "amount" | "quantity" | "percent" | "duration" | "date" | "select" | "toggle" | "series" | "rows";

export interface SelectOption {
  value: string;
  label: string;
}

interface FieldBase {
  /** Unique key within the calculator; the key under which the value is passed to compute(). */
  key: string;
  label: string;
  help?: string;
  /** Hidden behind "Advanced" in the auto-generated form. */
  advanced?: boolean;
  /** Never rendered in the form: validated and defaulted like any input, set only by code (stress cases). */
  hidden?: boolean;
  /** Rendered only while another input has this value (or one of these values). Data, so it serialises like the rest of the schema. */
  showWhen?: { key: string; equals: string | boolean | (string | boolean)[] };
}

export interface AmountField extends FieldBase {
  type: "amount";
  unit: "INR";
  /** `null` only on an `optional` field: left blank, no value. */
  default: number | null;
  min?: number;
  max?: number;
  /** The user may leave it blank; compute() then receives `null`, which a typed 0 never is. Set `default: null`. */
  optional?: boolean;
  /** A per-unit price typed with paise (98.76): any decimal step, and no rounded-rupee hint under the box. */
  fractional?: boolean;
}

/** A plain count with a unit named by the schema (shares, units); decimals as typed. */
export interface QuantityField extends FieldBase {
  type: "quantity";
  unit: string;
  /** `null` only on an `optional` field: left blank, no value. */
  default: number | null;
  min?: number;
  max?: number;
  optional?: boolean;
}

export interface PercentField extends FieldBase {
  type: "percent";
  unit: "% p.a." | "%" | "×";
  /** `null` only on an `optional` field: left blank, no value. */
  default: number | null;
  min?: number;
  max?: number;
  /** The user may leave it blank; compute() then receives `null`, which a typed 0 never is. Set `default: null`. */
  optional?: boolean;
}

export interface DurationField extends FieldBase {
  type: "duration";
  unit: "years" | "months";
  /** `null` only on an `optional` field: left blank, no value. */
  default: number | null;
  min?: number;
  max?: number;
  /** The user may leave it blank; compute() then receives `null`, which a typed 0 never is. Set `default: null`. */
  optional?: boolean;
}

export interface DateField extends FieldBase {
  type: "date";
  /** ISO yyyy-mm-dd. */
  default: string;
}

export interface SelectField extends FieldBase {
  type: "select";
  options: SelectOption[];
  default: string;
}

export interface ToggleField extends FieldBase {
  type: "toggle";
  default: boolean;
}

/** Name of the monthly net-cashflow series every result exposes to Workspace links. */
export const MONTHLY_NET_EXPORT = "monthlyNet";
export type ExportKey = typeof MONTHLY_NET_EXPORT;

/**
 * Link-only input: never typed by the user, filled by the Workspace from another instance's export
 * (a month-by-month series of length horizonMonths + 1). Absent = unlinked.
 */
export interface SeriesField extends FieldBase {
  type: "series";
  accepts: ExportKey[];
  /** Input keys this series supersedes while linked (metadata for the form; the module ignores them in funded mode). */
  replaces?: string[];
}

/**
 * One column of a repeating-rows input. `date` values are ISO yyyy-mm-dd, or "" while the user has not picked one.
 * A blank number cell is `null` and is valid only on a column marked `optional`.
 */
export type RowColumn =
  | { key: string; label: string; type: "text"; default: string }
  | { key: string; label: string; type: "date" }
  | {
      key: string;
      label: string;
      type: "percent";
      default: number;
      min?: number;
      max?: number;
      /** Show the running total of this column beside each row (for lists where each row adds to a whole, such as payment stages). */
      runningTotal?: boolean;
    }
  | {
      key: string;
      label: string;
      type: "amount";
      default: number | null;
      min?: number;
      max?: number;
      optional?: boolean;
    }
  | { key: string; label: string; type: "quantity"; unit: string; default: number | null; min?: number; max?: number; optional?: boolean }
  /** Exactly two options, drawn as two side-by-side buttons (money in or out, for example). */
  | { key: string; label: string; type: "choice"; options: [SelectOption, SelectOption]; default: string };

export type RowValue = Record<string, string | number | null>;

/**
 * A list of rows the user adds and removes (a builder's payment stages, for example). Every row has the same
 * columns. Data, so it serialises into a shared Workspace link like any other input.
 */
export interface RowsField extends FieldBase {
  type: "rows";
  columns: RowColumn[];
  /** The rows a new calculator starts with. */
  default: RowValue[];
  maxRows: number;
  addLabel: string;
  /** Every row is always open as a card with all its cells visible and editable; nothing to tap open. */
  inline?: boolean;
  /** A new row starts as a copy of the last row, its date columns moved one calendar month later (day clamped); blanks stay blank. */
  addCopiesPrevious?: boolean;
}

export type InputField =
  | AmountField
  | QuantityField
  | PercentField
  | DurationField
  | DateField
  | SelectField
  | ToggleField
  | SeriesField
  | RowsField;

export type InputSchema = InputField[];
export type InputValue = number | string | boolean | null | number[] | RowValue[];
export type InputValues = Record<string, InputValue>;

export interface InputError {
  key: string;
  message: string;
}

export type RiskLevel = "low" | "medium" | "high";

export const CALCULATOR_CATEGORIES = ["Investing", "Property", "Loans", "Vehicle", "Tax"] as const;
export type CalculatorCategory = (typeof CALCULATOR_CATEGORIES)[number];

export interface CalculatorManifest {
  /** Stable kebab-case id, unique across the registry (e.g. "fd", "sip"). */
  id: string;
  name: string;
  category: CalculatorCategory;
  /** Semver of this calculator's inputs/formula; bump on any behaviour change. */
  version: string;
  icon: string;
  blurb: string;
  /** True when the calculator models securities-market investing; lets the Workspace show the broker referral without knowing which calculator it is. */
  securitiesExposure?: boolean;
  /** True for a tool that answers its own question and is not an investment or liability to line up against others (salary take-home). It still returns a StandardResult, but the home list offers no Compare tick, the Workspace picker leaves it out, and its own page shows no shared assumptions or comparison. */
  standalone?: boolean;
  /** Horizon (whole years) the calculator's own page opens with, when the usual workspace default does not suit it (a car is kept about 6 years, not 10). A shared Workspace keeps its own horizon. */
  defaultHorizonYears?: number;
  /** Plain words that finish "After N years ..." in the phone answer bar for a calculator with no headline sentence, e.g. "you have"; the bar shows Value at horizon after them. Leave unset when that figure is not the answer (a loan, a card balance). */
  barWords?: string;
  /** True when this calculator's result view draws the overlay chart of every calculator itself (`CalculatorViewProps.chart`), so the Comparison card does not draw it a second time. */
  chartInResults?: boolean;
}

/** Workspace-level shared assumptions. Every compute() receives the effective set. */
export interface GlobalAssumptions {
  /** ISO yyyy-mm-dd — month 0 of every timeline and cashflow list. */
  startDate: string;
  /** Common comparison horizon in whole months (every result is aligned to it). */
  horizonMonths: number;
  inflationPct: number;
  /** Marginal income-tax slab (%) used for interest / debt-gain taxation. */
  taxSlabPct: number;
}

/** Subset of the globals an individual calculator instance may override. */
export type OverridableAssumptions = Pick<GlobalAssumptions, "inflationPct" | "taxSlabPct">;

/** Money event. Negative = paid / invested, positive = received. Pre-tax, monthly granularity (the taxed version lives in StandardResult.afterTax). */
export type CashflowKind = "exit";

export interface Cashflow {
  /** 0..horizonMonths; month 0 is the start date. */
  month: number;
  /** "exit" marks the sale / redemption / maturity lump; it is excluded from the monthly net series. */
  kind?: CashflowKind;
  /** ISO date of the event (derived from startDate + month). */
  date: string;
  amount: number;
  label: string;
}

/** Month-by-month value of the investment (positive) or liability (negative), pre-tax. */
export interface TimelinePoint {
  month: number;
  date: string;
  value: number;
}

export type BreakdownFormat = "inr" | "percent" | "number" | "text";

export interface BreakdownItem {
  key: string;
  label: string;
  value: number | string;
  format: BreakdownFormat;
  note?: string;
}

export interface SummaryMetrics {
  /** Σ money paid in (positive number). Money still owed at the horizon, such as a loan balance closed there, is not paid in: it lowers totalGain instead. */
  totalInvested: number;
  /** Pre-tax value of the holding / liability at the horizon (last timeline point). */
  finalValue: number;
  /** Net PRE-TAX gain = moneyReceived − totalInvested. Negative when money was lost. */
  totalGain: number;
  /** Annualised pre-tax XIRR (%) over the dated cashflows. */
  xirrPct: number;
  /** Σ money received before income tax (after exit costs such as selling cost or loan repayment). */
  moneyReceived: number;
  /** moneyReceived discounted to the start date at the inflation rate. */
  realValue: number;
  /** Days needed to convert to cash. */
  liquidityDays: number;
  risk: RiskLevel;
}

/**
 * Optional tax layer (owner decision 2026-12-11: core results are pre-tax, tax is an extra the user
 * switches on). Same cashflows with income tax and exit tax taken out, at the Workspace slab.
 */
export interface AfterTaxLayer {
  cashflows: Cashflow[];
  summary: { totalGain: number; moneyReceived: number; xirrPct: number; realValue: number };
}

export interface StandardResult {
  calculatorId: string;
  startDate: string;
  horizonMonths: number;
  cashflows: Cashflow[];
  /** Exactly horizonMonths + 1 points (month 0..horizonMonths). */
  timeline: TimelinePoint[];
  summary: SummaryMetrics;
  breakdown: BreakdownItem[];
  warnings: string[];
  /** Tax impact estimate: the same investment after income tax and exit tax. Core fields above stay pre-tax. */
  afterTax: AfterTaxLayer;
}

/** The one line a page's share image leads with: the question asked, the answer in big type, and a small note under it. */
export interface ShareAnswer {
  /** The inputs in words, e.g. "₹25,000 a month for 10 years at 12%". */
  question: string;
  /** The result in words, short enough for huge type, e.g. "₹56 lakh". */
  answer: string;
  note?: string;
}

/** Builds a calculator's ShareAnswer from its default inputs and the result they give. Optional: a page without one gets a title-only share image. */
export type ShareAnswerFn = (inputs: InputValues, result: StandardResult) => ShareAnswer;

/** What a calculator author writes. compute() receives already-validated values. */
export interface CalculatorDefinition {
  manifest: CalculatorManifest;
  schema: InputSchema;
  compute: (inputs: InputValues, globals: GlobalAssumptions) => StandardResult;
  shareAnswer?: ShareAnswerFn;
}

/** What the registry holds. compute() validates raw inputs against the schema first. */
export interface CalculatorModule {
  manifest: CalculatorManifest;
  schema: InputSchema;
  /** Throws InputValidationError listing every problem; otherwise returns a valid StandardResult. */
  compute: (rawInputs: InputValues, globals: GlobalAssumptions) => StandardResult;
  shareAnswer?: ShareAnswerFn;
}

export class InputValidationError extends Error {
  readonly errors: InputError[];
  constructor(calculatorId: string, errors: InputError[]) {
    super(
      `[calculator.${calculatorId}.compute] invalid inputs: ` +
        errors.map((e) => `${e.key}: ${e.message}`).join("; "),
    );
    this.name = "InputValidationError";
    this.errors = errors;
  }
}
