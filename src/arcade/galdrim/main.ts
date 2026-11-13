// The page around the descent: menus, HUD, touch and keyboard, sound, missions and records.
import { Sim, type SimEvent } from './sim.ts';
import { MAGIC, SCORE, PX_PER_M } from './config.ts';
import { BIOMES, regionAt } from './biomes.ts';
import { dailySeed, randomSeed, todayKey } from './rng.ts';
import { Audio } from './audio.ts';
import { activeMissions, settleMissions, settleRecords, freshRecords, MISSIONS, type Progress, type Records } from './missions.ts';
import { startGame, type SlopeScene } from './scene.ts';

const STORE = 'galdrim-na-neve:v2';
type Saved = { records: Records; progress: Progress; sound: boolean; music: boolean };
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (v && v.records && v.progress) return { sound: true, music: true, ...v, records: { ...freshRecords(), ...v.records } };
  } catch { /* first visit or private mode */ }
  return { records: freshRecords(), progress: { done: [] }, sound: true, music: true };
}
const save = (s: Saved) => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* full or blocked */ } };

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const fmt = (n: number) => Math.floor(n).toLocaleString('pt-BR');
const coarse = () => matchMedia('(pointer: coarse)').matches;

export function boot(root: HTMLElement) {
  const saved = load();
  const audio = new Audio();
  audio.sound = saved.sound; audio.music = saved.music;
  let mode: 'menu' | 'run' | 'paused' | 'over' = 'menu';
  let daily = true;
  let scene: SlopeScene | null = null;
  let runSeed = 0;
  let hintsAt = 0;

  // ---------- Scene ----------
  const stage = $('gn-stage');
  startGame(stage, {
    onReady: ready => {
      scene = ready;
      scene.recordM = saved.records.bestM;
      scene.setSim(new Sim(dailySeed(), 'demo'));
      root.classList.add('is-ready');
      // The key art behind the loading menu goes once the slope has faded in over it.
      setTimeout(() => root.classList.add('is-loaded'), 900);
    },
    onEvent: (e, sim) => onEvent(e, sim),
    onFrame: (sim, dt) => onFrame(sim, dt),
  });

  // ---------- Input: right side jumps (hold to flip), left side casts (hold in the air for the ice bridge) ----------
  const held = { jump: new Set<string>(), magic: new Set<string>() };
  const press = (kind: 'jump' | 'magic', who: string) => {
    if (mode !== 'run' || !scene) return;
    const set = held[kind];
    if (set.has(who)) return;
    set.add(who);
    if (set.size === 1) {
      if (kind === 'jump') { scene.controls.jump = true; scene.controls.jumpPressed = true; }
      else { scene.controls.magic = true; scene.controls.magicPressed = true; }
    }
    root.classList.add(`is-${kind}`);
  };
  const release = (kind: 'jump' | 'magic', who: string) => {
    const set = held[kind];
    if (!set.delete(who) || set.size || !scene) return;
    if (kind === 'jump') scene.controls.jump = false;
    else { scene.controls.magic = false; scene.controls.magicReleased = true; }
    root.classList.remove(`is-${kind}`);
  };
  const releaseAll = () => { for (const k of ['jump', 'magic'] as const) for (const who of [...held[k]]) release(k, who); };
  const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyZ']);
  const MAGIC_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyE', 'KeyX', 'ArrowDown', 'KeyS']);
  addEventListener('keydown', e => {
    if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter') && mode !== 'run') return;
    if (JUMP.has(e.code)) { e.preventDefault(); if (!e.repeat) { if (mode === 'run') press('jump', e.code); } return; }
    if (MAGIC_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) press('magic', e.code); return; }
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') { if (mode === 'run') pause(); else if (mode === 'paused') resume(); }
    else if (e.code === 'KeyM') toggleSound();
    else if (e.code === 'KeyR' && (mode === 'run' || mode === 'paused' || mode === 'over')) start(daily);
    else if (e.code === 'Enter' && mode === 'over') start(daily);
  });
  addEventListener('keyup', e => { if (JUMP.has(e.code)) release('jump', e.code); else if (MAGIC_KEYS.has(e.code)) release('magic', e.code); });
  const zone = (e: PointerEvent): 'jump' | 'magic' => (e.button === 2 || e.clientX < root.clientWidth * 0.4 ? 'magic' : 'jump');
  const pointers = new Map<number, 'jump' | 'magic'>();
  root.addEventListener('pointerdown', e => {
    if (mode !== 'run' || (e.target as HTMLElement).closest('button, a, .gn-panel')) return;
    e.preventDefault();
    const k = zone(e);
    pointers.set(e.pointerId, k);
    press(k, `p${e.pointerId}`);
    if (e.pointerType === 'touch') root.classList.add('is-touch');
  });
  const up = (e: PointerEvent) => { const k = pointers.get(e.pointerId); if (!k) return; pointers.delete(e.pointerId); release(k, `p${e.pointerId}`); };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', e => { if (mode === 'run') e.preventDefault(); });
  addEventListener('blur', () => { releaseAll(); if (mode === 'run') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { releaseAll(); if (mode === 'run') pause(); audio.suspend(); } else audio.resume(); });

  // ---------- Screens ----------
  const screens = { menu: $('gn-menu'), pause: $('gn-pause'), results: $('gn-results'), help: $('gn-help') };
  const show = (which: keyof typeof screens | null) => { for (const [k, el] of Object.entries(screens)) el.hidden = k !== which; };
  const hud = $('gn-hud');

  function start(isDaily: boolean) {
    audio.init();
    daily = isDaily;
    runSeed = isDaily ? dailySeed() : randomSeed();
    releaseAll();
    const sim = new Sim(runSeed, 'run');
    scene?.setSim(sim);
    if (scene) { scene.paused = false; scene.recordM = saved.records.bestM; }
    mode = 'run';
    show(null);
    hud.hidden = false;
    root.classList.add('is-running');
    root.classList.remove('is-over');
    $('gn-mode').textContent = isDaily ? `Descida do Dia · ${todayLabel()}` : 'Descida livre';
    resetHud();
    audio.setBiome(BIOMES[0]);
    hintsAt = saved.records.runs < 3 ? 0.8 : -1;
    banner(`Região 1 de ${BIOMES.length} · largada`, BIOMES[0].name, '', 'region');
    if (coarse()) goFullscreen();
  }
  function pause() {
    if (mode !== 'run' || !scene) return;
    mode = 'paused'; scene.paused = true; releaseAll();
    el.hint.hidden = true;
    show('pause');
    audio.frame({ speed: 0, ground: false, ice: false, rail: null, avalancheNear: 0, paused: true });
  }
  function resume() {
    if (mode !== 'paused' || !scene) return;
    mode = 'run'; scene.paused = false; show(null);
    audio.resume();
  }
  function toMenu() {
    releaseAll();
    mode = 'menu';
    hud.hidden = true;
    el.hint.hidden = true;
    hintsAt = -1;
    root.classList.remove('is-running', 'is-over');
    scene?.setSim(new Sim(dailySeed(), 'demo'));
    if (scene) scene.paused = false;
    audio.setIntensity(0);
    renderMenu();
    show('menu');
  }
  function finish(sim: Sim) {
    mode = 'over';
    root.classList.add('is-over');
    const result = { stats: sim.stats, dist: sim.dist, points: sim.points };
    const { records, record, dayRecord } = settleRecords(saved.records, result, daily, todayKey());
    const { completed, progress } = settleMissions(saved.progress, result);
    saved.records = records; saved.progress = progress;
    save(saved);
    $('gn-r-points').textContent = `${fmt(sim.points)} pontos`;
    $('gn-r-reason').textContent = sim.reason || 'Galdrim parou para descansar.';
    $('gn-r-dist').textContent = `${fmt(sim.dist)} m`;
    $('gn-r-crystals').textContent = `${sim.crystals + sim.rares}`;
    $('gn-r-combo').textContent = fmt(sim.stats.bestCombo);
    $('gn-r-flips').textContent = sim.stats.maxFlips ? `${sim.stats.flips} (máx. ${sim.stats.maxFlips})` : '0';
    $('gn-r-perfect').textContent = `${sim.stats.perfects}`;
    $('gn-r-places').textContent = `${sim.stats.regions.length} de ${BIOMES.length}`;
    // His face at the end: thrilled by a record, happy with the day's best, winking at a mission, scared by a chaser
    const face = record ? 'vibrando' : daily && dayRecord ? 'feliz' : completed.length ? 'piscadela' : /urso|avalanche/i.test(sim.reason) ? 'assustado' : 'tonto';
    $('gn-r-face').className = `gn-face gn-face--${face}`;
    const badge = $('gn-r-record');
    badge.hidden = !(record || (daily && dayRecord));
    badge.textContent = record ? 'Novo recorde' : 'Melhor descida de hoje';
    const list = $('gn-r-missions');
    list.innerHTML = '';
    for (const m of completed) { const li = document.createElement('li'); li.textContent = m.text; list.append(li); }
    $('gn-r-missions-box').hidden = !completed.length;
    $('gn-r-mode').textContent = daily ? `Descida do Dia · ${todayLabel()}` : 'Descida livre';
    hud.hidden = true;
    el.hint.hidden = true;
    el.chaser.hidden = true;
    hintsAt = -1;
    show('results');
    ($('gn-again') as HTMLButtonElement).focus({ preventScroll: true });
  }

  // ---------- Menu ----------
  const todayLabel = () => { const [, m, d] = todayKey().split('-'); return `${d}/${m}`; };
  function renderMenu() {
    const r = saved.records, day = todayKey();
    $('gn-best').textContent = r.best ? `${fmt(r.best)} pontos · ${fmt(r.bestM)} m` : 'Ainda sem descidas';
    $('gn-daily-label').textContent = `Descida do Dia · ${todayLabel()}`;
    $('gn-daily-best').textContent = r.day === day && r.dayBest ? `Seu melhor hoje: ${fmt(r.dayBest)}` : 'A mesma encosta para a Guilda toda';
    const list = $('gn-missions');
    list.innerHTML = '';
    for (const m of activeMissions(saved.progress)) {
      const li = document.createElement('li');
      li.textContent = m.text;
      list.append(li);
    }
    $('gn-seals').textContent = `${saved.progress.done.length} de ${MISSIONS.length}`;
    $('gn-sound').setAttribute('aria-pressed', String(audio.sound));
    $('gn-music').setAttribute('aria-pressed', String(audio.music));
    $('gn-rotate').hidden = !(coarse() && innerHeight > innerWidth);
  }
  function toggleSound() { audio.setSound(!audio.sound); saved.sound = audio.sound; save(saved); $('gn-sound').setAttribute('aria-pressed', String(audio.sound)); $('gn-mute').setAttribute('aria-pressed', String(!audio.sound)); }
  const on = (id: string, fn: () => void) => $(id).addEventListener('click', () => { audio.init(); audio.click(); fn(); });
  on('gn-daily', () => start(true));
  on('gn-free', () => start(false));
  on('gn-how', () => show('help'));
  on('gn-help-back', () => show(mode === 'paused' ? 'pause' : 'menu'));
  on('gn-sound', toggleSound);
  on('gn-mute', toggleSound);
  on('gn-music', () => { audio.setMusic(!audio.music); saved.music = audio.music; save(saved); $('gn-music').setAttribute('aria-pressed', String(audio.music)); });
  on('gn-pause-btn', pause);
  on('gn-resume', resume);
  on('gn-restart', () => start(daily));
  on('gn-quit', toMenu);
  on('gn-again', () => start(daily));
  on('gn-menu-btn', toMenu);
  on('gn-pause-help', () => show('help'));
  addEventListener('resize', () => { if (mode === 'menu') $('gn-rotate').hidden = !(coarse() && innerHeight > innerWidth); });

  function goFullscreen() {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (document.fullscreenElement) return;
    const p = el.requestFullscreen?.({ navigationUI: 'hide' }) ?? (el.webkitRequestFullscreen?.(), undefined);
    Promise.resolve(p).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape')).catch(() => {});
  }

  // ---------- HUD ----------
  const el = {
    dist: $('gn-dist'), region: $('gn-region'), points: $('gn-points'), crystals: $('gn-crystals'),
    mana: $('gn-mana-fill'), manaBox: $('gn-mana'), combo: $('gn-combo'), mult: $('gn-combo-mult'), value: $('gn-combo-value'),
    names: $('gn-combo-names'), timer: $('gn-combo-timer'), hint: $('gn-hint'),
    chaser: $('gn-chaser'), chaserM: $('gn-chaser-m'), chaserName: $('gn-chaser-name'),
  };
  const last = { dist: -1, points: -1, crystals: -1, mana: -1, combo: -1, comboValue: -1, region: '', chaserM: -1 };
  function resetHud() {
    for (const k of Object.keys(last) as (keyof typeof last)[]) (last as Record<string, number | string>)[k] = k === 'region' ? '' : -1;
    el.combo.hidden = true;
    el.hint.hidden = true;
    el.chaser.hidden = true;
  }
  let hintStep = 0;
  const HINTS = coarse()
    ? ['Toque à direita para saltar. Segure no ar para dar mortal.', 'Toque à esquerda: Estilhaço quebra o que vem pela frente.', 'No ar, segure à esquerda: Ponte de Gelo sob os esquis.', '4 manobras seguidas acendem a Aura de Inverno.']
    : ['Espaço salta. Segure no ar para dar mortal.', 'Shift (ou E): Estilhaço quebra o que vem pela frente.', 'No ar, segure Shift: Ponte de Gelo sob os esquis.', '4 manobras seguidas acendem a Aura de Inverno.'];
  function onFrame(sim: Sim, dt: number) {
    const sc = scene;
    if (!sc) return;
    const avNear = sim.avalanche && !sim.avalanche.done ? Math.max(0, 1 - (sim.x - sim.avalanche.x) / 1400) : 0;
    audio.frame({ speed: sim.speed, ground: sim.state === 'ground', ice: sim.world.surfaceAt(sim.x) === 'ice', rail: sim.rail?.kind ?? null, avalancheNear: mode === 'run' ? avNear : 0, paused: mode === 'paused' || sim.phase === 'over' });
    if (mode === 'menu') { audio.setBiome(sim.region.biome); return; }
    if (mode !== 'run') return;
    const bearOn = sim.bear && !sim.bear.done && !sim.bear.frozen ? 0.3 : 0;
    audio.setIntensity(0.35 + Math.min(0.4, sim.combo.count * 0.1) + Math.max(0, (sim.speed - 600) / 1500) + bearOn + avNear * 0.4);
    const d = Math.floor(sim.dist);
    if (d !== last.dist) { last.dist = d; el.dist.textContent = `${fmt(d)} m`; }
    const reg = sim.region.lap ? `${sim.region.biome.name} · além do mapa` : sim.region.biome.name;
    if (reg !== last.region) { last.region = reg; el.region.textContent = reg; }
    const pts = sim.points;
    if (pts !== last.points) { last.points = pts; el.points.textContent = fmt(pts); }
    const cr = sim.crystals + sim.rares;
    if (cr !== last.crystals) { last.crystals = cr; el.crystals.textContent = `${cr}`; }
    const mana = Math.round(sim.mana);
    if (mana !== last.mana) {
      last.mana = mana;
      el.mana.style.transform = `scaleX(${mana / MAGIC.max})`;
      el.manaBox.classList.toggle('is-ready', mana >= MAGIC.shatterCost);
    }
    if (sim.combo.count !== last.combo || sim.comboValue !== last.comboValue) {
      last.combo = sim.combo.count; last.comboValue = sim.comboValue;
      el.combo.hidden = sim.combo.count === 0;
      if (sim.combo.count) {
        el.mult.textContent = `×${sim.comboMult}`;
        el.value.textContent = fmt(sim.comboValue);
        el.names.textContent = sim.combo.names.slice(-3).join(' + ');
        el.combo.classList.remove('is-pop'); void el.combo.offsetWidth; el.combo.classList.add('is-pop');
      }
    }
    if (sim.combo.count) el.timer.style.transform = `scaleX(${Math.max(0, 1 - sim.combo.idle / SCORE.comboIdle)})`;
    root.classList.toggle('is-aura', sim.aura > 0);
    const chasing = sc.chaserOffscreen();
    el.chaser.hidden = !chasing;
    if (chasing) {
      const m = Math.max(0, Math.round(chasing.m));
      if (m !== last.chaserM) { last.chaserM = m; el.chaserM.textContent = `${m} m`; el.chaserName.textContent = chasing.kind === 'bear' ? 'Urso' : 'Avalanche'; el.chaser.classList.toggle('is-close', m < 18); }
    }
    if (hintsAt >= 0) {
      hintsAt -= dt;
      if (hintsAt < 0 && hintStep < HINTS.length) {
        el.hint.textContent = HINTS[hintStep++];
        el.hint.hidden = false;
        el.hint.classList.remove('is-in'); void el.hint.offsetWidth; el.hint.classList.add('is-in');
        hintsAt = hintStep < HINTS.length ? 7 : -1;
        if (hintStep >= HINTS.length) setTimeout(() => { el.hint.hidden = true; }, 6500);
      }
    }
    void sc;
  }

  // ---------- Events ----------
  let bannerTimer: ReturnType<typeof setTimeout> | null = null;
  let windTimer: ReturnType<typeof setTimeout> | null = null;
  /** Galdrim's face on the warnings (scared) and the magic moments (thrilled). */
  const BANNER_FACE = { region: '', warn: 'assustado', magic: 'vibrando' } as const;
  function banner(eyebrow: string, title: string, sub: string, kind: 'region' | 'warn' | 'magic') {
    const b = $('gn-banner');
    b.className = `gn-banner gn-banner--${kind}`;
    $('gn-banner-face').className = `gn-face gn-banner__face gn-face--${BANNER_FACE[kind] || 'feliz'}`;
    $('gn-banner-eyebrow').textContent = eyebrow;
    $('gn-banner-title').textContent = title;
    $('gn-banner-sub').textContent = sub;
    b.hidden = false;
    void b.offsetWidth;
    b.classList.add('is-in');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { b.classList.remove('is-in'); bannerTimer = setTimeout(() => { b.hidden = true; }, 400); }, kind === 'region' ? 2600 : 2200);
  }
  function onEvent(e: SimEvent, sim: Sim) {
    if (sim.phase === 'demo') return;
    switch (e.t) {
      case 'jump': audio.jump(); break;
      case 'land': audio.land(e.impact, e.perfect); break;
      case 'stumble': audio.stumble(); break;
      case 'crash': audio.crash(); audio.bridge(false); releaseAll(); break;
      case 'over': setTimeout(() => { if (mode === 'run') finish(sim); }, 350); break;
      case 'pickup': audio.pickup(e.kind); el.crystals.parentElement?.classList.remove('is-bump'); void el.crystals.offsetWidth; el.crystals.parentElement?.classList.add('is-bump'); break;
      case 'trick': audio.trick(e.pts, sim.combo.count); break;
      case 'combo': audio.combo(e.mult); break;
      case 'comboLost': audio.comboLost(); el.combo.hidden = false; el.combo.classList.add('is-lost'); setTimeout(() => { el.combo.classList.remove('is-lost'); if (!sim.combo.count) el.combo.hidden = true; }, 500); break;
      case 'cast': audio.cast(); break;
      case 'shatter': audio.shatter(); break;
      case 'fizzle': audio.fizzle(); el.manaBox.classList.remove('is-empty'); void el.manaBox.offsetWidth; el.manaBox.classList.add('is-empty'); break;
      case 'bridge': audio.bridge(e.on); break;
      case 'aura': audio.aura(e.on); if (e.on) banner('Quatro manobras seguidas', 'Aura de Inverno', 'Atravesse o que vier pela frente', 'magic'); break;
      case 'nearMiss': audio.nearMiss(); break;
      case 'region': {
        const b = BIOMES.find(x => x.id === e.biome) ?? regionAt(e.m).biome;
        audio.setBiome(b); audio.region();
        // "Region 2 of 8" instead of "you reached": short, and no preposition to agree with each name
        const n = BIOMES.indexOf(b) + 1;
        banner(`${e.lap ? `Além do mapa · volta ${e.lap}` : `Região ${n} de ${BIOMES.length}`} · ${fmt(e.m)} m`, e.name, '', 'region');
        break;
      }
      case 'bear':
        audio.bear(e.phase);
        if (e.phase === 'start') banner('Vale dos Ursos', 'O urso acordou!', coarse() ? 'Corra, ou toque à esquerda para congelá-lo' : 'Corra, ou Shift para congelá-lo', 'warn');
        else if (e.phase === 'frozen') banner('Estilhaço para trás', 'Urso congelado', '+200', 'magic');
        break;
      case 'avalanche': if (e.phase === 'start') { audio.avalanche(); banner('Cordilheira Branca', 'Avalanche!', 'Não pare de descer', 'warn'); } break;
      case 'gust': {
        audio.gust();
        const w = $('gn-wind');
        w.textContent = e.dir < 0 ? '← Rajada contra' : 'Rajada a favor →';
        w.hidden = false;
        if (windTimer) clearTimeout(windTimer);
        windTimer = setTimeout(() => { w.hidden = true; }, 1700);
        break;
      }
    }
  }

  // ---------- First paint ----------
  renderMenu();
  show('menu');
  $('gn-mute').setAttribute('aria-pressed', String(!audio.sound));
  // A handle for tests and the console: read the run, or start one.
  /** Jumps the run ahead to `m` metres (for testing the places without skiing all the way). */
  const warp = (m: number) => {
    const sim = scene?.sim;
    if (!sim) return;
    let x = m * PX_PER_M;
    sim.world.generate(x + 6000);
    // Land on firm snow: no water and nothing in the way for a few metres.
    const clear = (x0: number) => { for (let d = -40; d < 360; d += 16) if (sim.world.surfaceAt(x0 + d) === 'water') return false; return !sim.world.obstacles.some(o => o.x > x0 - 60 && o.x < x0 + 360); };
    while (!clear(x)) x += 32;
    sim.x = sim.prevX = x; sim.y = sim.prevY = sim.world.ground(x); sim.rot = sim.prevRot = sim.world.angle(x);
    sim.state = 'ground'; sim.v = 520; sim.dist = Math.max(sim.dist, x / PX_PER_M);
    sim.world.cull(x - 900);
    // Chases from the stretch that was skipped stay behind; the one at the target still wakes.
    for (const z of sim.world.zones) if (z.x < x - 4000) z.fired = true;
    sim.bear = sim.avalanche = null;
    scene!.setSim(sim);
  };
  return { get scene() { return scene; }, get mode() { return mode; }, start, pause, resume, warp };
}
