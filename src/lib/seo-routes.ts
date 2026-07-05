import seoRoutesData from "./seo-routes.json";

/**
 * Route SSOT bridge. `seo-routes.json` is the single source of truth for the
 * view↔slug mapping AND per-page SEO metadata; it is consumed by three places
 * that MUST stay in sync: the SPA router (`App.tsx`), the head manager
 * (`useSeoHead`), and the build-time prerender + sitemap script
 * (`scripts/prerender.mjs`). Keep new calculators here, never hard-code a slug.
 */
export interface SeoRoute {
  view: string;
  /** URL path without leading slash; "" is the site root (home hub). */
  slug: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  ogImage?: string;
  appCategory?: string;
  priority: string;
  changefreq: string;
  /** Extra body-prose paragraphs rendered into the pre-render #seo-content block. */
  body?: string[];
  highlights?: string[];
  faq?: { q: string; a: string }[];
  /** Lateral cross-links to related calculators (descriptive anchor text). */
  related?: { href: string; text: string }[];
}

export const SEO_BASE: string = seoRoutesData.base;
export const DEFAULT_OG_IMAGE: string = seoRoutesData.defaultOgImage;
export const SEO_ROUTES: SeoRoute[] = seoRoutesData.routes;

const DEFAULT_VIEW = "home";

/** Canonical absolute URL for a route (root has no trailing slug segment). */
export function canonicalFor(route: SeoRoute): string {
  return route.slug ? `${SEO_BASE}/${route.slug}` : `${SEO_BASE}/`;
}

/** Map a browser `location.pathname` to a view id. Unknown paths → home. */
export function viewForPath(pathname: string): string {
  const slug = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
  if (slug === "") return DEFAULT_VIEW;
  const match = SEO_ROUTES.find((r) => r.slug === slug);
  return match ? match.view : DEFAULT_VIEW;
}

/** Map a view id to its absolute path (with leading slash). */
export function pathForView(view: string): string {
  const match = SEO_ROUTES.find((r) => r.view === view);
  return match && match.slug ? `/${match.slug}` : "/";
}

/** The full SEO record for a view (falls back to home). */
export function routeForView(view: string): SeoRoute {
  return (
    SEO_ROUTES.find((r) => r.view === view) ??
    SEO_ROUTES.find((r) => r.view === DEFAULT_VIEW)!
  );
}
