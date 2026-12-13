# Auto-deploy to calculatekaro.in

Workflow: `.github/workflows/deploy.yml`. Runs on every push to `main` (not for docs or `.md`-only changes) and on demand from the Actions tab (Deploy, Run workflow).

What it does, matching the manual recipe in `docs/process-report/index.html`:
1. `npm ci`, `npm test`, `npm run build`. A failure stops the deploy.
2. Uploads `dist/` over ssh (tar) to a staging folder on the VPS.
3. Moves the live `/var/www/calculatekaro` to `/var/www/calculatekaro.prev`, puts the new build in its place, runs `nginx -t` (restores the old folder if it fails), then reloads nginx.
4. Fetches every route listed in `dist/sitemap.xml` from https://calculatekaro.in and checks status 200 plus the page title; also checks the live sitemap has the same number of routes.
5. If any check fails, restores `.prev` automatically (the failed build stays at `/var/www/calculatekaro.failed`).

Only one deploy runs at a time; a second merge waits.

## One-time setup (owner)
Repository secrets (Settings, Secrets and variables, Actions):
- `DEPLOY_SSH_KEY`: private key of a dedicated deploy key (not your personal key)
- `DEPLOY_HOST`: VPS host or IP
- `DEPLOY_USER`: ssh user. If not root, it needs passwordless sudo for `mv`, `rm`, `chown`, `nginx`, `systemctl`.
- `DEPLOY_KNOWN_HOSTS`: output of `ssh-keyscan -t ed25519 <host>`; the host key is pinned, so a changed server fails the deploy.

Until all four exist the workflow skips the deploy with a warning, it does not fail.

Rollback by hand: on the server, `mv /var/www/calculatekaro /var/www/calculatekaro.failed && mv /var/www/calculatekaro.prev /var/www/calculatekaro`.
