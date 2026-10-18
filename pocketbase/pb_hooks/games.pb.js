/// <reference path="../pb_data/types.d.ts" />
// Daily games: GET shows today's play, POST makes a move. Called by the Astro server with the member's token.
// Handlers run in isolated contexts, so the work lives in lib/games.js.
routerAdd('GET', '/api/dc/games/{game}', e => require(__hooks + '/lib/games.js').handle(e, undefined), $apis.requireAuth('dc_profiles'));
routerAdd('POST', '/api/dc/games/{game}', e => require(__hooks + '/lib/games.js').handle(e, (e.requestInfo().body || {}).move || null), $apis.requireAuth('dc_profiles'));
