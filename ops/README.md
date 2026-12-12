# Runtime deployment files

The blue/green Site runtime serves the public website and Guild pages from one Astro image. It does not start the Admin API, admin UI, bot or Taverna server. Episode data and media use the public Admin API endpoints.

The Admin API repository owns Caddy and its production route state. The Site/Guild workflow starts the inactive app slot, validates its embedded release SHA and combined pages, then requests one atomic Caddy update for both route snippets. The legacy Guild runtime remains available for rollback until the unified app has completed its stabilization window.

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
