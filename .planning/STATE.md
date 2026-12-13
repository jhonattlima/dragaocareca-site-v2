# Site v2 State

## Current runtime — 2026-12-13

Site and Guild are integrated into one Astro app and one release. Production
Caddy promotes both route groups to the same Site V2 slot. The separate legacy
Guild container and old Site slots remain only as bounded rollback material
while the ecosystem completes Phase 33's soak and exact retirement checks.
Taverna's Colyseus process remains an independent deployment unit in this repo.

Date: 2026-12-01
Status: Public site V2 deployed on the production main domain after owner acceptance
Upstream baseline: b140bef3a18091523e86dc4882b2778eed393ec4
Branch: main (consolidated from workspace/guilda-v09 on 2026-12-04)

Contract adaptation 2026-11-20: public-site DTO/client/rendering adapted to the existing API only, implementation 4e5f41e plus nullable-media fix c87d532. Production image/source is now c2e8fa6f51b6c514b9b61d7681766d61b329c5ba, including the `/apoio` path reservation required by same-host Guild routing. Site check/build and production route/bundle checks passed. Canonical credits/download/contact/social/supporter/config data render; comments retain historical thread IDs. Contract reference: docs/PUBLIC-API-CONTRACT.md.
Central plan: ../dragaocareca-ecosystem/.planning/quick/261120-kfu-integrar-dragaocareca-site-v2-com-api-e-/261120-kfu-PLAN.md

The root Site and Guild routes are live through the unified Site V2 runtime on the production origin. Verify public API adapters, canonical covers, old episode links and the active release identity on every edge-routing change. Legacy Site/Guild containers are rollback-only until Phase 33 completes.

Verified: site/root Astro checks (zero errors), site build, three offline adapter tests, production-site npm audit (zero advisories), HTTP 200 home/catalog/new+old detail/images/health, desktop browser hash-link navigation and rendered cover with no page errors. Docker is not installed locally; Compose/image validation must run at the VPS rollout gate. See docs/ECOSYSTEM-INTEGRATION.md for remaining parity differences.

Initial preview, superseded by the production release above: https://site-v2.76.13.229.58.nip.io, source e625b7412e3a8d7e0f3eaa0b0926f876a52a1100. The main domain now serves the unified Site/Guild release; keep the preview route and legacy frontend only as bounded rollback references until separately decommissioned.

Guild follow-up 2026-11-24: public admin-api adapter, roster and achievement/film/game catalog pages implemented and checked locally. Released wiki snapshots now use admin-api rather than PocketBase. Legacy member-app/auth redirects unchanged; full member command migration is separate. See docs/GUILD-ADMIN-API.md. Deployment state will be recorded after rollout.

The full Guild v0.9 migration continues in the coordinated worktree; canonical planning is in the ecosystem. See [GUILD-V09.md](GUILD-V09.md) for current consumer ownership and local verification.

## Modular runtime follow-up — 2026-12-11

Decision: keep Site/Guild and Taverna in this repository, with Site/Guild as
one Astro runtime and Taverna as an independent Colyseus runtime. Their images,
health checks, release state, rollback paths and CI jobs remain separate. The
Admin API repository owns production Caddy and ingress configuration.

Next focus: complete the ecosystem-owned shared-stack retirement. Do not add
sibling services to the Site V2 Compose file; cross-service communication uses
documented URLs/secrets only.

Taverna standalone runtime proof: `ops/docker-compose.taverna.yml` was checked
with Docker, the Taverna typecheck and all 85 Taverna tests passed locally. A
parallel VPS instance was started at `/srv/dragaocareca/taverna-standalone`
using its own network, volume and port `18082`; `/saude` returned `ok: true`.
The production Taverna route remains unchanged until its immutable image and
blue-green pipeline are wired to the repository.

Taverna deployment completed: workflow `48719826421` validated the typecheck
and all 85 tests, published and attested the immutable image, started the green
candidate, passed `/saude`, and promoted the runtime on the VPS. The active
standalone release uses its own network/volume and is running on isolated port
`18083`. Public gateway remapping remains intentionally grouped with the later
gateway migration so API, Admin and feed routes are preserved.
