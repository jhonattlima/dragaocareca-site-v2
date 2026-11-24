# Guild public integration with admin-api

2026-11-24. Public V2 now consumes admin-api Guild contracts; independent member app in root still requires its own migration of authentication/commands. This document does not claim those workflows are functional.

## Public-site changes

`compartilhado/guild-api.ts` contains strict consumer DTOs for members, achievements, films, game definitions and released wiki scrolls. No PocketBase SDK/admin token/cookie is used. `site/src/lib/guild-api.ts` creates the server-only client with `GUILD_API_BASE_URL`, defaulting to the Guild sibling of `EPISODES_API_BASE_URL` (production `https://api.dragaocareca.com/v1/guild`). `GUILD_URL` remains the member-app navigation address; it is not the backend URL. `GUILD_INTERNAL_URL` no longer selects the obsolete PocketBase public bridge.

- `/guilda`: public members, character names, role labels, imported public avatars and server-computed support medals. Old canonical podcast supporter names remain the fallback if no Guild roster is available; no tenure/profile values are fabricated.
- `/guilda/feitos`: active achievements separated into Guild-wide and game-specific scope.
- `/guilda/filmes`: public film catalog/posters, without pretending private reviews or comments can be edited.
- `/guilda/jogos`: explicit catalog-only status; no playable button until gameplay/auth contracts exist.
- `/api/wiki-scrolls`: released snapshots from `/v1/guild/public/wiki-scrolls`, mapped to the existing public wiki places. Undiscovered content is not requested from raw tables.

The client aggregates pages of100 with a10,000-record bound, checks page offsets and IDs, deduplicates concurrent requests and caches only validated public DTOs for60seconds. Failure retains last valid data with stale status and15second retry; empty successful responses are distinct from failure. No redirect is followed to another backend. URLs reject credentials/unsafe schemes. Uploaded image URLs resolve against the API; the existing seven editorial achievement artworks are shared static assets under `compartilhado/public/guild/achievements` for the standalone site image.

## Unfinished member workflows

Root `src/portal/repository.ts` and root auth still depend on PocketBase. No generic PocketBase SDK emulator, admin-token delegation, default login or fake successful writes was added. Member login/session, profile editing, Top5 changes, film ratings/discussions, actual games/XP, proof submission, event participation, push and Taverna tickets require their backend-owned auth/command contracts and a member-app rollout. Public support medals and achievement catalog are not evidence that those writes work.

Legacy member-app redirects remain untouched, and the root Guild product is not silently included in the public preview. Main-domain cutover and legacy decommissioning still require the existing manual acceptance.

## Validation

`npm run site:check`, `npm run site:build` and `node --experimental-strip-types --test tests/portal/ecosystem-*.test.mjs` cover13 public contract/regression cases, including pagination, outages, privacy-oriented projection, no credentials, unsafe links, game availability and achievement scope. Actual backup import/XP/file permissions belong to API verification, not frontend recalculation.
