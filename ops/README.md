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
