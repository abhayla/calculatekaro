# Deploying calculatekaro.in (manual, approval-gated)

Workflow: `.github/workflows/deploy.yml`. Nothing deploys on merge. Production changes only when the owner starts the workflow by hand and then approves it.

## How to deploy
1. GitHub, Actions tab, **Deploy**, **Run workflow**, branch `main`, action `deploy`.
2. Job `build` runs `npm ci`, `npm test`, `npm run build` and checks `dist/` has `index.html` and `sitemap.xml` (at least 11 routes). It has no secrets. A failure stops here.
3. Job `deploy` pauses on **Review deployments**. The required reviewer (abhayla) approves it. Only then do the `DEPLOY_*` secrets become available.
4. It runs `ssh <user>@<host> check`, then `tar -C dist -czf - . | ssh <user>@<host> deploy`.
5. It fetches every route in `dist/sitemap.xml` from https://calculatekaro.in and checks status 200 plus the page title, and that the live sitemap has the same route count. If this fails it runs `ssh ... rollback` automatically.

## How to roll back
Run workflow, action `rollback`, approve. It runs `ssh ... rollback` (server swaps back to `/var/www/calculatekaro.prev`) and checks every live route returns 200.

## Server side
The deploy key is locked by a forced command to `/usr/local/sbin/calculatekaro-deploy`. It accepts only `check`, `deploy`, `rollback`; anything else is refused. A stolen key therefore cannot run arbitrary commands, and with the approval gate the secret is never given to an unapproved job.

## One-time GitHub setup (owner, Settings of the repo)
1. **Environments, New environment, `production`.** Tick **Required reviewers** and add `abhayla`. Under **Deployment branches and tags** choose Selected branches, `main`. Do this before the first run: a run that names a missing environment creates it with no reviewer, and would not wait for approval.
2. In that environment add these **environment secrets**: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KNOWN_HOSTS` (same values as today).
3. Then delete the four **repository** secrets of the same names. Repository secrets are readable by any workflow in the repo, so leaving them defeats the approval gate.
4. Leave **Prevent self-review** off, or the sole owner can never approve a deploy.

Host key is pinned from `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan -t ed25519 <host>`); a changed server fails the deploy.

## Undo the network opening
The VPS firewall rule that opens port 22 to GitHub runners (Hostinger rule 2938055) is wide open by necessity (runner IPs change). Delete it and the "github-actions calculatekaro deploy" line in `authorized_keys` to switch this off.

## Limits
Cloud sessions cannot ssh to the VPS, so the first real run is the end-to-end proof. The owner keeps a rule of one production deploy per day; the approval step is where to enforce it.
