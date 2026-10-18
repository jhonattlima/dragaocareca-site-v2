/// <reference path="../pb_data/types.d.ts" />
// Filmão: the poster shelf, a film's room (GET, with ?v= for "anything new?" and ?visit=1 on arrival, which
// refreshes TMDB data) and what members do in it (POST: seen, say, react, remove, progress). Called by the Astro server with the member's token.
// Handlers run in isolated contexts, so the work lives in lib/filmao.js.
routerAdd('GET', '/api/dc/filmao', e => require(__hooks + '/lib/filmao.js').shelf(e), $apis.requireAuth('dc_profiles'));
routerAdd('GET', '/api/dc/filmao/{slug}', e => require(__hooks + '/lib/filmao.js').load(e), $apis.requireAuth('dc_profiles'));
routerAdd('POST', '/api/dc/filmao/{slug}', e => require(__hooks + '/lib/filmao.js').act(e), $apis.requireAuth('dc_profiles'));
