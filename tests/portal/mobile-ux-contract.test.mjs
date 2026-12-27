import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

const [gameCss, siteCss, loginPage, podcastPage, guildPage] = await Promise.all([
  read('../../src/guild/games/games.css'),
  read('../../compartilhado/site.css'),
  read('../../src/pages/login.astro'),
  read('../../site/src/pages/podcast/index.astro'),
  read('../../site/src/pages/apoio/index.astro'),
]);

test('compact word-game board is width-sized and keyboard has usable minimum targets', () => {
  assert.match(gameCss, /\.pal-grid[^\n]*100vw/);
  assert.doesNotMatch(gameCss, /100svh\s*-\s*545px/, 'tile size must not collapse with short viewport height');
  assert.match(gameCss, /\.pal-key\s*\{[^}]*min-width:\s*27px/s);
  assert.match(gameCss, /\.pal-key\.is-wide\s*\{[^}]*min-width:\s*34px/s);
});

test('podcast page provides a visible jump link to the episode list', () => {
  assert.match(podcastPage, /class="actions podcast-list-jump"[\s\S]*?href="#episodios"[\s\S]*?Explorar episódios/);
  assert.match(podcastPage, /id="episodios"/);
});

test('compact login spacing targets the layout while both provider actions remain available', () => {
  assert.match(siteCss, /@media\s*\(max-width:\s*560px\)\s*and\s*\(max-height:\s*720px\)[\s\S]*?\.gate-page \.gate-card/);
  assert.match(loginPage, /action="\/auth\/telegram"[\s\S]*?Entrar com Telegram/);
  assert.match(loginPage, /action="\/auth\/google"[\s\S]*?Entrar com Google/);
});

test('podcast aggregator links retain a minimum 44px hit area and visible keyboard focus', () => {
  assert.match(siteCss, /\.platform-row a\s*\{[^}]*min-height:\s*44px/s);
  assert.match(siteCss, /\.platform-row a:focus-visible\s*\{[^}]*outline:/s);
});

test('Guilda intro shortcuts have matching stable section destinations', () => {
  for (const [label, id] of [['Benefícios', 'beneficios'], ['Cargos', 'cargos'], ['Como entrar', 'fazer-parte']]) {
    assert.match(guildPage, new RegExp(`<a href="#${id}">${label}<\\/a>`));
    assert.match(guildPage, new RegExp(`id="${id}"`));
  }
});
