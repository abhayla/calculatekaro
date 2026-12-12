import { useEffect } from "react";

const ROBOTS_NOINDEX = "noindex";

/** Shown for a URL that matches no route; asks search engines not to index it while it is on screen. */
export function NotFound({ onNavigate }: { onNavigate: (view: string) => void }) {
  useEffect(() => {
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previous = meta?.content;
    const el = meta ?? document.head.appendChild(Object.assign(document.createElement("meta"), { name: "robots" }));
    el.content = ROBOTS_NOINDEX;
    return () => {
      if (previous === undefined) el.remove();
      else el.content = previous;
    };
  }, []);

  return (
    <section className="home">
      <h1 className="home-head">Page not found</h1>
      <p className="home-sub">That address does not match any calculator.</p>
      <button type="button" className="home-bar-go" onClick={() => onNavigate("home")}>
        See all calculators
      </button>
    </section>
  );
}
