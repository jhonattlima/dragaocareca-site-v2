import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// The daily games are CommonJS written for PocketBase's JSVM: stand in for its globals and load them as-is.
const hooks = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../pocketbase/pb_hooks');
let rows = [];
let calls = 0;
Object.assign(globalThis, { __hooks: hooks, $os: { getenv: () => '' }, $http: { send: () => { calls++; return { statusCode: 200, json: rows }; } } });
const require = createRequire(import.meta.url);
const common = require(`${hooks}/lib/games/common.js`);
const { GAMES } = require(`${hooks}/lib/games.js`);
const { QUESTS } = require(`${hooks}/lib/quests.js`);

const store = () => { const map = new Map(); return { get: key => map.get(key), set: (key, value) => map.set(key, value) }; };
const fakeApp = () => ({ store: (s => () => s)(store()), logger: () => ({ warn() {} }) });
const member = (attribute, abilities = []) => ({ getInt: name => (name === 'attribute' ? attribute : 0), getString: name => (name === 'abilities' ? JSON.stringify(abilities) : '') });
const play = (game, day, ctx = {}) => game.start(game.puzzle(day, ctx), ctx);
const refusal = message => error => error.game === true && message.test(error.message);

test('o dia dos jogos vira à meia-noite de Brasília', () => {
  assert.equal(common.today(Date.parse('2026-10-18T02:59:59Z')), '2026-10-17');
  assert.equal(common.today(Date.parse('2026-10-18T03:00:00Z')), '2026-10-18');
  assert.equal(common.dayNumber('2026-01-01'), 1);
  assert.equal(common.dayStart('2026-10-18'), Date.parse('2026-10-18T03:00:00Z'));
  assert.equal(common.fold('Poção do Dragão'), 'POCAO DO DRAGAO');
});

test('cada jogo diário tem uma quest no quadro, que só paga pelo jogo', () => {
  for (const key of Object.keys(GAMES)) {
    const quest = QUESTS.find(item => item.key === key);
    assert.ok(quest, key);
    assert.equal(quest.kind, 'game');
    assert.equal(quest.href, `/jogos/${key}`);
    assert.equal(quest.xp, GAMES[key].xp);
  }
});

test('Palavra do Dragão: pistas por letra, dica depois do terceiro erro e XP pela tentativa', () => {
  const game = GAMES.palavra;
  const state = play(game, '2026-10-18');
  const key = common.fold(state.puzzle.word);
  assert.equal(game.view(state).word, '');
  assert.equal(game.view(state).hint, '');
  assert.throws(() => game.move(state, { guess: 'X'.repeat(key.length + 1) }), refusal(/letras/));
  const wrong = 'Z'.repeat(key.length);
  game.move(state, { guess: wrong });
  assert.throws(() => game.move(state, { guess: wrong.toLowerCase() }), refusal(/já tentou/));
  game.move(state, { guess: 'Y'.repeat(key.length) });
  assert.equal(game.view(state).hint, '');
  game.move(state, { guess: 'W'.repeat(key.length) });
  assert.notEqual(game.view(state).hint, '');
  assert.equal(game.result(state).finished, false);
  const last = game.move(state, { guess: state.puzzle.word.toLowerCase() });
  assert.deepEqual(last.marks, new Array(key.length).fill(2));
  assert.deepEqual(game.result(state), { finished: true, score: 3, total: 6, xp: 9 });
  assert.equal(game.view(state).word, state.puzzle.word);
  assert.throws(() => game.move(state, { guess: wrong }), refusal(/decidida/));
});

test('Palavra do Dragão conta letras repetidas como o original e paga 2 XP numa derrota', () => {
  const game = GAMES.palavra;
  const state = game.start({ n: 1, word: 'BARÃO', hint: '' });
  assert.deepEqual(game.move(state, { guess: 'AABBB' }).marks, [1, 2, 1, 0, 0]);
  assert.deepEqual(game.move(state, { guess: 'baroa' }).marks, [2, 2, 2, 1, 1]);
  for (const guess of ['CCCCC', 'DDDDD', 'EEEEE', 'FFFFF']) game.move(state, { guess });
  assert.deepEqual(game.result(state), { finished: true, score: 0, total: 6, xp: 2 });
  assert.equal(game.view(state).won, false);
});

test('as palavras têm de 4 a 8 letras e não se repetem', () => {
  const seen = new Set();
  for (let day = 1; day <= 60; day++) {
    const date = new Date(Date.parse('2026-01-01T00:00:00Z') + (day - 1) * 86400000).toISOString().slice(0, 10);
    const { word } = GAMES.palavra.puzzle(date);
    assert.ok(common.fold(word).length >= 4 && common.fold(word).length <= 8, word);
    seen.add(word);
  }
  assert.ok(seen.size >= 40);
});

