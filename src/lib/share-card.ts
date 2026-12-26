import { getCalculator } from "../calculators/core/registry";
import { defaultsFor } from "../calculators/core/schema-validation";
import type { GlobalAssumptions } from "../calculators/core/types";
import { SEO_ROUTES, type SeoRoute } from "./seo-routes";

/** Fixed assumptions every share-image answer uses, so the picture does not change with the date it is built. */
const SHARE_ASSUMPTIONS = { startDate: "2027-01-01", inflationPct: 6, taxSlabPct: 30 };
const DEFAULT_HORIZON_YEARS = 10;
const MAX_SUBTITLE_CHARS = 125;
const MIN_CLAUSE_CHARS = 20;

/** Everything one share image shows. The generator draws it; `public/og/cards.json` keeps the committed copy. */
export interface ShareCard {
  /** File name without extension: the page slug, "home" for the root. */
  stem: string;
  /** Address line at the foot of the image. */
  address: string;
  title: string;
  /** With an answer: the question, the big answer and the small note. Without: the one-line subtitle. */
  question?: string;
  answer?: string;
  note?: string;
  subtitle?: string;
}

export const shareStemFor = (route: Pick<SeoRoute, "slug">): string => route.slug || "home";

function firstSentence(text: string, maxChars: number): string {
  const sentence = text.split(/(?<=[.!?])\s+/)[0];
  if (sentence.length <= maxChars) return sentence;
  const colon = sentence.indexOf(":");
  const clauseEnd = colon >= MIN_CLAUSE_CHARS && colon <= maxChars ? colon : Math.max(sentence.lastIndexOf(";", maxChars), sentence.lastIndexOf(",", maxChars));
  if (clauseEnd >= MIN_CLAUSE_CHARS) return sentence.slice(0, clauseEnd);
  return sentence.slice(0, maxChars - 1).replace(/[\s,;:—-]+\S*$/, "") + "…";
}

export function shareCardFor(route: SeoRoute): ShareCard {
  const base = { stem: shareStemFor(route), address: route.slug ? `calculatekaro.in/${route.slug}/` : "calculatekaro.in", title: route.h1 };
  const calc = getCalculator(route.view);
  if (!calc?.shareAnswer) return { ...base, subtitle: firstSentence(route.intro, MAX_SUBTITLE_CHARS) };
  const globals: GlobalAssumptions = {
    ...SHARE_ASSUMPTIONS,
    horizonMonths: (calc.manifest.defaultHorizonYears ?? DEFAULT_HORIZON_YEARS) * 12,
  };
  const inputs = defaultsFor(calc.schema);
  const shown = calc.shareAnswer(inputs, calc.compute(inputs, globals));
  return { ...base, ...shown };
}

export const allShareCards = (): ShareCard[] => SEO_ROUTES.map(shareCardFor);
