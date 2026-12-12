import { useEffect } from "react";
import {
  DEFAULT_OG_IMAGE,
  canonicalFor,
  routeForView,
  NOT_FOUND_VIEW,
} from "../lib/seo-routes";

const NOT_FOUND_TITLE = "Page not found | CalculateKaro";

/**
 * Client-side head manager. On every view change it updates the document title,
 * meta description, canonical link and Open-Graph / Twitter tags so an
 * in-app navigation (SPA, no full reload) still presents the correct per-page
 * metadata to anything that reads the live DOM (crawlers that execute JS, link
 * unfurlers, share sheets). The build-time prerender writes the SAME values
 * into the static HTML for no-JS crawlers — both derive from `seo-routes.json` plus each calculator folder's `seo.json`.
 */
export function useSeoHead(view: string): void {
  useEffect(() => {
    if (view === NOT_FOUND_VIEW) {
      // No canonical for a missing page: it must not point search engines at the home URL.
      document.title = NOT_FOUND_TITLE;
      document.head.querySelector('link[rel="canonical"]')?.remove();
      return;
    }
    const route = routeForView(view);
    const canonical = canonicalFor(route);
    const ogImage = route.ogImage ?? DEFAULT_OG_IMAGE;

    document.title = route.title;
    setMeta("name", "description", route.description);
    setLinkCanonical(canonical);

    setMeta("property", "og:title", route.title);
    setMeta("property", "og:description", route.description);
    setMeta("property", "og:url", canonical);
    setMeta("property", "og:image", ogImage);

    setMeta("name", "twitter:title", route.title);
    setMeta("name", "twitter:description", route.description);
    setMeta("name", "twitter:image", ogImage);
  }, [view]);
}

/** Upsert a <meta {attr}="{key}" content="..."> tag. */
function setMeta(attr: "name" | "property", key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/** Upsert the <link rel="canonical"> tag. */
function setLinkCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}
