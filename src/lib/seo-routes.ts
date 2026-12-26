import seoRoutesData from "./seo-routes.json";
import { COMPARISON_ROUTES } from "./ready-made-comparisons";

/**
 * Route SSOT bridge. `seo-routes.json` (site pages: home and the compare Workspace) plus each
 * calculator folder's `seo.json` are together the single source of truth for the
 * view↔slug mapping AND per-page SEO metadata; it is consumed by three places
 * that MUST stay in sync: the SPA router (`App.tsx`), the head manager
 * (`useSeoHead`), and the build-time prerender + sitemap script
 * (`scripts/prerender.mjs`). Keep new calculators here, never hard-code a slug.
 */
export interface SeoArticle {
  /** Date the rates and rules in the text were last checked, e.g. "26 December 2026". */
  asOf: string;
  sections: { heading: string; paragraphs: string[] }[];
  sources: { text: string; url: string }[];
}

export interface SeoRoute {
  view: string;
  /** URL path without leading slash; "" is the site root (home hub). */
  slug: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  appCategory?: string;
  priority: string;
  changefreq: string;
  /** Extra body-prose paragraphs rendered into the pre-render #seo-content block. */
  body?: string[];
  highlights?: string[];
  faq?: { q: string; a: string }[];
  /** Reader-facing guide shown under the calculator and in the pre-render: worked example, rules, sources. */
  article?: SeoArticle;
  /** Lateral cross-links to related calculators (descriptive anchor text). */
  related?: { href: string; text: string }[];
}

export const SEO_BASE: string = seoRoutesData.base;
export const DEFAULT_OG_IMAGE: string = seoRoutesData.defaultOgImage;

/** Each page's share image is generated from its own data and committed at /og/<slug>.png ("home" for the root); `scripts/prerender.mjs` uses the same rule. */
export function ogImageUrlFor(route: Pick<SeoRoute, "slug">): string {
  return `${SEO_BASE}/og/${route.slug || "home"}.png`;
}
/**
 * A calculator folder may carry its own page record, `src/calculators/<id>/seo.json` (a SeoRoute
 * without `view`; the folder name is the view id). Adding the folder adds the page, the URL and
 * the sitemap entry: `scripts/prerender.mjs` reads the same files.
 */
const calculatorSeo = import.meta.glob<Omit<SeoRoute, "view">>("../calculators/*/seo.json", { eager: true, import: "default" });
const CALCULATOR_ROUTES: SeoRoute[] = Object.entries(calculatorSeo).flatMap(([path, seo]) => {
  const id = /\/calculators\/([^/]+)\/seo\.json$/.exec(path)?.[1];
  return id ? [{ ...seo, view: id }] : [];
});

export const SEO_ROUTES: SeoRoute[] = [...seoRoutesData.routes, ...CALCULATOR_ROUTES, ...COMPARISON_ROUTES];

const DEFAULT_VIEW = "home";
/** View shown for a URL that matches no route. */
export const NOT_FOUND_VIEW = "not-found";

/** Canonical absolute URL for a route. Trailing slash on slug routes so it matches
 *  the directory-based static output nginx serves at 200 (the no-slash form 301s here). */
export function canonicalFor(route: SeoRoute): string {
  return route.slug ? `${SEO_BASE}/${route.slug}/` : `${SEO_BASE}/`;
}

/** Map a browser `location.pathname` to a view id. Unknown paths → the not-found view. */
export function viewForPath(pathname: string): string {
  const slug = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
  if (slug === "" || slug === "index.html") return DEFAULT_VIEW;
  const match = SEO_ROUTES.find((r) => r.slug === slug);
  return match ? match.view : NOT_FOUND_VIEW;
}

/** Map a view id to its absolute path (with leading + trailing slash so client nav
 *  lands on the canonical, 200-serving URL and never triggers the no-slash 301). */
export function pathForView(view: string): string {
  const match = SEO_ROUTES.find((r) => r.view === view);
  return match && match.slug ? `/${match.slug}/` : "/";
}

/** The full SEO record for a view (falls back to home). */
export function routeForView(view: string): SeoRoute {
  return (
    SEO_ROUTES.find((r) => r.view === view) ??
    SEO_ROUTES.find((r) => r.view === DEFAULT_VIEW)!
  );
}
