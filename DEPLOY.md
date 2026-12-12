# Deploy — Calculator (static SPA → Hostinger VPS via Docker + nginx)

Production build is static (`dist/`), served by nginx in a container.

## Per-route prerendered HTML (SEO)
`npm run build` runs `scripts/prerender.mjs` after `vite build`, emitting a static
per-calculator page: `dist/index.html` (home hub) plus `dist/car-cost-calculator/index.html`,
`dist/salary-tax-optimizer/index.html`, and `dist/cash-vs-loan/index.html` — each with its own
`<title>`, meta description, canonical, OG tags, JSON-LD and a static `<h1>`/intro. No nginx
change is needed: the existing SPA fallback `try_files $uri $uri/ /index.html` serves
`dist/<slug>/index.html` directly for each route (the SPA then hydrates to the matching view via
`location.pathname`). Routes are defined in `src/lib/seo-routes.json` (home, salary, workspace) and each calculator folder's `seo.json` (together the SSOT), which also
regenerates `dist/sitemap.xml`.

## Build & run locally
```
docker build -t calculator .
docker run -d --name calculator -p 8080:80 calculator   # http://localhost:8080
```

## Deploy to the Hostinger VPS (what the deploy step will do)
1. Build the image (on the VPS, or build locally + push to a registry).
2. Run the container, mapped behind the VPS's reverse proxy / on port 80/443.
3. Point the chosen domain (or subpath) at it; TLS via the VPS's nginx/Certbot.
4. Post-deploy smoke check: `curl -fsS https://<domain>/` returns 200 and the page HTML.
5. Rollback: keep the previous image tag; `docker run` the prior tag on failure.

## What I need from you to actually deploy (G3 gate)
- Your go-ahead to deploy to production.
- VPS access: host/IP, SSH user + key (or how you want me to hand off), and
- the domain or subpath this should live at (e.g. calculator.yourdomain.com or yourdomain.com/calculator).
Until then the deploy is blocked — everything up to "produce a deployable image" is ready.
