# Deploy — Calculator (static SPA → Hostinger VPS via Docker + nginx)

Production build is static (`dist/`), served by nginx in a container.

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
