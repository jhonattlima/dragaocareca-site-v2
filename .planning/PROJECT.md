# Dragão Careca Site v2

## Current runtime decision — 2026-12-12

The public Site and Guild are pages/areas of one Astro application, not separate
web products. Root `src/` owns the unified SSR app; public page source under
`site/src/pages/` is imported by route adapters in `src/pages/`. One image,
container, health/release identity and CI/CD workflow serves both. Keep the
admin-api contracts and authentication callbacks unchanged. The Taverna UI is
part of this app; its Colyseus server remains a separate service. See
`docs/ECOSYSTEM-INTEGRATION.md` and the central runtime integration proposal.

Independent clone of `git@github.com:rodrigomolina14/site-novo-dc.git`, locally named dragaocareca-site-v2. Keep origin and history; ecosystem-specific work is on `ecosystem/preview`. Fetch/merge `origin/main` to receive contributor updates; do not reset the integration branch or rewrite upstream history.

Public website: `site/` (Astro SSR, Node adapter) and `compartilhado/`. Root app contains the Guild pages and shares the same Astro app, image, origin, build, and blue/green release with the public Site.

## Runtime modularization decision — 2026-12-11

The Site/Guild Astro app and Taverna Colyseus server have separate deployment
units. Each has its own image, runtime definition, health check, release state,
rollback path and CI jobs. The Site V2 pipeline does not start or rebuild the
Taverna server, and the Taverna pipeline does not start or rebuild Site/Guild.

The production gateway and route configuration are owned by the Admin API
repository. This repository requests atomic Site/Guild route promotion through
that API-owned interface. The old shared deployment project is retained only
as rollback/reference material during its retirement window; it is not the
active gateway or release owner.

The admin API owns published episode visibility, IDs, media and feeds. This repository adapts the existing `/v1/public` contracts; it must not create a second feed/scheduling owner. Owner acceptance and the main-domain cutover were completed on 2026-12-01; `feed.dragaocareca.com` remains API-owned and independently routed.

Owner constraint for the current integration: adapt V2 to the established API without any API code changes. Public DTOs and validation live in `compartilhado/public-api.ts`; all site metadata comes from existing public endpoints via `site/src/lib/public-site.ts`. Keep the exact detail DTO alongside any presentation model, including structured credits and nullable fields. See `docs/PUBLIC-API-CONTRACT.md`. Do not add API fields or redirect Guild authentication into admin login to accommodate this frontend.

## Guild follow-up — 2026-11-24

The owner authorized the Guild schema/API and migration follow-up, superseding the initial no-API-change restriction for this separate Guild scope. Public-site adapters now target `/v1/guild/public/*`; see `docs/GUILD-ADMIN-API.md`. Existing podcast contracts remain unchanged. Root member-app auth and commands still need migration; do not infer they are operational from the public adapter.
