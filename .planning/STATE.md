# Site v2 State

Date: 2026-11-20
Status: Public-site preview deployed and verified; awaiting owner manual acceptance
Upstream baseline: b140bef3a18091523e86dc4882b2778eed393ec4
Branch: ecosystem/preview

Contract adaptation 2026-11-20: public-site DTO/client/rendering adapted to the existing API only, implementation 4e5f41e plus nullable-media fix c87d532. Current preview image/source c87d532960d7384fe64177a7d8e3a713b6b0f4c4. API code/commit/pre-existing working diff and API/frontend/Caddy container IDs unchanged. Site check/build and 7 offline tests passed; six metadata endpoints and 370 catalog items validated. Canonical credits/download/contact/social/supporter/config data render; comments retain historical thread IDs (external loader stubbed in tests). New preview healthy; no main-domain cutover. Contract reference: docs/PUBLIC-API-CONTRACT.md.
Central plan: ../dragaocareca-ecosystem/.planning/quick/261120-kfu-integrar-dragaocareca-site-v2-com-api-e-/261120-kfu-PLAN.md

Do not deploy the root Guild stack or replace the live frontend. Verify public API adapter, canonical covers, old episode links, build and independent preview health. Manual preview acceptance precedes domain cutover and legacy decommissioning.

Verified: site/root Astro checks (zero errors), site build, three offline adapter tests, production-site npm audit (zero advisories), HTTP 200 home/catalog/new+old detail/images/health, desktop browser hash-link navigation and rendered cover with no page errors. Docker is not installed locally; Compose/image validation must run at the VPS rollout gate. See docs/ECOSYSTEM-INTEGRATION.md for remaining parity differences.

Initial preview, superseded by the contract release above: https://site-v2.76.13.229.58.nip.io, source e625b7412e3a8d7e0f3eaa0b0926f876a52a1100. Initial image, edge, HTTPS and playback checks passed. Current release is c87d532. Next: owner manual review; do not cut over dragaocareca.com or decommission legacy frontend yet.

Guild follow-up 2026-11-24: public admin-api adapter, roster and achievement/film/game catalog pages implemented and checked locally. Released wiki snapshots now use admin-api rather than PocketBase. Legacy member-app/auth redirects unchanged; full member command migration is separate. See docs/GUILD-ADMIN-API.md. Deployment state will be recorded after rollout.

The full Guild v0.9 migration continues in the coordinated worktree; canonical planning is in the ecosystem. See [GUILD-V09.md](GUILD-V09.md) for current consumer ownership and local verification.
