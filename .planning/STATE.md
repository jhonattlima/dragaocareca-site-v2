# Site v2 State

Date: 2026-11-20
Status: Public-site integration verified locally; isolated VPS preview awaiting exact-command approval
Upstream baseline: b140bef3a18091523e86dc4882b2778eed393ec4
Branch: ecosystem/preview
Central plan: ../dragaocareca-ecosystem/.planning/quick/261120-kfu-integrar-dragaocareca-site-v2-com-api-e-/261120-kfu-PLAN.md

Do not deploy the root Guild stack or replace the live frontend. Verify public API adapter, canonical covers, old episode links, build and independent preview health. Manual preview acceptance precedes domain cutover and legacy decommissioning.

Verified: site/root Astro checks (zero errors), site build, three offline adapter tests, production-site npm audit (zero advisories), HTTP 200 home/catalog/new+old detail/images/health, desktop browser hash-link navigation and rendered cover with no page errors. Docker is not installed locally; Compose/image validation must run at the VPS rollout gate. See docs/ECOSYSTEM-INTEGRATION.md for remaining parity differences.
