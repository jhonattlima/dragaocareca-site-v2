# Runtime deployment files

The blue/green Site runtime serves the public website and Guild pages from one Astro image. It does not start the Admin API, admin UI, bot or Taverna server. Episode data and media use the public Admin API endpoints.

The Admin API repository owns Caddy and its production route state. The Site/Guild workflow starts the inactive app slot, validates its embedded release SHA and combined pages, then requests one atomic Caddy update for both route snippets. Site V2 PRs run `Validate public Site V2`; the protected `main` branch must require that check and block direct pushes. A merge to `main` skips the PR quality job, publishes the immutable image for the merge SHA, and runs candidate smoke before route promotion. The Docker image is still built after merge because that is the artifact deployed to production. The legacy Guild runtime remains available for rollback until the unified app has completed its stabilization window.

## Manual Site/Guild recovery

Use GitHub Actions → **Public Site CI/CD** → **Run workflow**, selecting the
`main` branch. Choose `redeploy` to restore a known release or `rollback` to move
back to an older release, then enter its full 40-character SHA. Use a SHA from a
successful prior promotion; an unknown, unpromoted or malformed SHA is rejected.
Manual recovery pulls the digest recorded for that release, starts the inactive
slot, runs the same candidate smoke, and promotes both Site/Guild routes only if
the smoke passes. It does not rebuild source or touch sibling services.

Every SSH job writes `VPS_KNOWN_HOSTS` directly to `$RUNNER_TEMP/known_hosts`
and then restricts it to mode `600`. Do not use `install` with Bash process
substitution here: the runner can fail to open that transient source before SSH
starts, which prevents both ordinary releases and manual recovery from reaching
the VPS.

Manual recovery sends the registry token, selected release SHA and operation as
the first three newline-delimited SSH input fields. The remote SSH command reads
and exports those fields before starting `bash -s` for the deployment script;
keep data parsing outside the script stream so values cannot be interpreted as
shell commands.

The VPS release ledger is kept under
`/srv/dragaocareca/site-v2-runtime/state/releases/<sha>.env`. On the first
candidate start after ledger support is installed, the adapter records the
currently active digest before starting the new candidate, so that prior active
release remains selectable even if low-disk cleanup retires its old container.
Future successful promotions add their immutable SHA/digest identities to this
ledger. Release images must remain available in GHCR for redeploy to work.

The multiplayer Taverna server remains a separate Colyseus service, with its own image, health check, persistent state and pipeline. The Astro app serves the Taverna pages and forwards same-origin `/taverna-ws/*` through the gateway to that server.

## Local validation

```bash
npm ci
npm run check
npm run build
npm run test:portal
npm run test:arcade
npm run taverna:test
```

The unified production image can be built from this directory's repository root:

```bash
docker build --build-arg RELEASE_SHA=<sha40> -f Dockerfile .
```

## Taverna backend validation

```bash
docker compose --env-file ops/.env -f ops/docker-compose.taverna.yml config --quiet
```

The Taverna backend requires `TAVERNA_SECRET`, an immutable `TAVERNA_IMAGE` and the public `GUILD_API_BASE_URL`. It does not start Site/Guild, PocketBase, Admin API, or any sibling container. `/saude` is its health contract.
