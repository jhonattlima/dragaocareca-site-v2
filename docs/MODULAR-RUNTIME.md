# Modular runtime boundary

`src/`, the public page source in `site/`, and `compartilhado/` produce one
unified Site/Guild image. `taverna/` produces the multiplayer Taverna server.
The Site and Guild share one Astro runtime and image; the Taverna server remains
independent and does not share a container, volume or Compose dependency.

The Site signs Taverna tickets and reaches the Taverna through the configured
URL and shared secret contract. It must not import the Taverna server process or
mount its data directory.

Each service owns its Dockerfile and immutable image, runtime file, health
endpoint, smoke tests, release state, rollback metadata and CI jobs. Changes to
a shared contract may run both test suites, but deployments remain isolated.

The Admin API repository owns Caddy and atomically switches the Site and Guild
route snippets to the same Site V2 slot. The `feed.dragaocareca.com` route stays
API-owned and unchanged. The Taverna websocket endpoint remains a separate
Colyseus service behind the gateway.

The Site/Guild workflow publishes one immutable GHCR image and performs one
candidate, unified smoke test, then promotes both route snippets together. The
Taverna pipeline publishes its own immutable image and performs its own
candidate, smoke and promotion stages using
`ops/deploy-taverna-bluegreen.sh`. Its active runtime remains separate.
