import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [siteCss, guildCss, gameCss] = await Promise.all([
  read('../../compartilhado/site.css'),
  read('../../src/guild/guild.css'),
  read('../../src/guild/games/games.css'),
]);

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
    : {}),
});
const page = await browser.newPage();

test.after(async () => {
  await browser.close();
});

async function loadFixture(html, width, height, styles = [siteCss]) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  for (const content of styles) await page.addStyleTag({ content });
}

test('word game stays readable and can scroll keyboard above the fixed mobile tabs', async () => {
  const keys = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map(row =>
    `<div class="pal-row">${[...row].map(key => `<button class="pal-key">${key}</button>`).join('')}</div>`,
  ).join('');
  const lines = Array.from({ length: 6 }, () =>
    `<div class="pal-line">${Array.from({ length: 5 }, () => '<div class="pal-tile">A</div>').join('')}</div>`,
  ).join('');
  const html = `<body class="site guild-app"><header class="ga-top">Guilda</header><main class="ga-main"><section class="game-page"><div class="pal"><div class="pal-grid">${lines}</div><div class="pal-keys">${keys}</div></div></section></main><nav class="ga-tabs"><a href="#">Um</a><a href="#">Dois</a><a href="#">Três</a><a href="#">Quatro</a><a href="#">Mais</a></nav></body>`;
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844]]) {
    await loadFixture(html, width, height, [siteCss, guildCss, gameCss]);
    const tileWidth = await page.locator('.pal-tile').first().evaluate(el => el.getBoundingClientRect().width);
    const firstKeyWidth = await page.locator('.pal-key').first().evaluate(el => el.getBoundingClientRect().width);
    assert.ok(tileWidth >= 45, `${width}x${height}: expected readable tile width, got ${tileWidth}px`);
    assert.ok(firstKeyWidth >= 27, `${width}x${height}: expected a usable keyboard target, got ${firstKeyWidth}px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${width}x${height}: game must not overflow horizontally`);

    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const lastKey = await page.locator('.pal-key').last().boundingBox();
    const tabsTop = await page.locator('.ga-tabs').evaluate(el => el.getBoundingClientRect().top);
    assert.ok(lastKey.y + lastKey.height <= tabsTop + 1, `${width}x${height}: last keyboard row must be reachable above fixed tabs`);
  }
});

test('compact login displays both provider actions within 360x640', async () => {
  const html = `<body class="site gate-page"><header class="gate-bar">Marca</header><main><section class="gate"><div class="wrap gate-grid"><div class="gate-intro"><h1>Entrar na Guilda</h1></div><div class="gate-card"><div class="gate-crest"></div><p class="gate-lead">Escolha uma forma de entrar</p><form><button class="btn gate-telegram">Entrar com Telegram</button></form><p class="gate-or"><span>ou</span></p><form><button class="btn gate-google">Entrar com Google</button></form><div class="gate-foot">Ajuda</div></div></div></section></main></body>`;
  for (const [width, height] of [[360, 640], [390, 844]]) {
    await loadFixture(html, width, height);
    for (const selector of ['.gate-telegram', '.gate-google']) {
      const button = await page.locator(selector).boundingBox();
      assert.ok(button, `${selector} is rendered`);
      assert.ok(button.width > 0 && button.height > 0, `${selector} is visible`);
      assert.ok(button.y >= 0 && button.y + button.height <= height, `${selector} fits in the first ${width}x${height} viewport`);
    }
  }
});

test('podcast episode jump works and aggregator links have 44px mobile hit areas', async () => {
  const html = `<body class="site"><main><header class="page-head"><p class="actions podcast-list-jump"><a class="btn btn-gold" href="#episodios">Explorar episódios</a></p><div class="platform-row"><a href="#spotify">Spotify</a><a href="#apple">Apple Podcasts</a></div></header><section id="episodios" style="margin-top:1600px">Episódios</section></main></body>`;
  for (const [width, height] of [[360, 640], [390, 844]]) {
    await loadFixture(html, width, height);
    await page.getByRole('link', { name: 'Explorar episódios' }).click();
    assert.equal(new URL(page.url()).hash, '#episodios');
    for (const link of await page.locator('.platform-row a').all()) {
      const boxHeight = await link.evaluate(el => el.getBoundingClientRect().height);
      assert.ok(boxHeight >= 44, `aggregator link at ${width}x${height} must be at least 44px high, got ${boxHeight}px`);
    }
  }
});

test('Guilda quick index reaches benefits, levels and joining sections', async () => {
  const html = `<body class="site"><main><section class="guild-hero"><nav class="guild-quick-links"><a href="#beneficios">Benefícios</a><a href="#cargos">Cargos</a><a href="#fazer-parte">Como entrar</a></nav></section><section id="beneficios" style="margin-top:1600px">Benefícios</section><section id="cargos">Cargos</section><section id="fazer-parte">Como entrar</section></main></body>`;
  for (const [width, height] of [[360, 640], [390, 844]]) {
    await loadFixture(html, width, height);
    for (const [name, id] of [['Benefícios', 'beneficios'], ['Cargos', 'cargos'], ['Como entrar', 'fazer-parte']]) {
      await page.getByRole('link', { name }).click();
      assert.equal(new URL(page.url()).hash, `#${id}`);
      assert.equal(await page.locator(`#${id}`).count(), 1);
    }
  }
});