test('Desafio do Mestre: atributo da ficha, habilidade que combina e dado rolado no servidor', t => {
  const game = GAMES.desafio;
  const auth = member(5, [{ kind: 'classe', name: 'Pancada', effect: '', focus: 'fisico' }, { kind: 'especial', name: 'Ideia', effect: '', focus: 'mental', limit: 'Só de dia.' }]);
  const ctx = { auth };
  const state = play(game, '2026-10-18', ctx);
  const view = game.view(state, ctx);
  assert.equal(view.fisico.power, 5);
  assert.equal(view.mental.power, 2);
  assert.equal(view.roll, null);
  assert.throws(() => game.move(state, { approach: 'voar' }, ctx), refusal(/Escolha/));
  assert.throws(() => game.move(state, { approach: 'fisico', ability: 'especial' }, ctx), refusal(/não combina/));
  assert.throws(() => game.move(state, { approach: 'fisico', ability: 'especie' }, ctx), refusal(/ficha/));
  t.mock.method(Math, 'random', () => 0.5); // a 4
  const roll = game.move(state, { approach: 'fisico', ability: 'classe' }, ctx);
  assert.equal(roll.total, 4 + 5 + 2);
  assert.equal(roll.outcome, 'sucesso');
  assert.deepEqual(game.result(state), { finished: true, score: 4, total: 6, xp: 10 });
  assert.match(game.view(state, ctx).roll.story, /\S/);
  assert.throws(() => game.move(state, { approach: 'mental' }, ctx), refusal(/já rolou/));
});

test('no Desafio, o 6 sempre vence, o 1 sempre falha e quase acertar custa caro', t => {
  const game = GAMES.desafio;
  const ctx = { auth: member(2) };
  const roll = random => { t.mock.method(Math, 'random', () => random); const state = play(game, '2026-10-19', ctx); game.move(state, { approach: 'fisico' }, ctx); return { state, roll: state.roll }; };
  assert.equal(roll(0.99).roll.outcome, 'critico');
  assert.equal(roll(0).roll.outcome, 'desastre');
  const scene = game.puzzle('2026-10-19');
  const near = roll((scene.fisico.dc - 2 - 2 - 1) / 6 + 0.01);
  if (near.roll.die > 1 && near.roll.die < 6 && near.roll.total < near.roll.dc) assert.match(game.view(near.state, ctx).roll.cost, /\S/);
  for (let day = 1; day <= 21; day++) {
    const date = new Date(Date.parse('2026-01-01T00:00:00Z') + (day - 1) * 86400000).toISOString().slice(0, 10);
    const item = game.puzzle(date);
    for (const name of ['fisico', 'mental']) assert.ok(item[name].label && item[name].win && item[name].lose && item[name].dc >= 6 && item[name].dc <= 10, item.title);
  }
});

const episodes = Array.from({ length: 30 }, (_, i) => ({
  episodeId: i + 1,
  title: `${i % 3 ? 'Na Taverna: ' : ''}Causo número ${i + 1}${i % 4 === 0 ? ` feat. Convidado ${i}` : ''} | DC ${i + 100}`,
  summary: `🎧 No episódio de hoje do Dragão Careca:\n\nTexto.\n\nDestaques do episódio:\n• O momento inesquecível número ${i + 1} da guilda inteira.\n• Outro destaque bem comprido do episódio ${i + 1}.\n\nFim.`,
  pubDate: new Date(Date.parse('2026-01-01T12:00:00Z') + i * 7 * 86400000).toISOString(),
  guests: i % 4 === 0 ? [{ name: `Convidado ${i}` }] : [],
  audioUrl: `https://audio.example/${i + 1}.mp3`,
}));

test('Trívia do Episódio: perguntas tiradas dos episódios, sem gabarito antes de responder', () => {
  rows = episodes; calls = 0;
  const game = GAMES.trivia;
  const ctx = { app: fakeApp() };
  const day = '2026-06-10';
  const state = play(game, day, ctx);
  assert.deepEqual(game.puzzle(day, ctx), state.puzzle, 'o mesmo dia gera as mesmas perguntas');
  assert.equal(calls, 1, 'a lista de episódios fica guardada');
  const questions = state.puzzle.questions;
  assert.equal(questions.length, 5);
  for (const item of questions) {
    assert.ok(item.answer >= 0 && item.answer < item.options.length);
    assert.equal(new Set(item.options).size, item.options.length);
    assert.ok(Date.parse(episodes[item.ep.id - 1].pubDate) < common.dayStart(day), 'só episódios já lançados');
    assert.doesNotMatch(item.options.join(' '), /feat\.|DC \d/);
  }
  const view = game.view(state);
  assert.equal(JSON.stringify(view).includes('"answer"'), false);
  let right = 0;
  questions.forEach((item, i) => { const pick = i % 2 ? item.answer : (item.answer + 1) % item.options.length; if (pick === item.answer) right++; assert.equal(game.move(state, { answer: pick }).right, pick === item.answer); });
  assert.deepEqual(game.result(state), { finished: true, score: right, total: 5, xp: right * 3 });
  assert.equal(game.view(state).answered[1].answer, questions[1].answer);
  assert.throws(() => game.move(state, { answer: 0 }), refusal(/acabaram/));
});

test('a Trívia avisa quando o arquivo de episódios está fora do ar', () => {
  rows = []; calls = 0;
  assert.throws(() => GAMES.trivia.puzzle('2026-06-10', { app: fakeApp() }), refusal(/arquivo de episódios/));
});

test('Quem disse?: cinco falas com quatro aventureiros cada, sem revelar quem antes da resposta', () => {
  const game = GAMES['quem-disse'];
  const state = play(game, '2026-10-18', { app: fakeApp() });
  assert.equal(state.puzzle.rounds.length, 5);
  for (const round of state.puzzle.rounds) { assert.equal(round.options.length, 4); assert.equal(new Set(round.options).size, 4); }
  assert.equal(JSON.stringify(game.view(state)).includes('"answer"'), false);
  assert.throws(() => game.move(state, { answer: 9 }), refusal(/Escolha/));
  for (const round of state.puzzle.rounds) game.move(state, { answer: round.answer });
  assert.deepEqual(game.result(state), { finished: true, score: 5, total: 5, xp: 10 });
});
