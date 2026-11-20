# Site v2 State

Date: 2026-11-20
Status: Public-site preview deployed and verified; awaiting owner manual acceptance
Upstream baseline: b140bef3a18091523e86dc4882b2778eed393ec4
Branch: ecosystem/preview
Central plan: ../dragaocareca-ecosystem/.planning/quick/261120-kfu-integrar-dragaocareca-site-v2-com-api-e-/261120-kfu-PLAN.md

Do not deploy the root Guild stack or replace the live frontend. Verify public API adapter, canonical covers, old episode links, build and independent preview health. Manual preview acceptance precedes domain cutover and legacy decommissioning.

Verified: site/root Astro checks (zero errors), site build, three offline adapter tests, production-site npm audit (zero advisories), HTTP 200 home/catalog/new+old detail/images/health, desktop browser hash-link navigation and rendered cover with no page errors. Docker is not installed locally; Compose/image validation must run at the VPS rollout gate. See docs/ECOSYSTEM-INTEGRATION.md for remaining parity differences.

Production preview: https://site-v2.76.13.229.58.nip.io. Image/source ref e625b7412e3a8d7e0f3eaa0b0926f876a52a1100. VPS image build, Compose/Caddy validation, private health, HTTPS/noindex and old/new routes passed. Desktop browser verified legacy hash URL, loaded cover and actual audio playback without page errors. Old frontend/API/Caddy container identities unchanged. Next: owner manual review; do not cut over dragaocareca.com or decommission legacy frontend yet.
