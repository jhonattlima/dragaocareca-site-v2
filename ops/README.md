# Site V2 standalone runtime

This directory contains the self-contained runtime for the public Site V2.
It starts only `site-v2` and its dedicated Caddy edge. The Admin API, admin UI,
bot, Guild services and Taverna are not Compose dependencies here.

The site reaches episode data and media through the public Admin API URLs in
`.env` (`EPISODES_API_BASE_URL` and `EPISODES_MEDIA_ORIGIN`). Keep those URLs
external when deploying this stack; do not add sibling services to this file.

## Local validation

```bash
cp ops/.env.example ops/.env
# replace SITE_V2_IMAGE with an existing immutable digest
docker compose --env-file ops/.env -f ops/docker-compose.site-v2.yml config --quiet
docker compose --env-file ops/.env -f ops/docker-compose.site-v2.yml up -d
curl --fail http://127.0.0.1:8080/api/health
docker compose --env-file ops/.env -f ops/docker-compose.site-v2.yml down
```

The default ports are `8080` and `8443` so the standalone stack can be
validated beside the current production edge. A future cutover can bind the
public ports only after the existing edge route has been drained.

## Standalone Taverna runtime

The Taverna has a separate Compose file, image, network and persistent volume:

```bash
docker compose --env-file ops/.env -f ops/docker-compose.taverna.yml config --quiet
```

It requires only `TAVERNA_SECRET`, an immutable `TAVERNA_IMAGE` and the public
`GUILD_API_BASE_URL`. It does not start the Site, PocketBase, Admin API or any
other sibling service. Its `/saude` endpoint is the smoke-test contract.

## Production Site and Guild releases

The public Site (`site/`) and Guild app (repository root) are separate images
and release workflows. Each workflow starts the inactive blue/green slot,
checks its health and embedded `RELEASE_SHA`, then asks the Admin API-owned
Caddy contract to switch only that app's route. The two workflows share a
GitHub Actions concurrency group; Caddy's switch command also takes the shared
server lock. A failed public SHA check restores the previous slot.

The Site runtime owns `/` and `/apoio`. The Guild remains on the same public
host at `/membros`, with `/guilda` as a redirect alias. The Taverna UI is
`/membros/taverna`; its static files remain under `/taverna/*` on Guild, while
its independent Colyseus server receives same-origin WebSocket traffic under
`/taverna-ws/*`. No workflow reads or writes
`dragaocareca-deploy` or edits a Caddyfile. Caddy configuration and slot
switches are maintained only in the Admin API repository.

After both releases are live, verify exact artifacts with:

```bash
./ops/verify-production-routes.sh \
  --base-url https://dragaocareca.com \
  --site-sha <40-character-site-commit> \
  --guild-sha <40-character-guild-commit>
```
