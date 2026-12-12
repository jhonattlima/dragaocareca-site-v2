# Guild public integration with admin-api

2026-12-12 architecture update: Guild pages, public Site pages, login and member APIs are served by one Astro runtime and one release. This changes the web runtime boundary only; admin-api contracts, authorization and data ownership remain unchanged. The Taverna Colyseus backend remains separate.

## Public-site changes

`compartilhado/guild-api.ts` contains strict consumer DTOs for members, achievements, films, game definitions and released wiki scrolls. No PocketBase SDK/admin token/cookie is used. The server-only client uses `GUILD_API_BASE_URL`, defaulting to the Guild sibling of `EPISODES_API_BASE_URL` (production `https://api.dragaocareca.com/v1/guild`). `GUILD_URL` is not an API backend URL and must not send the user to a separate Guild host. `GUILD_INTERNAL_URL` no longer selects the obsolete PocketBase public bridge.

- `/guilda`: public members, character names, role labels, imported public avatars and server-computed support medals. Old canonical podcast supporter names remain the fallback if no Guild roster is available; no tenure/profile values are fabricated.
- `/guilda/feitos`: active achievements separated into Guild-wide and game-specific scope.
- `/guilda/filmes`: public film catalog/posters, without pretending private reviews or comments can be edited.
- `/guilda/jogos`: explicit catalog-only status; no playable button until gameplay/auth contracts exist.
- `/api/wiki-scrolls`: released snapshots from `/v1/guild/public/wiki-scrolls`, mapped to the existing public wiki places. Undiscovered content is not requested from raw tables.

The client aggregates pages of100 with a10,000-record bound, checks page offsets and IDs, deduplicates concurrent requests and caches only validated public DTOs for60seconds. Failure retains last valid data with stale status and15second retry; empty successful responses are distinct from failure. No redirect is followed to another backend. URLs reject credentials/unsafe schemes. Uploaded image URLs resolve against the API; the existing seven editorial achievement artworks are shared static assets under `compartilhado/public/guild/achievements` for the standalone site image.

## Unfinished member workflows

Root authentication now delegates Telegram/optional Google OIDC and revocable opaque sessions to admin-api. `src/lib/guild-api.ts` is the explicit HTTP transport; `src/portal/repository.ts` maps only allowlisted domain resources. Legacy import filenames remain for UI compatibility, without loading the PocketBase SDK. No generic PocketBase SDK emulator, admin-token delegation, default login or fake successful writes was added. Member login/session, profile editing, Top5 changes, film ratings/discussions, actual games/XP, proof submission, event participation, push and Taverna tickets require their backend-owned auth/command contracts and a member-app rollout. Public support medals and achievement catalog are not evidence that those writes work.

The GitHub release workflow now builds one Site/Guild image and updates both Caddy route snippets together only after candidate smoke succeeds. The previous Guild container is retained for rollback; it is not a second current product runtime.

## Validation

`npm run check`, `npm run build`, `npm run test:portal`, `npm run test:arcade`, `node --test tests/ci/public-site-release-workflow.test.mjs`, and `scripts/smoke-unified-site.mjs` cover the combined release and existing public contract/regression behavior. Actual backup import/XP/file permissions belong to API verification, not frontend recalculation.

## Member identity implementation (phase24, not deployed)

The root server consumes `/auth/providers`, `/auth/oidc/start`, `/auth/oidc/finish`, `/me` and `/auth/logout`. HTTPS uses `__Host-dc_guild_session` (HttpOnly, Secure, SameSite=Lax); HTTP local development uses a separate cookie name. PKCE/state cookies are host-only and callback return URLs reject controls, backslashes and external destinations. No member token is put into browser storage or exposed to client components. Private files stream through authenticated `/api/guild-file/:id`, never the old public PB media ingress.

Configure root-server `GUILD_API_BASE_URL` for backend requests and `GUILD_PUBLIC_API_BASE_URL` for public file URLs when an internal Docker API hostname is used. `PORTAL_ENABLED` retains its existing gate. Provider secrets live only in admin-api. Community, games and Taverna use explicit Guild API contracts. The API owns notification schedules, inbox state, subscription ownership and delivery leases; `/api/internal/push` is a server-only VAPID transport and acknowledges the API lease after each attempt. Imported subscriptions without an explicit preview origin remain dormant and are never replayed.

Validation: root `npm run check` has zero errors; `node --experimental-strip-types --test tests/portal/ecosystem-*.test.mjs tests/portal/guild-admin-api-auth.test.mjs` passes18cases (13public +5auth). Tests use synthetic provider responses and cover callback state, secure cookies, safe redirects and per-request session isolation.

## Community adapter checkpoint (phase25, not deployed)

Own-profile images now upload through purpose-bound `/files/upload` before the profile patch; explicit removal clears avatar_file_id. Administration uses `/admin/members` even when editing the administrator's own account, while member sheet edits use `/me/profile`. Pre-registration no longer generates PocketBase passwords or placeholder email identities. Contact email and admin email-presence flags use the new explicit paths. Imported public media links resolve canonical API file IDs through an allowlisted lookup. Review public projection and own history use separate endpoints; XP ledger aliases are adapted only in the consumer DTO.

The root check/build and21focused public/auth/community tests pass. Full Filmão rooms, achievements/catalog administration, birthdays, games/quests, push and Taverna are still under migration; this is not evidence of a complete member deployment. Production rollout remains after full parity and migration rehearsal.

## Community parity evidence (2026-11-25)

Catalog/award administration, full Filmão conversation/watch commands and birthday visibility/walls now consume explicit admin-api routes. Nested film/person image URLs are adapted to the public API origin; editorial portrait assets are shared with the public build. Root wiki requests now use only released API snapshots. The public achievement adapter omits unsupported sort keys instead of widening the established API pagination contract.

Isolated end-to-end verification is reproducible after building both repositories:

```sh
node scripts/verify-guild-admin-preview.cjs --api-dir /absolute/api --database /absolute/frozen-imported-copy.sqlite --files /absolute/imported-files
```

Never point it at a live database. It copies the provided snapshot to a restricted OS temp directory, migrates only that copy, issues a synthetic session, renders16member/admin pages and tests two actual form-to-API mutation journeys. Finally it stops both test servers and removes the copied database. It does not authenticate a real Telegram user or modify production.24focused consumer cases cover public/auth/community/media DTOs; games/quests, ranking, push and Taverna remain separate migration slices.
