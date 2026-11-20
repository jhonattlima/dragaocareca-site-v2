# Dragão Careca Site v2

Independent clone of `git@github.com:rodrigomolina14/site-novo-dc.git`, locally named dragaocareca-site-v2. Keep origin and history; ecosystem-specific work is on `ecosystem/preview`. Fetch/merge `origin/main` to receive contributor updates; do not reset the integration branch or rewrite upstream history.

Public website: `site/` (Astro SSR, Node adapter) and `compartilhado/`. Root app is a separate Guild/PocketBase/community product, not required to render podcast episodes. No membership database migration or Guild deployment is authorized by the public-site preview task.

The admin API owns published episode visibility, IDs, media and feeds. This repository adapts the existing `/v1/public` contracts; it must not create a second feed/scheduling owner. Main-domain cutover waits for owner acceptance of the parallel preview.
