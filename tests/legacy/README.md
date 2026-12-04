# Legacy integration references

`pocketbase-permissions.mjs` documents the former PocketBase-owned Guild
authentication and routing contract. It is intentionally excluded from the
active `tests/portal/*.test.mjs` gate because the production Guild now uses the
admin-api, `__Host-dc_guild_session`, the dedicated Guild host, and `/apoio` for
the public supporter pages.

Current authentication, authorization, routing, API adapter, and migration
coverage lives in `tests/portal/`, especially:

- `guild-admin-api-auth.test.mjs`
- `guild-community-api.test.mjs`
- `guild-events.test.mjs`
- `guild-game-protocol.test.mjs`
- `guild-manual-quests.test.mjs`
- `tavern-identity.test.mjs`

Do not restore this file to the active test glob unless it is first rewritten
against the current admin-api contract.
