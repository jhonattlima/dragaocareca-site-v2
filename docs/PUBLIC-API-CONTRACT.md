# V2 as consumer of the established public API

The API is unchanged. `compartilhado/public-api.ts` declares its existing DTOs, validates incoming responses and owns the HTTP boundary. `episodes.ts` provides a display model plus the intact detail DTO in `source`; derived labels/routes never require a new backend field. `site/src/lib/public-site.ts` consumes existing metadata endpoints with coalesced cache and last-valid-response fallback.

| Existing endpoint | Existing data | V2 use |
|---|---|---|
| `/v1/public/episodes` | episodeId/title/summary/pubDate/guests/pageUrl, nullable media | Catalog/search/cards; API ID distinct from editorial number |
| `/v1/public/episodes/:episodeId` | authors, structured guests/music links, citations, cover credits, nullable duration/download/trailer/embeds | Detail/player/credits/download; all source fields preserved |
| `/v1/public/about` | title/description | Brand and default description |
| `/v1/public/contact` | email/characterSheetsBaseUrl | Contact form/footer and character-sheet links |
| `/v1/public/site-config` | page size, support/contact defaults, disqus.shortName, transitionTimeMs | API page size; comments configuration; complete config retained (v2 has no old carousel) |
| `/v1/public/social` | provider-keyed URLs | Platform/YouTube/social links; only labels/icons are local presentation |
| `/v1/public/contacts` | authors, character, social contact maps | Author and character profile contact links |
| `/v1/public/supporters` | supportUrl/supporters names | Support links and public supporter list; no fabricated avatar, role or support duration |

No legacy PHP path, new server endpoint, schema/data rewrite, admin credentials or PocketBase is needed for these flows. Existing root Guild authentication and wiki-scroll data are separate features with no matching podcast public contract; they are not mapped to admin login or fake backend fields. Editorial art/wiki/campaign content remains local.

Reference URLs accept HTTP(S) only; unsafe schemes and embedded credentials are not emitted. Summary text stays escaped, with HTTP(S) URLs linkified instead of removed. Images use the API's canonical coverUrl under the configured media origin. Supplied spotifyEmbedUrl/youtubeEmbedUrl are respected rather than guessed filenames or provider embed configuration. Backend 404s remain unavailable, not re-created from local metadata.

Comments preserve the old frontend identity `episode_<API ID>_prod` and URL `https://dragaocareca.com/episode_<API ID>`. They load only on the user's button action and use API-configured Disqus shortName. Browser tests stub the external loader to verify exact thread identity without creating provider-side effects.

Validation: exact-shaped offline fixtures, malformed DTO/unsafe link checks, cache/concurrency and invalid-refresh fallback; read-only production catalog (370 rows), samples 1/12/369/370 and all six site endpoints; Astro checks/build; browser credit/download/supporter/configured-thread rendering. API repository commit and pre-existing diff fingerprint are checked unchanged. Deployment updates site-v2 only, keeping main-domain routing and API containers untouched.
