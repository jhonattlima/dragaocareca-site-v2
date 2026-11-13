// Draws the descent with Phaser 4 (WebGL): sky and parallax mountains, the snow, Galdrim, effects and the camera.
// The rules live in sim.ts; this file only reads them, steps them at a fixed rate and interpolates between steps.
import Phaser from 'phaser';
import { STEP, PACE, CAM_ZOOM, VIEW_H, SEG, TAU, PX_PER_M, MAGIC, clamp, lerp, band, angleDiff } from './config.ts';
import { BIOMES, regionAt, type Biome } from './biomes.ts';
import { type Input, type SimEvent, type Sim, idleInput } from './sim.ts';
import type { House, Rail, World } from './world.ts';
import * as ART from './art.ts';
import sheetUrl from './assets/galdrim-taverna.png?url';

// Finished art (docs/galdrim-na-neve/arte, processed by scripts/galdrim-arte.py): an atlas of sprites and the
// parallax layers. Anything not delivered yet keeps its procedural stand-in from art.ts.
type FinalData = {
  pages: string[];
  frames: Record<string, [number, number, number, number, number, number, number, number]>;   // page, x, y, w, h, ox, oy, units per px
  bg: Record<string, { w: number; h: number }>;
  orb?: Record<string, [number, number]>;
  strips?: Record<string, { top: number; w: number; h: number }>;   // terrain tiles and lips: surface line, size in units
  boards?: Record<string, [number, number, number, number]>;          // a gateway's blank plaque: centre x, y, width, height (fractions)
};
const FINAL = Object.values(import.meta.glob('./assets/final/sprites.json', { eager: true, import: 'default' }))[0] as FinalData | undefined;
const FINAL_URL = import.meta.glob('./assets/final/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const finalUrl = (name: string) => FINAL_URL[`./assets/final/${name}`];
const LAYER_NAMES: ART.LayerName[] = ['longe', 'meio', 'perto'];

// ---------- Light through the day ----------
type RGB = [number, number, number];
type Pal = { skyTop: RGB; skyBot: RGB; far: RGB; farSnow: RGB; mid: RGB; near: RGB; tree: RGB; snow: RGB; shade: RGB; fog: RGB };
const PALETTES: Record<'day' | 'sunset' | 'night' | 'dawn', Pal> = {
  day: { skyTop: [86, 156, 214], skyBot: [206, 230, 246], far: [150, 176, 208], farSnow: [238, 245, 252], mid: [104, 136, 176], near: [186, 208, 230], tree: [48, 78, 98], snow: [246, 250, 255], shade: [176, 202, 228], fog: [214, 232, 246] },
  sunset: { skyTop: [58, 66, 128], skyBot: [244, 168, 118], far: [140, 118, 160], farSnow: [250, 214, 196], mid: [92, 84, 128], near: [214, 180, 196], tree: [52, 46, 78], snow: [252, 236, 230], shade: [198, 172, 198], fog: [236, 190, 170] },
  night: { skyTop: [6, 10, 28], skyBot: [28, 44, 82], far: [38, 54, 90], farSnow: [124, 146, 184], mid: [26, 40, 68], near: [66, 88, 126], tree: [14, 24, 42], snow: [206, 222, 242], shade: [122, 144, 184], fog: [40, 58, 96] },
  dawn: { skyTop: [44, 64, 118], skyBot: [246, 200, 164], far: [126, 142, 184], farSnow: [246, 228, 222], mid: [82, 102, 146], near: [200, 206, 226], tree: [40, 56, 82], snow: [255, 247, 242], shade: [198, 198, 220], fog: [232, 214, 206] },
};
const STOPS: [number, keyof typeof PALETTES][] = [[0, 'day'], [0.28, 'day'], [0.4, 'sunset'], [0.52, 'night'], [0.82, 'night'], [0.92, 'dawn'], [1, 'day']];
const DAY = PALETTES.day;
/** Hour of the day by distance: afternoon at the start, sunset over the lake, night in the ruins and the village, dawn with the bears. */
export const dayPhase = (m: number) => (0.15 + m / 3000) % 1;
const nightAmount = (ph: number) => band(0.4, 0.52, ph) * (1 - band(0.82, 0.92, ph));

function paletteAt(ph: number): Pal {
  let i = 0;
  while (i < STOPS.length - 2 && ph > STOPS[i + 1][0]) i++;
  const [a0, k0] = STOPS[i], [a1, k1] = STOPS[i + 1];
  const t = band(a0, a1 || 1, ph);
  const out = {} as Pal;
  for (const key of Object.keys(DAY) as (keyof Pal)[]) {
    const c0 = PALETTES[k0][key], c1 = PALETTES[k1][key];
    out[key] = [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
  }
  return out;
}
const hex = (c: RGB) => (Math.round(clamp(c[0], 0, 255)) << 16) | (Math.round(clamp(c[1], 0, 255)) << 8) | Math.round(clamp(c[2], 0, 255));
const unhex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const ratio = (c: RGB, day: RGB): RGB => [c[0] / day[0], c[1] / day[1], c[2] / day[2]];
const mul = (h: number, r: RGB) => { const c = unhex(h); return hex([c[0] * r[0], c[1] * r[1], c[2] * r[2]]); };
const mix = (a: number, b: number, t: number) => { const x = unhex(a), y = unhex(b); return hex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]); };
/** A pale ice-blue pixel turned crimson: the shading is kept, the pale body becomes a strong red that shows on snow. */
const toCrimson = (r: number, g: number, b: number): RGB => {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, l = (max + min) / 2, d = max - min;
  const s0 = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const shine = l > 0.9 && s0 < 0.3;   // the white glints stay light
  const S = shine ? 0.55 : Math.min(1, 0.45 + s0 * 0.6), L = shine ? 0.86 : 0.1 + l * 0.6;
  const q = L < 0.5 ? L * (1 + S) : L + S - L * S, p = 2 * L - q;
  const ch = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const h = 352 / 360;
  return [ch(h + 1 / 3) * 255, ch(h) * 255, ch(h - 1 / 3) * 255];
};
const tintOf = (c: RGB, day: RGB) => hex([255 * Math.min(1.15, c[0] / day[0]), 255 * Math.min(1.15, c[1] / day[1]), 255 * Math.min(1.15, c[2] / day[2])]);

// ---------- Galdrim's Taverna sheet (stand-in until the ski poses arrive) ----------
const FRAME = { stand: 6, glide: 7, stride: 8, wave: 12 };
const FOOT_X = 34, FOOT_Y = 92, PIVOT = 34, BODY_SCALE = 0.8;
/** Ink (and outline) for the place's name on each gateway's plaque: wood, ice, stone, the village's blue banner. */
const BOARD_INK: Record<string, [string, string | null]> = {
  placa: ['#3b2717', null], floresta: ['#3b2717', null], lago: ['#123a5c', null], ruinas: ['#232834', null],
  vila: ['#f9dc86', '#14213d'], 'vale-ursos': ['#3b2717', null], baia: ['#3b2717', null], cordilheira: ['#232834', null],
};
/** A drop or rise steeper than this between two samples is a sheer step, not slope. */
const STEEP = 40;
// Region colours blend over this many metres past a border; the deep shade follows the lowest ground within
// DEEP_REACH samples, smoothed over DEEP_SMOOTH more.
const BLEND_M = 12;
const DEEP_REACH = 10;
const DEEP_SMOOTH = 6;
// Share of the nearest mountains' height, from their foot up, that fades into the valley mist below them.
const FLOOR_MIST = 0.3;
// The shade on a drop's face: width from the edge, reach below the foot, alpha (stacked, so darkest at the edge).
const DROP_SHADE = [[22, 0, 0.06], [12, 10, 0.07], [5, 20, 0.08]] as const;

type View = { x0: number; x1: number; y0: number; y1: number };
type Look = { tex: string; frame?: string; ox: number; oy: number; s: number; final: boolean };
type FxAnim = { img: Phaser.GameObjects.Image; prefix: string; n: number; fps: number; t: number; scale: number };
type Debris = { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; r: number; vr: number };
type Popup = { text: Phaser.GameObjects.Text; t: number; x: number; y: number; life: number; big: boolean };  // x, y: offset from Galdrim
type FontStyle = Phaser.GameObjects.TextStyle & { _font: string; metrics: Phaser.Types.GameObjects.Text.TextMetrics };
// Drawn at most at twice the CSS size: sharper buys little on a phone and costs a third more pixels every frame.
const MAX_DPR = 2;
const screenDpr = () => Math.min(MAX_DPR, Math.max(1, window.devicePixelRatio || 1));
// Labels are made ready (hidden) this far ahead of the view, one per frame, so none is made the instant it shows.
const LABEL_AHEAD = 1800;
// The rim around hazards: eight directions, this many world units out (about 1.5 CSS px on a phone).
const RIM_W = 3.4;
const RIM = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
// Chrome, Android's browsers and Edge: where ready-decoded bitmaps were checked to upload fast and to look the same.
const CHROMIUM = !!(navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands?.some(b => /Chromium/.test(b.brand));
type Flake = { x: number; y: number; z: number; ph: number };

type BgSet = { id: string; root: Phaser.GameObjects.Container; layers: Phaser.GameObjects.TileSprite[]; fogs: Phaser.GameObjects.Image[]; alpha: number };

class Pool {
  private live = new Map<number, Phaser.GameObjects.Image>();
  private free: Phaser.GameObjects.Image[] = [];
  private seen = new Set<number>();
  constructor(private scene: SlopeScene, private layer: Phaser.GameObjects.Layer, private depth: number) {}
  begin() { this.seen.clear(); }
  use(id: number, key: string) {
    let s = this.live.get(id);
    if (!s) {
      s = this.free.pop();
      if (!s) { s = this.scene.add.image(0, 0, 'px-white'); this.layer.add(s); }
      s.setVisible(true).setAlpha(1).setRotation(0).setFlipX(false).clearTint().setBlendMode(Phaser.BlendModes.NORMAL).setDepth(this.depth);
      this.live.set(id, s);
    }
    this.scene.look(s, key);
    this.seen.add(id);
    return s;
  }
  end() {
    for (const [id, s] of this.live) if (!this.seen.has(id)) { s.setVisible(false); this.free.push(s); this.live.delete(id); }
  }
}

export type SceneHooks = {
  onEvent?: (e: SimEvent, sim: Sim) => void;
  onFrame?: (sim: Sim, dt: number) => void;
  onReady?: (scene: SlopeScene) => void;
};

export class SlopeScene extends Phaser.Scene {
  sim: Sim | null = null;
  controls: Input = idleInput();
  paused = false;
  hooks: SceneHooks = {};
  recordM = 0;
  quality = 1;

  private looks = new Map<string, Look>();
  private frameCount = new Map<string, number>();
  private finalGal = false;
  private fxAnims: FxAnim[] = [];
  private fxFree: Phaser.GameObjects.Image[] = [];
  private debris: Debris[] = [];
  private auraRing!: Phaser.GameObjects.Image;
  private bridgePieces!: Pool;
  private castAt = -9;
  private crashAt = -9;
  private crashSettled = false;
  private crashFace = false;
  private sprayIn = 0;
  private ropes: Phaser.GameObjects.Rope[] = [];
  private ropeUsed = 0;
  private acc = 0;
  private slowmo = 0;
  // Pace of the descent (see PACE) and the flow of tricks that quickens it, 0..1.
  private pace = PACE.start;
  private flow = 0;
  private clock = 0;

  private bgLayer!: Phaser.GameObjects.Layer;
  private worldLayer!: Phaser.GameObjects.Layer;
  private fgLayer!: Phaser.GameObjects.Layer;
  private worldCam!: Phaser.Cameras.Scene2D.Camera;
  private fgCam!: Phaser.Cameras.Scene2D.Camera;

  // Sky and the mountains behind
  private sky!: Phaser.GameObjects.Image;
  private stars!: Phaser.GameObjects.TileSprite;
  private aurora!: Phaser.GameObjects.TileSprite;
  private sun!: Phaser.GameObjects.Image;
  private moon!: Phaser.GameObjects.Image;
  private clouds!: Phaser.GameObjects.TileSprite;
  private floor!: Phaser.GameObjects.Image;
  private floorMist!: Phaser.GameObjects.Image;
  private sets = new Map<string, BgSet>();
  private shownBiome = '';
  private setDepth = 10;

  // The slope
  private terrainG!: Phaser.GameObjects.Graphics;
  private glowG!: Phaser.GameObjects.Graphics;
  private trailG!: Phaser.GameObjects.Graphics;
  private railG!: Phaser.GameObjects.Graphics;
  private scarfG!: Phaser.GameObjects.Graphics;
  private fgG!: Phaser.GameObjects.Graphics;
  private vignette!: Phaser.GameObjects.Image;
  private obstacles!: Pool;
  private obstacleRims!: Pool;
  private branchTrees!: Pool;
  private pickups!: Pool;
  private glows!: Pool;
  private decorFar!: Pool;
  private decorNear!: Pool;
  private markers!: Pool;
  private shots!: Pool;
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private labelSeen = new Set<string>();
  // Text measured once per font (Phaser otherwise scans pixels for every new text) and the fitted size of each plaque.
  private fontMetrics = new Map<string, Phaser.Types.GameObjects.Text.TextMetrics>();
  private labelFits = new Map<string, number>();
  private labelScratch?: Phaser.GameObjects.Text;
  private labelBudget = 0;
  private bgReady: { key: string; img: HTMLImageElement | ImageBitmap }[] = [];
  private bgFetching = new Set<string>();
  private shaderJobs: (() => void)[] = [];
  // Where each 250 m post (and the record flag) stands in the current descent's world.
  private spots = new Map<number, number | null>();
  private spotsWorld: World | null = null;

  // Galdrim
  private gal!: Phaser.GameObjects.Container;
  private galInner!: Phaser.GameObjects.Container;
  private body!: Phaser.GameObjects.Sprite;
  private skis!: Phaser.GameObjects.Image;
  private staff!: Phaser.GameObjects.Image;
  private orb!: Phaser.GameObjects.Image;
  private auraGlow!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private bear!: Phaser.GameObjects.Image;
  private avalanche!: Phaser.GameObjects.Image;
  private squash = { x: 1, y: 1 };
  private galFeet = { x: 0, y: 0 };
  private pivotMix = 0;
  private staffAngle = -0.5;
  private scarf: { x: number; y: number; px: number; py: number }[] = [];
  private trail: number[] = [];
  private lastTrail = { x: -1e9, y: 0, air: true };

  // Effects
  private spray!: Phaser.GameObjects.Particles.ParticleEmitter;
  private puff!: Phaser.GameObjects.Particles.ParticleEmitter;
  private chunks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter;
  private glitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private cloud!: Phaser.GameObjects.Particles.ParticleEmitter;
  private popups: Popup[] = [];
  private flakes: Flake[] = [];
  private streaks: { x: number; y: number; len: number; life: number }[] = [];

  // Camera
  private cam = { x: 0, y: 0, zoom: CAM_ZOOM.wide, vx: 0, lastX: 0 };
  private baseZoom = 1;
  private W = 1;
  private H = 1;
  private pal: Pal = DAY;
  private night = 0;
  private biome: Biome = BIOMES[0];

  constructor() { super('slope'); }

  preload() {
    this.load.spritesheet('galdrim', sheetUrl, { frameWidth: 64, frameHeight: 96 });
    FINAL?.pages.forEach((name, i) => { const url = finalUrl(name); if (url) this.load.image(`atlas-${i}`, url); });
    // The first place and the clouds come with the start; the other places load on the way down.
    this.queueBg('bg-clouds');
    for (const n of LAYER_NAMES) this.queueBg(`bg-encosta-${n}`);
  }
  /** Queues the finished image of a background (loaded as f-<key>) if it was delivered and is not here yet. */
  private queueBg(key: string) {
    const url = FINAL?.bg[key] ? finalUrl(`${key}.webp`) : undefined;
    if (!url || this.textures.exists(`f-${key}`)) return false;
    this.load.image(`f-${key}`, url);
    return true;
  }
  /**
   * Fetches the layers of a place on the way down. The browser decodes them off the main thread and they reach the
   * GPU one per frame (the loader decoded and uploaded all three in a single frame: a hitch of up to 70 ms). Chromium
   * gets them as ready bitmaps (its upload of an image decodes it all over again), made premultiplied and upside down
   * as Phaser uploads images: WebGL ignores those upload flags for a bitmap, so it must come that way already.
   */
  private prefetch(id: string) {
    for (const n of LAYER_NAMES) {
      const key = `bg-${id}-${n}`, url = FINAL?.bg[key] ? finalUrl(`${key}.webp`) : undefined;
      if (!url || this.textures.exists(`f-${key}`) || this.bgFetching.has(key)) continue;
      this.bgFetching.add(key);
      const ready = (img: HTMLImageElement | ImageBitmap) => { this.bgReady.push({ key, img }); };
      const viaImage = () => {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        img.decode().then(() => ready(img), () => this.bgFetching.delete(key));
      };
      if (!CHROMIUM) { viaImage(); continue; }
      fetch(url)
        .then(r => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then(b => createImageBitmap(b, { premultiplyAlpha: 'premultiply', imageOrientation: 'flipY' }))
        .then(ready, viaImage);
    }
  }
  /** Work kept off the busy moments, a little per frame: one decoded background, then the shader variants. */
  private warmUp() {
    const b = this.bgReady.shift();
    if (b) {
      this.bgFetching.delete(b.key);
      if (!this.textures.exists(`f-${b.key}`)) { this.textures.addImage(`f-${b.key}`, b.img as HTMLImageElement); this.onLoaded(`f-${b.key}`); }
      return;
    }
    for (let i = 0; i < 2 && this.shaderJobs.length; i++) this.shaderJobs.shift()!();
  }
  /**
   * Phaser builds a shader for each number of textures drawn together, the first time that number comes up: mid-run
   * that is a stall of 10-80 ms on a phone. Every variant is built while the title is up instead.
   */
  private queueShaders() {
    const renderer = this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const nodes = renderer?.renderNodes;
    if (!nodes) return;
    type Batch = { maxTexturesPerBatch: number; finalizeTextureCount(n: number): void; programManager: { getCurrentProgramSuite(): unknown } };
    for (const name of ['BatchHandlerQuad', 'BatchHandlerTileSprite', 'BatchHandlerStrip']) {
      const node = nodes.getNode(name) as unknown as Batch | null;
      if (!node?.finalizeTextureCount || !node.programManager) continue;
      for (let n = 1; n <= node.maxTexturesPerBatch; n++) {
        this.shaderJobs.push(() => {
          try { node.finalizeTextureCount(n); node.programManager.getCurrentProgramSuite(); } catch { /* drawn on demand instead */ }
        });
      }
    }
  }
  private onLoaded(key: string) {
    if (!key.startsWith('f-bg-')) return;
    const base = key.slice(2);
    if (base === 'bg-clouds') { this.clouds.setTexture(key); this.layout(); return; }
    for (const set of this.sets.values()) {
      LAYER_NAMES.forEach((n, i) => { if (`bg-${set.id}-${n}` === base) set.layers[i].setTexture(key); });
      this.layoutSet(set);
    }
  }

  create() {
    this.makeTextures();
    this.W = this.scale.width; this.H = this.scale.height;

    this.bgLayer = this.add.layer();
    this.worldLayer = this.add.layer();
    this.fgLayer = this.add.layer();
    const bgCam = this.cameras.main;
    this.worldCam = this.cameras.add(0, 0, this.W, this.H, false, 'world');
    this.fgCam = this.cameras.add(0, 0, this.W, this.H, false, 'fg');
    bgCam.ignore([this.worldLayer, this.fgLayer]);
    this.worldCam.ignore([this.bgLayer, this.fgLayer]);
    this.fgCam.ignore([this.bgLayer, this.worldLayer]);

    // Sky
    this.sky = this.add.image(0, 0, 'px-white').setOrigin(0).setDepth(-10);
    this.stars = this.add.tileSprite(0, 0, 4, 4, 'bg-stars').setOrigin(0).setDepth(-9);
    this.sun = this.add.image(0, 0, 'bg-sun').setDepth(-8);
    this.moon = this.add.image(0, 0, 'bg-moon').setDepth(-8);
    this.aurora = this.add.tileSprite(0, 0, 4, 4, 'bg-aurora').setOrigin(0).setDepth(-7).setBlendMode(Phaser.BlendModes.ADD);
    this.clouds = this.add.tileSprite(0, 0, 4, 4, this.textures.exists('f-bg-clouds') ? 'f-bg-clouds' : 'bg-clouds').setOrigin(0).setDepth(-6);
    this.floor = this.add.image(0, 0, 'px-white').setOrigin(0).setDepth(9);
    // Over a deep drop the view reaches below the painted mountains: their foot melts into a valley mist there,
    // instead of ending in a ragged edge over a flat slab of colour.
    this.floorMist = this.add.image(0, 0, 'bg-fog').setOrigin(0).setDepth(1e6);
    this.bgLayer.add([this.sky, this.stars, this.sun, this.moon, this.aurora, this.clouds, this.floor, this.floorMist]);

    // World
    const w = this.worldLayer;
    this.decorFar = new Pool(this, w, 2);
    this.terrainG = this.add.graphics().setDepth(10);
    this.glowG = this.add.graphics().setDepth(11).setBlendMode(Phaser.BlendModes.ADD);
    this.trailG = this.add.graphics().setDepth(15);
    this.markers = new Pool(this, w, 18);
    this.decorNear = new Pool(this, w, 20);
    this.railG = this.add.graphics().setDepth(25);
    this.bridgePieces = new Pool(this, w, 26);
    this.branchTrees = new Pool(this, w, 29);
    this.obstacleRims = new Pool(this, w, 29.5);
    this.obstacles = new Pool(this, w, 30);
    this.glows = new Pool(this, w, 34);
    this.pickups = new Pool(this, w, 35);
    this.shadow = this.add.image(0, 0, 'fx-dot').setDepth(16).setTint(0x1a2a40);
    this.bear = this.add.image(0, 0, 'bear-0').setDepth(40).setVisible(false);
    this.scarfG = this.add.graphics().setDepth(44);
    this.shots = new Pool(this, w, 55);
    this.avalanche = this.add.image(0, 0, 'avalanche').setDepth(60).setVisible(false);
    w.add([this.terrainG, this.glowG, this.trailG, this.shadow, this.railG, this.bear, this.scarfG, this.avalanche]);

    // With the finished poses the skis, the staff and the cape are part of each drawing; the loose ski and staff
    // only show up when he falls.
    this.finalGal = this.isFinal('gal-glide-0');
    this.skis = this.look(this.add.image(0, 0, 'px-white'), 'ski') as Phaser.GameObjects.Image;
    this.body = this.finalGal ? this.add.sprite(0, 0, 'px-white') : this.add.sprite(0, 0, 'galdrim', FRAME.glide).setOrigin(FOOT_X / 64, FOOT_Y / 96).setScale(BODY_SCALE);
    if (this.finalGal) this.look(this.body, 'gal-glide-0');
    this.staff = this.look(this.add.image(10, -30, 'px-white'), 'staff') as Phaser.GameObjects.Image;
    this.orb = this.add.image(0, 0, 'fx-glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.auraGlow = this.add.image(0, -32, 'fx-glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(2.4);
    this.look(this.orb, 'fx-glow');
    this.skis.setVisible(!this.finalGal);
    this.staff.setVisible(!this.finalGal);
    this.scarfG.setVisible(!this.finalGal);
    this.galInner = this.add.container(0, PIVOT, [this.auraGlow, this.skis, this.body, this.staff, this.orb]);
    this.gal = this.add.container(0, 0, [this.galInner]).setDepth(45);
    w.add(this.gal);
    this.auraRing = this.add.image(0, 0, 'px-white').setDepth(47).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    w.add(this.auraRing);
    for (const key of ['ski', 'ski', 'staff']) {
      const img = this.look(this.add.image(0, 0, 'px-white'), key).setDepth(46).setVisible(false) as Phaser.GameObjects.Image;
      w.add(img);
      this.debris.push({ img, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 });
    }

    // Particles (all fired by hand)
    // Finished pixel puffs, sparks and chunks replace the soft stand-ins when they are in the atlas.
    const art = (prefix: string, fallback: string) => {
      const keys = Array.from({ length: 6 }, (_, i) => `${prefix}-${i}`).filter(k => this.isFinal(k));
      return keys.length ? { tex: this.looks.get(keys[0])!.tex, frame: keys } : { tex: fallback };
    };
    const P = (look: { tex: string; frame?: string[] }, depth: number, cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) => {
      const e = this.add.particles(0, 0, look.tex, { emitting: false, ...(look.frame ? { frame: look.frame } : {}), ...cfg }).setDepth(depth);
      w.add(e);
      return e;
    };
    const dot = { tex: 'fx-dot' }, puff = art('fx-puff', 'fx-dot');
    this.spray = P(dot, 50, { lifespan: { min: 280, max: 640 }, speed: { min: 50, max: 210 }, scale: { start: 0.42, end: 0 }, alpha: { start: 0.95, end: 0 }, gravityY: 520, maxParticles: 600 });
    this.puff = P(puff, 51, { lifespan: { min: 420, max: 900 }, speed: { min: 30, max: 260 }, scale: { start: 1.1, end: 0.2 }, alpha: { start: 0.85, end: 0 }, gravityY: 180, maxParticles: 300 });
    this.chunks = P(art('fx-chunk', 'fx-chunk'), 52, { lifespan: { min: 500, max: 1000 }, speed: { min: 120, max: 380 }, scale: { start: 0.6, end: 0.3 }, rotate: { min: -180, max: 180 }, gravityY: 1100, maxParticles: 200 });
    this.sparks = P(art('fx-icespark', 'fx-spark'), 53, { lifespan: { min: 260, max: 560 }, speed: { min: 60, max: 240 }, scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, maxParticles: 400 });
    this.shards = P({ tex: 'fx-shard' }, 54, { lifespan: { min: 650, max: 1150 }, speed: { min: 140, max: 460 }, scale: { start: 0.65, end: 0.25 }, rotate: { start: 0, end: 540 }, gravityY: 1300, maxParticles: 240 });
    this.cloud = P(puff, 61, { lifespan: { min: 700, max: 1400 }, speed: { min: 40, max: 220 }, angle: { min: 200, max: 330 }, scale: { start: 2.6, end: 1.2 }, alpha: { start: 0.9, end: 0 }, gravityY: 60, maxParticles: 260 });
    this.glitter = P({ tex: 'fx-glow' }, 49, { lifespan: { min: 360, max: 700 }, speed: { min: 6, max: 40 }, scale: { start: 0.28, end: 0 }, alpha: { start: 0.7, end: 0 }, blendMode: Phaser.BlendModes.ADD, maxParticles: 300 });

    // Popups: one set per size, so a trick only redraws its words (a new font size made Phaser measure the type again).
    for (let i = 0; i < 12; i++) {
      const big = i >= 6;
      const text = this.makeText('', { fontFamily: '"Alegreya", "Cinzel", Georgia, serif', fontStyle: '800', fontSize: big ? '36px' : '28px', color: big ? '#f9dc86' : '#ffffff', stroke: '#142030', strokeThickness: 7, align: 'center' })
        .setOrigin(0.5, 1).setScale(0.5).setDepth(70).setVisible(false);
      w.add(text);
      this.popups.push({ text, t: 0, x: 0, y: 0, life: 0, big });
    }
    this.whenFontsReady();

    // Foreground: falling snow, speed lines, vignette
    this.fgG = this.add.graphics();
    this.vignette = this.add.image(0, 0, 'fg-vignette').setOrigin(0).setAlpha(0.55);
    this.fgLayer.add([this.fgG, this.vignette]);
    for (let i = 0; i < 150; i++) this.flakes.push({ x: Math.random(), y: Math.random(), z: 0.25 + Math.random() * 0.75, ph: Math.random() * TAU });

    this.scale.on('resize', () => this.layout());
    this.load.on('filecomplete', (key: string) => this.onLoaded(key));
    this.layout();
    this.prefetch(BIOMES[1].id);
    this.queueShaders();
    this.hooks.onReady?.(this);
  }

  // ---------- Textures ----------
  /** Shows a sprite by key (finished frame or stand-in) with its base point and world size, times `scale`. */
  look<T extends Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>(img: T, key: string, scale = 1): T {
    const l = this.looks.get(key);
    if (!l) return img;
    if (img.texture.key !== l.tex || (l.frame !== undefined && img.frame.name !== l.frame)) img.setTexture(l.tex, l.frame);
    img.setOrigin(l.ox, l.oy).setScale(l.s * scale);
    return img;
  }
  isFinal(key: string) { return !!this.looks.get(key)?.final; }
  /** How many frames an animation has (keys prefix-0, prefix-1, ...). */
  private frames(prefix: string) {
    let n = this.frameCount.get(prefix);
    if (n === undefined) { n = 0; while (this.looks.has(`${prefix}-${n}`)) n++; this.frameCount.set(prefix, n); }
    return n;
  }
  private sprite(key: string, sp: ART.Sprite) {
    if (this.isFinal(key)) return;
    const c = document.createElement('canvas');
    c.width = Math.ceil(sp.w * ART.ART_SCALE); c.height = Math.ceil(sp.h * ART.ART_SCALE);
    const ctx = c.getContext('2d')!;
    ctx.scale(ART.ART_SCALE, ART.ART_SCALE);
    sp.draw(ctx, sp.w, sp.h);
    this.textures.addCanvas(key, c);
    this.looks.set(key, { tex: key, ox: sp.ox / sp.w, oy: sp.oy / sp.h, s: 1 / ART.ART_SCALE, final: false });
  }
  private canvasTex(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    if (this.textures.exists(key)) return;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d')!, w, h);
    this.textures.addCanvas(key, c);
  }
  private makeTextures() {
    // Every frame of the finished atlas becomes a look of its own, under the same key as its stand-in.
    if (FINAL) for (const [key, [pg, x, y, w, h, ox, oy, s]] of Object.entries(FINAL.frames)) {
      const tex = `atlas-${pg}`;
      if (!this.textures.exists(tex)) continue;
      const t = this.textures.get(tex);
      if (!t.has(key)) t.add(key, 0, x, y, w, h);
      this.looks.set(key, { tex, frame: key, ox, oy, s, final: true });
    }
    this.sprite('ski', ART.SKI);
    this.sprite('staff', ART.STAFF);
    for (const [k, sp] of Object.entries(ART.OBSTACLE_ART)) this.sprite(`ob-${k}`, sp);
    for (const [k, sp] of Object.entries(ART.DECOR_ART)) this.sprite(`dc-${k}`, sp);
    for (const [k, sp] of Object.entries(ART.PICKUP_ART)) this.sprite(`pk-${k}`, sp);
    for (const [k, sp] of Object.entries(ART.FX_ART)) this.sprite(`fx-${k}`, sp);
    for (const [k, sp] of Object.entries(ART.MARKER_ART)) this.sprite(`mk-${k}`, sp);
    ART.BEAR_RUN.forEach((sp, i) => this.sprite(`bear-${i}`, sp));
    this.sprite('avalanche', ART.AVALANCHE);
    this.canvasTex('px-white', 4, 4, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); });
    this.canvasTex('bg-stars', 512, 320, ART.paintStars);
    this.canvasTex('bg-aurora', 1024, 200, ART.paintAurora);
    this.canvasTex('bg-moon', 128, 128, c => ART.paintMoon(c, 128));
    this.canvasTex('bg-sun', 256, 256, c => ART.paintSun(c, 256));
    this.canvasTex('bg-clouds', 1024, 300, ART.paintClouds);
    this.canvasTex('bg-fog', 4, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    this.canvasTex('fg-vignette', 256, 256, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.72); g.addColorStop(0, 'rgba(8,14,26,0)'); g.addColorStop(1, 'rgba(8,14,26,.75)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    // The crystals are red: the pale blue ones melted into the snow and the ice (a player with low vision asked).
    this.recolor(['pk-cristal', ...Array.from({ length: 12 }, (_, i) => `pk-cristal-${i}`)], 'pk-red', toCrimson);
  }
  /** Repaints some looks pixel by pixel into a texture of their own, under the same keys (drawn once, at the start). */
  private recolor(keys: string[], texKey: string, paint: (r: number, g: number, b: number) => RGB) {
    if (this.textures.exists(texKey)) return;
    const parts = keys.flatMap(k => {
      const l = this.looks.get(k), f = l && this.textures.getFrame(l.tex, l.frame);
      return l && f ? [{ k, l, f }] : [];
    });
    if (!parts.length) return;
    const c = document.createElement('canvas');
    c.width = parts.reduce((a, p) => a + p.f.cutWidth + 2, 0);
    c.height = Math.max(...parts.map(p => p.f.cutHeight));
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const at: number[] = [];
    let x = 0;
    for (const p of parts) {
      ctx.drawImage(p.f.source.image as CanvasImageSource, p.f.cutX, p.f.cutY, p.f.cutWidth, p.f.cutHeight, x, 0, p.f.cutWidth, p.f.cutHeight);
      at.push(x);
      x += p.f.cutWidth + 2;
    }
    const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) [d[i], d[i + 1], d[i + 2]] = paint(d[i], d[i + 1], d[i + 2]);
    ctx.putImageData(img, 0, 0);
    const tex = this.textures.addCanvas(texKey, c);
    if (!tex) return;
    parts.forEach((p, i) => { tex.add(p.k, 0, at[i], 0, p.f.cutWidth, p.f.cutHeight); this.looks.set(p.k, { ...p.l, tex: texKey, frame: p.k }); });
  }
  private biomeSet(id: string) {
    let set = this.sets.get(id);
    if (set) return set;
    const layers: Phaser.GameObjects.TileSprite[] = [], fogs: Phaser.GameObjects.Image[] = [];
    const root = this.add.container(0, 0);
    LAYER_NAMES.forEach((name, i) => {
      const key = `bg-${id}-${name}`;
      // The finished layer if it is here already; otherwise the stand-in until it arrives.
      let tex = `f-${key}`;
      if (!this.textures.exists(tex)) { tex = key; this.canvasTex(key, ART.BG_W, ART.BG_H, c => ART.paintLayer(id, name)(c, ART.BG_W, ART.BG_H)); }
      const t = this.add.tileSprite(0, 0, 4, 4, tex).setOrigin(0);
      layers.push(t);
      root.add(t);
      if (i < 2) { const f = this.add.image(0, 0, 'bg-fog').setOrigin(0); fogs.push(f); root.add(f); }
    });
    this.bgLayer.add(root);
    set = { id, root, layers, fogs, alpha: 0 };
    this.sets.set(id, set);
    this.layoutSet(set);
    this.prefetch(id);
    return set;
  }

  // ---------- Size ----------
  private layout() {
    this.W = this.scale.width; this.H = this.scale.height;
    for (const cam of [this.cameras.main, this.worldCam, this.fgCam]) cam.setSize(this.W, this.H);
    // Landscape shows 540 units of height; a tall phone screen keeps at least 760 units of width ahead of Galdrim.
    this.baseZoom = Math.min(this.H / VIEW_H, this.W / 760);
    this.sky.setDisplaySize(this.W, this.H);
    this.stars.setSize(this.W, this.H * 0.7);
    this.aurora.setSize(this.W, this.H * 0.42).setTileScale(this.H / 540);
    const cloudSrc = this.clouds.texture.getSourceImage() as HTMLImageElement;
    this.clouds.setSize(this.W, this.H * 0.5).setTileScale((300 * this.bgScale()) / (cloudSrc.height || 300));
    this.vignette.setDisplaySize(this.W, this.H);
    for (const set of this.sets.values()) this.layoutSet(set);
  }
  private bgScale() { return Math.min(this.H / ART.BG_H, this.baseZoom * 1.25); }
  private bgTop() { const s = this.bgScale(); return Math.max(0, this.H * 0.68 - ART.BG_H * s); }
  private layoutSet(set: BgSet) {
    const s = this.bgScale(), top = this.bgTop(), h = ART.BG_H * s;
    for (const t of set.layers) {
      const src = t.texture.getSourceImage() as HTMLCanvasElement;
      const k = h / (src.height || ART.BG_H);
      t.setPosition(0, top).setSize(this.W, h).setTileScale(k);
    }
    // Haze in front of each farther range: the finished layers start higher than the stand-ins.
    const fin = set.layers[1].texture.key.startsWith('f-');
    set.fogs.forEach((f, i) => f.setPosition(0, top + h * (fin ? (i ? 0.4 : 0.22) : i ? 0.62 : 0.5)).setDisplaySize(this.W, h * (fin ? 0.2 : 0.3)));
    this.floor.setPosition(0, top + h - 1).setDisplaySize(this.W, Math.max(0, this.H - top - h + 2));
    this.floorMist.setPosition(0, top + h * (1 - FLOOR_MIST)).setDisplaySize(this.W, h * FLOOR_MIST + 1);
  }

  // ---------- Run control ----------
  setSim(sim: Sim) {
    this.sim = sim;
    this.acc = 0; this.slowmo = 0; this.pace = PACE.start; this.flow = 0;
    this.controls = idleInput();
    this.trail.length = 0;
    this.lastTrail = { x: -1e9, y: 0, air: true };
    this.scarf = [];
    this.squash = { x: 1, y: 1 };
    this.cam.x = sim.x + 200; this.cam.y = sim.y; this.cam.zoom = this.framing(); this.cam.lastX = this.cam.x; this.cam.vx = 0;
    for (const p of this.popups) { p.life = 0; p.text.setVisible(false); }
    this.crashSettled = false; this.crashAt = -9; this.castAt = -9;
    for (const d of this.debris) d.img.setVisible(false);
    for (const a of this.fxAnims) { a.img.setVisible(false); this.fxFree.push(a.img); }
    this.fxAnims.length = 0;
  }

  private lastNow = 0;
  update(time: number) {
    this.warmUp();
    const sim = this.sim;
    if (!sim) return;
    // Real elapsed time (Phaser trims its delta whenever the window is out of focus, which would slow the descent),
    // read from the frame's own timestamp: steadier than the moment this code happens to run.
    const now = time > 0 ? time : performance.now();
    const real = this.lastNow ? clamp((now - this.lastNow) / 1000, 0, 0.1) : 1 / 60;
    this.lastNow = now;
    this.adapt(real);
    let dt = real;
    if (this.slowmo > 0) { this.slowmo -= real; dt *= 0.35; }
    if (!this.paused) {
      this.clock += dt;
      this.flow = Math.max(0, this.flow - real * PACE.flowDecay);
      const far = clamp(sim.dist / PACE.farM, 0, 1);
      const target = sim.phase === 'run' ? Math.min(PACE.max, PACE.start + (PACE.far - PACE.start) * far + PACE.flow * this.flow) : PACE.start;
      this.pace += (target - this.pace) * (1 - Math.exp(-PACE.ease * real));
      this.acc += dt * this.pace;
      let steps = 0;
      while (this.acc >= STEP && steps < 30) {
        sim.step(STEP, this.controls);
        this.controls.jumpPressed = this.controls.magicPressed = this.controls.magicReleased = false;
        for (const e of sim.events) { this.react(e, sim); this.hooks.onEvent?.(e, sim); }
        this.acc -= STEP;
        steps++;
      }
      if (steps === 30) this.acc = 0;
    }
    this.draw(this.paused ? 0 : dt, clamp(this.acc / STEP, 0, 1));
    this.hooks.onFrame?.(sim, real);
  }

  private frameAvg = 1 / 60;
  private slowFor = 0;
  private adapt(dt: number) {
    this.frameAvg = lerp(this.frameAvg, dt, 0.05);
    if (this.frameAvg > 1 / 40) { if ((this.slowFor += dt) > 2 && this.quality > 0.4) { this.quality = Math.max(0.4, this.quality - 0.3); this.slowFor = 0; } }
    else this.slowFor = 0;
  }

  // ---------- Reacting to the rules ----------
  private react(e: SimEvent, sim: Sim) {
    const q = this.quality;
    switch (e.t) {
      case 'jump':
        this.puffAt(e.x, e.y, 6 * q, 200, 330, 0.6);
        this.squash = this.finalGal ? { x: 0.95, y: 1.05 } : { x: 0.86, y: 1.14 };
        this.playFx('fx-spray', e.x - 12, e.y + 2, { rot: sim.world.angle(e.x), fps: 22 });
        break;
      case 'land': {
        const n = Math.round(clamp(e.impact / 45, 4, 22) * q);
        if (e.surface === 'ice') { this.sparks.setParticleTint(0xdff6ff); this.sparks.explode(n, e.x, e.y); }
        this.puffAt(e.x, e.y, n, 190, 350, 0.9);
        this.squash = this.finalGal ? (e.heavy ? { x: 1.08, y: 0.9 } : { x: 1.04, y: 0.95 }) : e.heavy ? { x: 1.2, y: 0.74 } : { x: 1.12, y: 0.86 };
        if (e.heavy || e.perfect || e.impact > 380) this.playFx('fx-dust', e.x, e.y + 3, { rot: sim.world.angle(e.x), fps: 20, scale: e.heavy ? 1.15 : 0.85, tint: mix(0xffffff, hex(this.pal.shade), 0.2) });
        if (e.perfect) { this.sparks.setParticleTint(0xbfeeff); this.sparks.explode(Math.round(10 * q), e.x, e.y - 10); this.addFlow(0.1); }
        break;
      }
      case 'stumble': this.puffAt(e.x, e.y, 14 * q, 180, 360, 1); this.flow *= 0.3; break;
      case 'crash':
        this.crashAt = this.clock;
        this.crashFace = /mau jeito|pedra|pedrona|rocha|toco|tronco/.test(e.reason);
        this.playFx('fx-boom', e.x, e.y - 26, { fps: 16, tint: mix(0xffffff, hex(this.pal.shade), 0.15) });
        this.throwGear(sim, e.x, e.y);
        this.puffAt(e.x, e.y - 20, 28 * q, 0, 360, 1.3);
        this.chunks.setParticleTint(0xf4f9ff); this.chunks.explode(Math.round(16 * q), e.x, e.y - 20);
        this.slowmo = 0.5;
        break;
      case 'pickup': {
        const tint = e.kind === 'raro' ? 0xd8c4ff : e.kind === 'runa' ? 0x7af0ff : 0xff9a9a;
        this.sparks.setParticleTint(tint); this.sparks.explode(Math.round((e.kind === 'cristal' ? 8 : 18) * q), e.x, e.y);
        this.playFx('fx-collect', e.x, e.y, { add: true, fps: 22, scale: e.kind === 'cristal' ? 0.6 : 1, tint });
        break;
      }
      case 'trick': {
        const big = e.pts >= 250;
        this.popup(`+${e.pts}`, e.name, sim.x, sim.y - 92, big);
        this.addFlow(big ? 0.3 : 0.18);
        break;
      }
      case 'cast': this.castAt = this.clock; this.sparks.setParticleTint(0xbfeeff); this.sparks.explode(Math.round(10 * q), e.x, e.y); break;
      case 'shatter': {
        this.shards.setParticleTint(e.kind === 'urso' ? 0xbfeeff : 0xdff6ff); this.shards.explode(Math.round(18 * q), e.x, e.y);
        this.playFx('fx-hit', e.x, e.y, { add: true, fps: 20 });
        this.chunks.setParticleTint(this.chunkTint(e.kind)); this.chunks.explode(Math.round(12 * q), e.x, e.y);
        break;
      }
      case 'aura': if (e.on) { this.worldCam.flash(260, 170, 235, 255); this.addFlow(1); } break;
      case 'nearMiss': this.sparks.setParticleTint(0xf9dc86); this.sparks.explode(Math.round(8 * q), e.x, e.y); break;
      case 'combo': this.popup(`+${e.total}`, `Combo ×${e.mult}`, sim.x + 40, sim.y - 120, true); break;
    }
  }
  private chunkTint(kind: string) {
    if (/pedra|rocha|coluna|muro/.test(kind)) return 0x8c9aae;
    if (/toco|tronco|galho|barril|treno|carroca/.test(kind)) return 0x8a5f3a;
    if (kind === 'chamine') return 0x8f4f3a;
    return 0xf4f9ff;
  }
  private puffAt(x: number, y: number, n: number, a0: number, a1: number, size: number) {
    this.puff.setEmitterAngle({ min: a0, max: a1 });
    this.puff.setParticleTint(mix(0xffffff, hex(this.pal.shade), 0.25));
    this.puff.explode(Math.max(1, Math.round(n * size)), x, y - 4);
  }
  /** Plays a one-shot animation of the atlas (prefix-0, prefix-1, ...) at a point of the slope. */
  private playFx(prefix: string, x: number, y: number, o: { fps?: number; scale?: number; rot?: number; tint?: number; add?: boolean; depth?: number } = {}) {
    const n = this.frames(prefix);
    if (!n) return;
    let img = this.fxFree.pop();
    if (!img) { img = this.add.image(0, 0, 'px-white'); this.worldLayer.add(img); }
    this.look(img, `${prefix}-0`, o.scale ?? 1);
    img.setPosition(x, y).setRotation(o.rot ?? 0).setDepth(o.depth ?? 56).setVisible(true).setAlpha(1)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (o.tint !== undefined) img.setTint(o.tint); else img.clearTint();
    this.fxAnims.push({ img, prefix, n, fps: o.fps ?? 18, t: 0, scale: o.scale ?? 1 });
  }
  private stepFx(dt: number) {
    for (let i = this.fxAnims.length - 1; i >= 0; i--) {
      const a = this.fxAnims[i];
      a.t += dt;
      const f = Math.floor(a.t * a.fps);
      if (f >= a.n) { a.img.setVisible(false); this.fxFree.push(a.img); this.fxAnims.splice(i, 1); continue; }
      this.look(a.img, `${a.prefix}-${f}`, a.scale);
      if (f >= a.n - 2) a.img.setAlpha(1 - (a.t * a.fps - (a.n - 2)) / 2);
    }
  }
  /** On a fall with the finished art the skis and the staff fly off and bounce down the snow. */
  private throwGear(sim: Sim, x: number, y: number) {
    if (!this.finalGal) return;
    const v = [[0.55, -430, 11], [0.4, -520, -8], [0.7, -360, -14]];
    this.debris.forEach((d, i) => {
      d.x = x + (i - 1) * 10; d.y = y - 20; d.vx = sim.vx * v[i][0] + (i - 1) * 60; d.vy = v[i][1]; d.r = 0; d.vr = v[i][2];
      d.img.setVisible(true).setPosition(d.x, d.y).setRotation(0).setAlpha(1);
    });
  }
  private stepDebris(dt: number) {
    const w = this.sim!.world;
    for (const d of this.debris) {
      if (!d.img.visible) continue;
      d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.vr * dt;
      const g = w.ground(d.x) - 3;
      if (d.y > g && w.surfaceAt(d.x) !== 'water') {
        d.y = g; d.vy = d.vy > 140 ? -d.vy * 0.32 : 0; d.vx *= 0.7; d.vr *= 0.55;
        if (!d.vy) d.r += angleDiff(w.angle(d.x), d.r) * Math.min(1, dt * 12);
      }
      d.img.setPosition(d.x, d.y).setRotation(d.r).setTint(mix(0xffffff, tintOf(this.pal.snow, DAY.snow), 0.6));
    }
  }

  private popup(pts: string, name: string, x: number, y: number, big: boolean) {
    const pool = this.popups.filter(u => u.big === big);
    const p = pool.find(u => u.life <= 0) ?? pool.reduce((a, b) => (a.t > b.t ? a : b));
    // Points ride along with Galdrim (a fast descent would leave them behind), stacked above the ones still showing.
    const above = this.popups.filter(u => u.life > 0 && u !== p).length;
    p.text.setText(`${pts}\n${name}`).setVisible(true);
    p.x = x - (this.sim?.x ?? x) + 30; p.y = y - (this.sim?.y ?? y) - 34 * above; p.t = 0; p.life = big ? 1.3 : 1;
  }

  // ---------- Drawing ----------
  private draw(dt: number, alpha: number) {
    const sim = this.sim!;
    const gx = lerp(sim.prevX, sim.x, alpha), gy = lerp(sim.prevY, sim.y, alpha);
    const grot = sim.prevRot + angleDiff(sim.rot, sim.prevRot) * alpha;
    this.camera(sim, gx, gy, dt);
    const m = this.cam.x / PX_PER_M;
    const ph = dayPhase(m);
    this.pal = paletteAt(ph);
    this.night = nightAmount(ph);
    this.biome = regionAt(Math.max(0, m)).biome;
    const zoom = this.cam.zoom * this.baseZoom;
    const vw = this.W / zoom, vh = this.H / zoom;
    const view: View = { x0: this.cam.x - vw / 2, x1: this.cam.x + vw / 2, y0: this.cam.y - vh / 2, y1: this.cam.y + vh / 2 };

    this.drawSky(ph, dt);
    this.drawTerrain(view);
    this.drawRails(view);
    this.drawThings(view, sim);
    this.galFeet.x = gx; this.galFeet.y = gy;
    this.drawGaldrim(sim, gx, gy, grot, dt);
    this.drawTrail(sim, gx, gy);
    this.drawChasers(sim);
    this.drawFx(sim, gx, gy, grot, dt);
    this.drawPopups(dt);
    this.drawForeground(sim, dt);
  }

  private camera(sim: Sim, gx: number, gy: number, dt: number) {
    // A steady camera: one framing for the whole descent (no shakes, no zoom pumping with speed or jumps) that opens
    // slowly only to fit a bear or the avalanche on his heels.
    const c = this.cam;
    const framing = this.framing();
    let zt = framing;
    const chaser = this.chaser(sim);
    if (chaser) zt = Math.min(zt, clamp((this.W * 0.58) / (this.baseZoom * (gx - chaser.x + 160)), 0.56, framing));
    c.zoom += (zt - c.zoom) * (1 - Math.exp(-1.2 * dt));
    const zoom = c.zoom * this.baseZoom, vw = this.W / zoom, vh = this.H / zoom;
    const portrait = this.H > this.W;
    const lead = clamp(sim.vx * 0.12, -40, 140);
    // Behind the menu the attract run keeps Galdrim clear of the card (to its right, or above it on a tall screen).
    const demo = sim.phase === 'demo';
    let tx = gx + (demo ? (portrait ? vw * 0.05 : -vw * 0.14) : vw * (portrait ? 0.14 : 0.17)) + lead;
    // Galdrim slides right (up to 62% of the width) so the chaser fits behind him; uphill it sits higher, so lift the view too.
    if (chaser) tx = Math.max(gx - vw * 0.12, Math.min(tx, chaser.x + vw * 0.4));
    let ty: number;
    if (demo) ty = gy + vh * (portrait ? 0.34 : 0.05);
    else {
      // The view rides the slope's general line just ahead, not every bump or hop: it shows what comes, and Galdrim
      // moves inside the frame, kept between about a fifth from the top and the middle of the screen.
      const w = sim.world, ahead = vw * 0.16;
      const line = (w.ground(gx) + w.ground(gx + ahead) + w.ground(gx + ahead * 2)) / 3;
      ty = clamp(line + vh * (portrait ? -0.04 : -0.02), gy - vh * 0.04, gy + vh * 0.28);
    }
    if (chaser) ty = Math.max(gy - vh * 0.28, Math.min(ty, (gy + chaser.y) / 2 + vh * 0.04));
    if (dt > 0) {
      c.x += (tx - c.x) * (1 - Math.exp(-9 * dt));
      c.y += (ty - c.y) * (1 - Math.exp(-3 * dt));
      c.vx = lerp(c.vx, (c.x - c.lastX) / dt, 0.2);
    } else if (!this.sim || Math.abs(tx - c.x) > 3000) { c.x = tx; c.y = ty; }
    c.lastX = c.x;
    this.worldCam.setZoom(zoom).centerOn(c.x, c.y);
  }

  /** Firm snow for a post marking `mark` (within 8 m of it), once the slope there has been built. */
  private spotFor(w: World, mark: number) {
    if (this.spotsWorld !== w) { this.spots.clear(); this.spotsWorld = w; }
    let x = this.spots.get(mark);
    if (x === undefined) {
      if (mark + 400 > w.genX) return null;
      x = w.firmSpot(mark, 320, 60);
      this.spots.set(mark, x);
    }
    return x;
  }

  private addFlow(n: number) { this.flow = Math.min(1, this.flow + n); }

  private framing() { return this.H > this.W ? CAM_ZOOM.tall : CAM_ZOOM.wide; }

  /** The bear or the avalanche, while one is close enough on Galdrim's heels to be framed with him. */
  private chaser(sim: Sim): { x: number; y: number } | null {
    if (sim.phase !== 'run' && sim.phase !== 'crash') return null;
    const av = sim.avalanche, bear = sim.bear;
    // After a fall the avalanche stays in the shot, rolling over him.
    if (av && !av.done && sim.x - av.x < 1100) return av;
    if (bear && !bear.done && !bear.frozen && sim.x - bear.x < 1000) return bear;
    return null;
  }
  /** The chaser still out of sight to the left, with its distance to Galdrim in metres. */
  chaserOffscreen(): { kind: 'bear' | 'avalanche'; m: number } | null {
    const sim = this.sim;
    if (!sim || sim.phase !== 'run') return null;
    const left = this.cam.x - this.W / (this.cam.zoom * this.baseZoom) / 2;
    const av = sim.avalanche, bear = sim.bear;
    if (av && !av.done && av.x + 40 < left) return { kind: 'avalanche', m: (sim.x - av.x) / PX_PER_M };
    if (bear && !bear.done && !bear.frozen && bear.x + 30 < left) return { kind: 'bear', m: (sim.x - bear.x) / PX_PER_M };
    return null;
  }

  private drawSky(ph: number, dt: number) {
    const p = this.pal, n = this.night, W = this.W, H = this.H;
    this.sky.setTint(hex(p.skyTop), hex(p.skyTop), hex(p.skyBot), hex(p.skyBot));
    this.stars.setAlpha(n).setTilePosition(this.cam.x * 0.01, 0);
    const auroraHere = ['ruinas', 'vila', 'cordilheira', 'vale-ursos'].includes(this.biome.id) ? 1 : 0.55;
    this.aurora.setAlpha(n * 0.75 * auroraHere).setTilePosition(this.clock * 9 + this.cam.x * 0.02, 0);
    // The sun sets towards the right edge in the afternoon and rises on the left at dawn.
    const setting = band(0.2, 0.46, ph), rising = band(0.84, 1, ph);
    const sunUp = ph < 0.6 ? 1 - band(0.42, 0.5, ph) : band(0.86, 0.95, ph);
    const sx = ph < 0.6 ? lerp(W * 0.72, W * 0.86, setting) : lerp(W * 0.14, W * 0.3, rising);
    const sy = ph < 0.6 ? lerp(H * 0.12, H * 0.5, setting) : lerp(H * 0.5, H * 0.16, rising);
    this.sun.setPosition(sx, sy).setScale((H / 540) * 0.62).setAlpha(sunUp * 0.85).setTint(mix(0xffffff, 0xffb37a, Math.max(setting * 0.8, (1 - rising) * 0.6 * band(0.84, 0.9, ph))));
    this.moon.setPosition(W * 0.24, H * (0.16 + 0.04 * Math.sin(ph * TAU))).setScale(H / 540).setAlpha(n);
    this.clouds.setTilePosition(this.cam.x * 0.035 + this.clock * 7, 0).setTint(mix(hex(p.farSnow), hex(p.skyBot), 0.35)).setAlpha(0.75 - n * 0.35);
    this.clouds.setPosition(0, this.bgTop() * 0.4 + H * 0.02);

    // Mountains of this place, fading in over the last ones.
    const id = this.biome.id;
    const next = BIOMES[(BIOMES.indexOf(this.biome) + 1) % BIOMES.length].id;
    if (id !== this.shownBiome) { this.shownBiome = id; this.biomeSet(id).root.setDepth(++this.setDepth); this.prefetch(next); }
    const factors = [0.05, 0.16, 0.34];
    const tints = [tintOf(p.far, DAY.far), tintOf(p.mid, DAY.mid), tintOf(p.near, DAY.near)];
    const fogTint = hex(p.fog);
    for (const [key, set] of this.sets) {
      const target = key === id ? 1 : 0;
      set.alpha = clamp(set.alpha + Math.sign(target - set.alpha) * (dt || 0.016) / 1.4, 0, 1);
      if (target === 1 && set.alpha < 0.02 && [...this.sets.values()].every(s => s === set || s.alpha === 0)) set.alpha = 1;
      set.root.setVisible(set.alpha > 0).setAlpha(set.alpha);
      if (!set.alpha) {
        // A place left behind gives its textures back (a whole descent would otherwise keep all 24 layers).
        if (key !== next) this.dropSet(set);
        continue;
      }
      set.layers.forEach((t, i) => t.setTilePosition((this.cam.x * factors[i] * this.baseZoom) / (t.tileScaleX || 1), 0).setTint(tints[i]));
      set.fogs.forEach((f, i) => f.setTint(fogTint).setAlpha(i ? 0.32 : 0.5));
    }
    const mist = mix(hex(p.fog), tintOf(p.near, DAY.near), 0.2);
    this.floor.setTint(mist);
    this.floorMist.setTint(mist);
  }

  private dropSet(set: BgSet) {
    set.root.destroy();
    this.sets.delete(set.id);
    for (const n of LAYER_NAMES) for (const key of [`bg-${set.id}-${n}`, `f-bg-${set.id}-${n}`]) if (this.textures.exists(key)) this.textures.remove(key);
  }

  /** Colours of the snow (or ice, stone, roof) here at this hour: surface, band, deep, rim. */
  private surfaceColors(b: Biome, s: string) {
    const light = ratio(this.pal.snow, DAY.snow), shade = ratio(this.pal.shade, DAY.shade);
    if (s === 'ice') return [mul(0xdff6ff, light), mul(0x9fd8f2, shade), mul(0x5a9ec8, shade), mul(0xffffff, light)];
    if (s === 'rock') return [mul(0xe8eef6, light), mul(0x6b7a90, shade), mul(0x4a5668, shade), mul(0xc3cfdc, light)];
    if (s === 'roof') return [mul(0xf6faff, light), mul(0x5a3a24, shade), mul(b.snow[1], shade), mul(0xffffff, light)];
    return [mul(b.snow[0], light), mul(mix(b.snow[1], b.snow[0], 0.45), shade), mul(b.snow[1], shade), mul(b.snow[2], light)];
  }

  private drawTerrain(v: View) {
    const g = this.terrainG, glow = this.glowG, w = this.sim!.world;
    g.clear(); glow.clear();
    const { k0, k1 } = w.sampleRange(v.x0 - SEG * 2, v.x1 + SEG * 2);
    const bottom = v.y1 + 60;
    // Runs of samples with the same surface and place. Past a region's border its colours take over from the last
    // place's in eighths over BLEND_M metres (a single hard seam looked like a piece still loading).
    type Run = { a: number; b: number; s: string; biome: Biome; prev: Biome; t: number };
    const runs: Run[] = [];
    for (let k = k0; k <= k1; k++) {
      const s = w.surfaceSample(k), m = Math.max(0, (k * SEG) / PX_PER_M), reg = regionAt(m);
      const t = reg.from > 0 ? Math.min(1, Math.floor(((m - reg.from) / BLEND_M) * 8) / 8) : 1;
      const last = runs[runs.length - 1];
      if (last && last.s === s && last.biome === reg.biome && last.t === t) last.b = k;
      else { if (last) last.b = k; runs.push({ a: k, b: k, s, biome: reg.biome, prev: t < 1 ? regionAt(reg.from - 0.01).biome : reg.biome, t }); }
    }
    const ribbon = (r: Run, top: number, depth: number, color: number, alpha: number) => {
      g.fillStyle(color, alpha);
      g.beginPath();
      g.moveTo(r.a * SEG, w.sample(r.a) + top);
      for (let k = r.a + 1; k <= r.b; k++) g.lineTo(k * SEG, w.sample(k) + top);
      if (depth === Infinity) { g.lineTo(r.b * SEG, bottom); g.lineTo(r.a * SEG, bottom); }
      else for (let k = r.b; k >= r.a; k--) g.lineTo(k * SEG, w.sample(k) + depth);
      g.closePath();
      g.fillPath();
    };
    const blend = (a: number[], b: number[], t: number) => (t >= 1 ? b : a.map((c, i) => mix(c, b[i], t)));
    const colors = runs.map(r => blend(this.surfaceColors(r.prev, r.s), this.surfaceColors(r.biome, r.s), r.t));
    // The body of the slope is one mass of the place's own snow (or lake ice) under every surface: roofs, ruin
    // blocks and rock no longer stand on columns of their own colour down to the bottom of the screen.
    const deepOf = (b: Biome) => this.surfaceColors(b, b.surface)[2];
    runs.forEach(r => { if (r.s !== 'water') ribbon(r, 0, Infinity, r.t >= 1 ? deepOf(r.biome) : mix(deepOf(r.prev), deepOf(r.biome), r.t), 1); });
    // Deeper in, the snow darkens. The shade follows the lower line of the ground nearby, smoothed, so it runs on
    // unbroken under steps, pits and rooftops instead of copying every edge.
    const lowEdge: number[] = [], low: number[] = [];
    for (let k = k0; k <= k1; k++) { let y = -Infinity; for (let j = k - DEEP_REACH; j <= k + DEEP_REACH; j++) y = Math.max(y, w.sample(j)); lowEdge.push(y); }
    for (let i = 0; i < lowEdge.length; i++) {
      let sum = 0, n = 0;
      for (let j = Math.max(0, i - DEEP_SMOOTH); j <= Math.min(lowEdge.length - 1, i + DEEP_SMOOTH); j++) { sum += lowEdge[j]; n++; }
      low.push(sum / n);
    }
    for (const [depth, alpha] of [[220, 0.1], [420, 0.12]] as const) {
      g.fillStyle(0x0a1830, alpha).beginPath().moveTo(k0 * SEG, low[0] + depth);
      for (let i = 1; i < low.length; i++) g.lineTo((k0 + i) * SEG, low[i] + depth);
      g.lineTo(k1 * SEG, bottom).lineTo(k0 * SEG, bottom).closePath().fillPath();
    }
    // The surface layers stop at a sheer step (a roof edge, a cliff, a lake bank) instead of being dragged down it.
    const pieces: (Run & { c: number })[] = [];
    runs.forEach((r, c) => {
      let a = r.a;
      for (let k = r.a + 1; k <= r.b; k++) {
        if (Math.abs(w.sample(k) - w.sample(k - 1)) <= STEEP) continue;
        if (k - 1 > a) pieces.push({ ...r, a, b: k - 1, c });
        a = k;
      }
      if (r.b > a) pieces.push({ ...r, a, c });
    });
    // Water between the banks
    for (const wt of w.waters) {
      if (wt.x1 < v.x0 || wt.x0 > v.x1) continue;
      const bay = regionAt(Math.max(0, wt.x0 / PX_PER_M)).biome.id === 'baia';
      const light = ratio(this.pal.snow, DAY.snow);
      // Deep water darkens with depth; light plays just under the surface.
      const top = wt.level - 2, ww = wt.x1 - wt.x0, hi = mul(bay ? 0x4fd0d6 : 0x5aa8d6, light);
      g.fillStyle(mul(bay ? 0x1a8e9c : 0x1d5b86, light), 1).fillRect(wt.x0, top, ww, bottom - top);
      g.fillStyle(hi, 0.35).fillRect(wt.x0, top, ww, 46);
      g.fillStyle(hi, 0.18).fillRect(wt.x0, top + 46, ww, 60);
      if (bottom - top > 170) g.fillStyle(0x061424, 0.28).fillRect(wt.x0, top + 170, ww, bottom - top - 170);
      g.fillStyle(hi, 0.8).fillRect(wt.x0, top, ww, 10);
      for (let i = 0, x = wt.x0 + 18; x < wt.x1 - 26; i++, x += 46) {
        g.fillStyle(mul(0xe6fbff, light), 0.12 + 0.25 * (0.5 + 0.5 * Math.sin(this.clock * 2.2 + i * 1.7)));
        g.fillRect(x, top + 18 + ((i * 13) % 31), 16, 2);
      }
      g.lineStyle(2, mul(0xe6fbff, light), 0.85).beginPath();
      for (let x = Math.max(wt.x0, v.x0); x <= Math.min(wt.x1, v.x1); x += 12) {
        const y = wt.level - 2 + Math.sin(x * 0.05 + this.clock * 3) * 1.6;
        if (x === Math.max(wt.x0, v.x0)) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokePath();
    }
    // A soft shade along the face of each sheer drop: one per drop, however many samples it spans (one band per
    // sample overlapped into dark blocks), fading away from the edge.
    const steepDown = (k: number) => w.sample(k) - w.sample(k - 1) > STEEP && w.surfaceSample(k - 1) !== 'water' && w.surfaceSample(k) !== 'water';
    for (let k = k0 + 1; k <= k1; k++) {
      if (!steepDown(k)) continue;
      const a = k - 1;
      while (k + 1 <= k1 && steepDown(k + 1)) k++;
      const xa = a * SEG, ya = w.sample(a), xb = k * SEG, yb = w.sample(k);
      // The upper ground's bands reach the face too (they stopped a sample short of it, leaving a pale wedge).
      const ri = runs.findIndex(r => r.a <= a && a <= r.b);
      if (ri >= 0 && runs[ri].s !== 'roof') for (const [depth, alpha] of [[120, 0.45], [44, 0.55]] as const) {
        g.fillStyle(colors[ri][1], alpha).beginPath().moveTo(xa, ya);
        let px = xa, py = ya, cut = false;
        for (let j = a + 1; j <= k && !cut; j++) {
          const x = j * SEG, y = w.sample(j);
          if (y >= ya + depth) { g.lineTo(px + ((x - px) * (ya + depth - py)) / (y - py), ya + depth); cut = true; }
          else { g.lineTo(x, y); px = x; py = y; }
        }
        if (!cut) g.lineTo(xb, ya + depth);
        g.lineTo(xa, ya + depth).closePath().fillPath();
      }
      for (const [wide, below, alpha] of DROP_SHADE) {
        g.fillStyle(0x0a1830, alpha).beginPath().moveTo(xa - wide, ya + wide * 0.8);
        for (let j = a; j <= k; j++) g.lineTo(j * SEG, w.sample(j));
        g.lineTo(xb, yb + below).lineTo(xa - wide, yb + below).closePath().fillPath();
      }
    }
    // Houses under the roofs of the Tundra village
    for (const h of w.houses) if (h.x1 >= v.x0 && h.x0 <= v.x1) this.drawHouse(h, g, glow);
    // Bands of colour under the surface give the snow its depth, then the bright lip and the rim. With the
    // finished art a tile of snow (ice, stone, shingles) and a lip of fresh snow follow the curve instead.
    const textured = (s: string) => this.isFinal(`rim-${s}`);
    for (const r of pieces) {
      if (r.s === 'water') continue;
      const [surf, bandC] = colors[r.c];
      if (r.s === 'roof') { ribbon(r, 6, 18, bandC, 1); if (!textured('roof')) ribbon(r, 0, 8, surf, 1); continue; }
      ribbon(r, 0, 120, bandC, 0.45);
      ribbon(r, 0, 44, bandC, 0.55);
      if (!textured(r.s)) ribbon(r, 0, r.s === 'rock' ? 4 : 12, surf, 1);
    }
    // Under each house the ground of the street goes on, level with the lower street: its bands here, its snow
    // texture below (each house otherwise stood on a pale column of its own).
    const yards = w.houses.filter(h => h.x1 >= v.x0 && h.x0 <= v.x1).map(h => ({ h, y: Math.max(h.street, w.ground(h.x1 + SEG * 2)) }));
    for (const { h, y } of yards) {
      const bandC = this.surfaceColors(regionAt(Math.max(0, h.x0 / PX_PER_M)).biome, 'snow')[1];
      g.fillStyle(bandC, 0.45).fillRect(h.x0, y, h.x1 - h.x0, 120);
      g.fillStyle(bandC, 0.55).fillRect(h.x0, y, h.x1 - h.x0, 44);
    }
    this.ropeUsed = 0;
    const light = tintOf(this.pal.snow, DAY.snow);
    for (const r of pieces) {
      if (r.s === 'water' || !textured(r.s)) continue;
      const xa = Math.max(r.a * SEG, v.x0 - SEG * 2), xb = Math.min(r.b * SEG, v.x1 + SEG * 2);
      const tx = FINAL!.strips![`tx-${r.s}`], rim = FINAL!.strips![`rim-${r.s}`];
      if (tx) this.strip(`tx-${r.s}`, xa, xb, x => w.ground(x) - 2 + tx.h / 2, 11, light, r.s === 'roof' ? 1 : 0.9, r.s === 'roof' ? 1 : 0);
      this.strip(`rim-${r.s}`, xa, xb, x => w.ground(x) + (0.5 - rim.top) * rim.h, 12, light, 1, 1);
    }
    const txSnow = textured('snow') ? FINAL!.strips!['tx-snow'] : undefined;
    if (txSnow) for (const { h, y } of yards) this.strip('tx-snow', Math.max(h.x0, v.x0 - SEG * 2), Math.min(h.x1, v.x1 + SEG * 2), () => y - 2 + txSnow.h / 2, 11, light, 0.9, 0);
    for (let i = this.ropeUsed; i < this.ropes.length; i++) this.ropes[i].setVisible(false);
    pieces.forEach(r => {
      if (r.s === 'water' || textured(r.s)) return;
      g.lineStyle(r.s === 'ice' ? 2.5 : 3, colors[r.c][3], 1).beginPath();
      g.moveTo(r.a * SEG, w.sample(r.a) - 1);
      for (let k = r.a + 1; k <= r.b; k++) g.lineTo(k * SEG, w.sample(k) - 1);
      g.strokePath();
      if (r.s === 'ice') {
        g.lineStyle(1.6, 0xffffff, 0.7);
        for (let x = Math.ceil((r.a * SEG) / 52) * 52; x < r.b * SEG - 20; x += 52) {
          const y = w.ground(x) + 6, y2 = w.ground(x + 18) + 6;
          g.lineBetween(x, y, x + 18, y2);
        }
      }
    });
  }

  /** The walls under one roof of the village: logs, timber frame or stone, with lit windows and a door. */
  private drawHouse(h: House, g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics) {
    const w = this.sim!.world, shade = ratio(this.pal.shade, DAY.shade), snow = ratio(this.pal.snow, DAY.snow);
    const x0 = h.x0 + SEG / 2 + 6, x1 = h.x1 - SEG - 6, base = Math.max(h.street, w.ground(h.x1 + SEG * 2)) + 4;
    if (x1 - x0 < 60) return;
    const top = (x: number) => w.ground(x) + 14;
    const style = h.style % 3;
    const wall = mul([0x7b5234, 0xe2d2b2, 0x8790a4][style], shade), dark = mul([0x4a2e1b, 0x5b3b25, 0x565d70][style], shade);
    const beam = mul(0x5b3b25, shade), frame = mul(0x3a2414, shade);
    // The wall, its top following the underside of the roof
    g.fillStyle(wall, 1).beginPath().moveTo(x0, base);
    for (let x = x0; x < x1; x += SEG) g.lineTo(x, top(x));
    g.lineTo(x1, top(x1)).lineTo(x1, base).closePath().fillPath();
    // The stretch of a horizontal line at y that is under the roof (the roof is flat or one gable)
    const span = (y: number): [number, number] | null => {
      let a = Infinity, b = -Infinity;
      for (let x = x0; x <= x1; x += 8) if (top(x) + 4 <= y) { a = Math.min(a, x); b = Math.max(b, x); }
      return a < b ? [a, b] : null;
    };
    const roofLow = Math.max(top(x0), top(x1), top((x0 + x1) / 2));
    if (style === 0) {
      // Logs: a dark seam and a lit edge every course, and the log ends at the corners
      for (let y = base - 12; y > roofLow - 40; y -= 11) {
        const sp = span(y); if (!sp) continue;
        g.fillStyle(dark, 0.7).fillRect(sp[0], y, sp[1] - sp[0], 2);
        g.fillStyle(0xffffff, 0.08).fillRect(sp[0], y + 2, sp[1] - sp[0], 2);
        for (const cx of [x0 + 1, x1 - 1]) if (cx >= sp[0] - 8 && cx <= sp[1] + 8) g.fillStyle(mul(0xa4764c, shade), 1).fillCircle(cx, y - 4, 4.5);
      }
    } else if (style === 1) {
      // Timber frame: posts, a rail at the sill and braces in the plain panels
      const posts = Math.max(2, Math.round((x1 - x0) / 70));
      g.fillStyle(beam, 1);
      for (let i = 0; i <= posts; i++) {
        const px = lerp(x0, x1 - 6, i / posts);
        g.fillRect(px, Math.min(top(px), top(px + 6)), 6, base - Math.min(top(px), top(px + 6)));
      }
      const rail = base - 58, sp = span(rail);
      if (sp) g.fillRect(sp[0], rail, sp[1] - sp[0], 5);
      g.lineStyle(5, beam, 1);
      for (let i = 0; i < posts; i++) {
        const a = lerp(x0, x1 - 6, i / posts) + 6, b = lerp(x0, x1 - 6, (i + 1) / posts);
        if (i % 2 === 1 && b - a > 30) g.lineBetween(a + 2, base - 10, b - 2, rail + 6);
      }
    } else {
      // Stone: courses and staggered joints
      let row = 0;
      for (let y = base - 13; y > roofLow - 40; y -= 13, row++) {
        const sp = span(y); if (!sp) continue;
        g.fillStyle(dark, 0.75).fillRect(sp[0], y, sp[1] - sp[0], 2);
        g.fillStyle(0xffffff, 0.07).fillRect(sp[0], y + 2, sp[1] - sp[0], 3);
        for (let x = x0 + (row % 2 ? 11 : 0) + 22; x < x1 - 6; x += 22) if (x > sp[0] && x < sp[1] && top(x) + 4 <= y - 11) g.fillStyle(dark, 0.6).fillRect(x, y - 11, 2, 11);
      }
    }
    // Corners, foundation and the shadow under the eaves
    g.fillStyle(dark, 0.9).fillRect(x0, Math.min(top(x0), base), 4, base - top(x0)).fillRect(x1 - 4, Math.min(top(x1), base), 4, base - top(x1));
    g.fillStyle(mul(0x5d6474, shade), 1).fillRect(x0 - 2, base - 12, x1 - x0 + 4, 12);
    g.fillStyle(mul(0x3c4250, shade), 1);
    for (let x = x0 + 4; x < x1 - 10; x += 26) g.fillRect(x, base - 12, 2, 12);
    g.fillStyle(0x000000, 0.18).beginPath().moveTo(x0, top(x0));
    for (let x = x0; x < x1; x += SEG) g.lineTo(x, top(x));
    g.lineTo(x1, top(x1));
    for (let x = x1; x > x0; x -= SEG) g.lineTo(x, top(x) + 30);
    g.lineTo(x0, top(x0) + 30).closePath().fillPath();
    // Windows (and a door when the wall is tall enough), lit as the evening comes
    const lit = mix(mul(0x53627a, shade), 0xffcf6e, 0.25 + this.night * 0.75), sill = mul(0xf4f8ff, snow);
    const mid = (x0 + x1) / 2, wy = roofLow + 30, ww = 24, wh = 28;
    const door = base - wy - wh > 58;
    const xs = x1 - x0 > 250 && !door ? [0.2, 0.5, 0.8] : [0.24, 0.76];
    if (wy + wh < base - 22) for (const f of xs) {
      const wx = lerp(x0, x1, f);
      if (style !== 2) g.fillStyle(mul(0x2f4f6a, shade), 1).fillRect(wx - ww / 2 - 9, wy, 8, wh).fillRect(wx + ww / 2 + 1, wy, 8, wh);
      g.fillStyle(frame, 1).fillRect(wx - ww / 2 - 2, wy - 2, ww + 4, wh + 4);
      g.fillStyle(lit, 1).fillRect(wx - ww / 2, wy, ww, wh);
      g.fillStyle(0xffffff, 0.18 * (1 - this.night)).fillRect(wx - ww / 2 + 2, wy + 2, 6, wh - 4);
      g.fillStyle(frame, 1).fillRect(wx - 1, wy, 2, wh).fillRect(wx - ww / 2, wy + wh / 2 - 1, ww, 2);
      g.fillStyle(sill, 1).fillRect(wx - ww / 2 - 4, wy + wh + 1, ww + 8, 4);
      if (this.night > 0.05) {
        glow.fillStyle(0xffb347, 0.1 * this.night).fillRect(wx - ww / 2 - 8, wy - 8, ww + 16, wh + 16);
        glow.fillStyle(0xffd98a, 0.16 * this.night).fillRect(wx - ww / 2, wy, ww, wh);
      }
    }
    if (door) {
      const dw = 26, dh = 44, dy = base - 12 - dh;
      g.fillStyle(frame, 1).fillRect(mid - dw / 2 - 3, dy - 3, dw + 6, dh + 3).fillCircle(mid, dy, dw / 2 + 3);
      g.fillStyle(mul(0x6e4528, shade), 1).fillRect(mid - dw / 2, dy, dw, dh).fillCircle(mid, dy, dw / 2);
      g.fillStyle(frame, 0.8).fillRect(mid - 5, dy - 8, 2, dh + 8).fillRect(mid + 4, dy - 8, 2, dh + 8);
      g.fillStyle(0xf2c14e, 1).fillRect(mid + 7, dy + dh / 2, 3, 3);
      g.fillStyle(lit, 1).fillCircle(mid, dy - 2, 5);
      g.fillStyle(sill, 1).fillRect(mid - dw / 2 - 6, base - 13, dw + 12, 4);
    }
    // Snow piled at the foot of the walls
    g.fillStyle(sill, 1).fillEllipse(x0 + 6, base - 2, 34, 14).fillEllipse(x1 - 6, base - 2, 34, 14);
  }

  /** A finished terrain strip laid along the slope from xa to xb, its centre line at y(x), cut in whole samples. */
  private strip(key: string, xa: number, xb: number, y: (x: number) => number, depth: number, tint: number, top: number, bottom: number) {
    const st = FINAL?.strips?.[key], fr = FINAL?.frames[key];
    if (!st || !fr || xb <= xa) return;
    const [pg, fx, fy, fw, fh, , , k] = fr;
    const texKey = `atlas-${pg}`, tex = this.textures.get(texKey);
    const L = st.w, n = Math.round(L / SEG), px = fw / n;
    for (let c = Math.floor(xa / L); c * L < xb; c++) {
      const i0 = Math.max(0, Math.floor((xa - c * L) / SEG)), i1 = Math.min(n, Math.ceil((xb - c * L) / SEG));
      if (i1 <= i0) continue;
      const name = `${key}:${i0}:${i1}`;
      if (!tex.has(name)) tex.add(name, 0, fx + i0 * px, fy, (i1 - i0) * px, fh);
      const pts: { x: number; y: number }[] = [];
      for (let i = i0; i <= i1; i++) { const x = c * L + i * SEG; pts.push({ x: x / k, y: y(x) / k }); }
      let rope = this.ropes[this.ropeUsed++];
      if (!rope) { rope = this.add.rope(0, 0, texKey, name, pts); this.worldLayer.add(rope); this.ropes.push(rope); }
      rope.setVisible(true).setScale(k).setDepth(depth).setTexture(texKey, name);
      rope.setPoints(pts);
      rope.setColors(tint);
      rope.setAlphas(top, bottom);
    }
  }

  private drawRails(v: View) {
    const g = this.railG, glow = this.glowG, w = this.sim!.world;
    g.clear();
    this.bridgePieces.begin();
    for (const r of w.rails) {
      const x0 = r.xs[0], x1 = r.xs[r.xs.length - 1];
      if (x1 < v.x0 || x0 > v.x1 || r.kind === 'tronco' || r.kind === 'muro') continue;
      if (r.kind === 'gelo') this.drawBridge(r, g, glow);
      else {
        const y0 = r.ys[0], y1 = r.ys[r.ys.length - 1];
        g.lineStyle(4, 0x3b2717, 1);
        g.lineBetween(x0, y0 - 6, x0, w.ground(x0)); g.lineBetween(x1, y1 - 6, x1, w.ground(x1));
        g.lineStyle(2, r.kind === 'varal' ? 0xd9c9a8 : 0x8a7a60, 1).lineBetween(x0, y0, x1, y1);
        const n = Math.floor((x1 - x0) / 26);
        const colors = r.kind === 'varal' ? [0xc94f3d, 0x5cc8f0, 0xefe0bf, 0x7a9a4a] : [0xf2c14e, 0xc94f3d, 0x5cc8f0, 0x7af0c2];
        for (let i = 1; i < n; i++) {
          const x = x0 + i * 26, y = lerp(y0, y1, (x - x0) / (x1 - x0));
          const sway = Math.sin(this.clock * 4 + i) * 1.5;
          g.fillStyle(colors[i % colors.length], 1);
          if (r.kind === 'varal') g.fillRect(x - 6 + sway, y + 1, 12, 14 + (i % 3) * 3);
          else g.fillTriangle(x - 7, y, x + 7, y, x + sway, y + 16);
        }
      }
    }
    this.bridgePieces.end();
  }
  private drawBridge(r: Rail, g: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics) {
    const fade = r.growing || r.life < 0 ? 1 : clamp(1 - (r.age - r.life + 0.5) / 1.3, 0, 1);
    const ending = !r.growing && r.life >= 0 && r.age > r.life - 0.6;
    const flicker = ending ? 0.55 + 0.45 * Math.sin(this.clock * 40) : 1;
    const a = fade * flicker;
    if (a <= 0) return;
    const pts = r.xs.map((x, i) => new Phaser.Math.Vector2(x, r.ys[i]));
    glow.lineStyle(16, 0x6fd2ff, 0.22 * a).strokePoints(pts);
    if (this.isFinal('br-mid-0')) { this.bridgeArt(r, a, ending, fade < 1); return; }
    g.lineStyle(8, 0x2a7fb0, a).strokePoints(pts);
    g.lineStyle(5, 0xbfeeff, a).strokePoints(pts);
    g.lineStyle(1.5, 0xffffff, a).strokePoints(pts.map(p => new Phaser.Math.Vector2(p.x, p.y - 1.5)));
    if (r.growing) {
      const n = r.xs.length - 1;
      this.glitter.setParticleTint(0xbfeeff);
      if (Math.random() < 0.6 * this.quality) this.glitter.emitParticleAt(r.xs[n], r.ys[n], 1);
    }
  }

  /** The finished ice bridge: slabs laid along the path, a cap at each end, cracking before it melts. */
  private bridgeArt(r: Rail, a: number, ending: boolean, breaking: boolean) {
    const mid = FINAL!.frames['br-mid-0'];
    const L = mid[3] * mid[7] * 0.94;
    let total = 0;
    const seg: number[] = [0];
    for (let i = 1; i < r.xs.length; i++) seg.push((total += Math.hypot(r.xs[i] - r.xs[i - 1], r.ys[i] - r.ys[i - 1])));
    const n = Math.max(1, Math.ceil(total / L));
    let j = 1;
    for (let i = 0; i < n; i++) {
      const d = Math.min(total, (i + 0.5) * (total / n));
      while (j < seg.length - 1 && seg[j] < d) j++;
      const k = (d - seg[j - 1]) / ((seg[j] - seg[j - 1]) || 1);
      const x = lerp(r.xs[j - 1], r.xs[j] ?? r.xs[j - 1], k), y = lerp(r.ys[j - 1], r.ys[j] ?? r.ys[j - 1], k);
      const ang = Math.atan2((r.ys[j] ?? y) - r.ys[j - 1], (r.xs[j] ?? x) - r.xs[j - 1]);
      const key = breaking ? 'br-break' : ending ? 'br-crack' : i === 0 ? 'br-start' : i === n - 1 && r.growing ? 'br-end' : `br-mid-${i % 2}`;
      const s = this.bridgePieces.use(r.id * 1000 + i, key);
      s.setPosition(x, y).setRotation(ang).setAlpha(a).setScale(s.scaleX * (total / n / L) * 0.94 + 0.001, s.scaleY);
    }
  }

  private drawThings(v: View, sim: Sim) {
    const w = sim.world, t = this.clock, night = this.night;
    const farTint = mix(0xffffff, hex(this.pal.fog), 0.45);
    const lightTint = tintOf(this.pal.snow, DAY.snow);
    this.decorFar.begin(); this.decorNear.begin(); this.obstacles.begin(); this.obstacleRims.begin(); this.branchTrees.begin(); this.pickups.begin(); this.glows.begin(); this.markers.begin(); this.shots.begin();
    this.labelSeen.clear();
    const pad = 260;
    for (const d of w.decor) {
      if (d.x < v.x0 - pad || d.x > v.x1 + pad) continue;
      const pool = d.far ? this.decorFar : this.decorNear;
      const s = this.look(pool.use(d.id, `dc-${d.kind}`), `dc-${d.kind}`, d.scale * (d.far ? 0.82 : 1));
      s.setPosition(d.x, d.base + (d.far ? 16 : 3)).setFlipX(d.flip).setTint(d.far ? farTint : lightTint);
      if ((d.kind === 'lampiao' || d.kind === 'tocha') && night > 0.05) {
        const gl = this.glows.use(d.id, 'fx-glow');
        gl.setPosition(d.x, d.base - (d.kind === 'lampiao' ? 74 : 50) * d.scale).setScale(1.3 + Math.sin(t * 6 + d.id) * 0.05).setBlendMode(Phaser.BlendModes.ADD).setAlpha(night * 0.9).setTint(d.kind === 'tocha' ? 0x9fe4ff : 0xffcf7a);
      }
    }
    for (const o of w.obstacles) {
      if (o.x < v.x0 - pad || o.x > v.x1 + pad) continue;
      if (o.broken) {
        // What is left of a shattered snowman stays on the snow.
        if (o.kind === 'boneco' && this.isFinal('ob-boneco-quebrado')) this.obstacles.use(o.id, 'ob-boneco-quebrado').setPosition(o.x, o.base + 3).setRotation(o.angle * 0.85).setTint(lightTint);
        continue;
      }
      // Sleeping bears breathe and seals clap: two frames each in the finished art.
      const alt = (o.kind === 'urso' && !o.frozen && this.isFinal('ob-urso-1') && Math.sin(t * 1.6 + o.id) > 0.35) || (o.kind === 'foca' && this.isFinal('ob-foca-1') && Math.sin(t * 5 + o.id * 2) > 0.6);
      const key = o.kind === 'urso' && o.frozen ? 'ob-urso-gelo' : `ob-${o.kind}${alt ? '-1' : ''}`;
      const s = this.obstacles.use(o.id, key);
      const lean = o.kind === 'galho' ? 0 : o.kind === 'coluna' || o.kind === 'chamine' ? o.angle * 0.25 : o.angle * 0.85;
      s.setPosition(o.x, o.base - o.lift + 2).setRotation(lean).setTint(lightTint);
      if (o.kind === 'urso' && !o.frozen && !alt) s.setScale(s.scaleX, s.scaleY * (1 + Math.sin(t * 2 + o.id) * 0.03));
      this.rim(o.id, key, s);
      if (o.kind === 'galho') {
        const tree = this.look(this.branchTrees.use(o.id, 'dc-pinheiro-a'), 'dc-pinheiro-a', this.isFinal('dc-pinheiro-a') ? 1 : 1.05);
        tree.setPosition(o.x - o.w / 2 - 4, o.base + 4).setTint(lightTint);
      }
    }
    for (const p of w.pickups) {
      if (p.got || p.x < v.x0 - 60 || p.x > v.x1 + 60) continue;
      // The finished crystals turn by themselves (six frames); the stand-ins fake it by squeezing.
      const n = this.frames(`pk-${p.kind}`);
      const s = this.pickups.use(p.id, n ? `pk-${p.kind}-${Math.floor(t * 9 + p.ph * 3) % n}` : `pk-${p.kind}`);
      const bob = Math.sin(t * 3 + p.ph) * 4;
      s.setPosition(p.x, p.y + bob);
      if (!n && p.kind !== 'runa') s.setScale(s.scaleX * (0.72 + 0.28 * Math.abs(Math.cos(t * 2.2 + p.ph))), s.scaleY);
      if (p.kind !== 'cristal') {
        const gl = this.glows.use(-p.id, 'fx-glow');
        gl.setPosition(p.x, p.y + bob).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1 + Math.sin(t * 4) * 0.1).setAlpha(0.8).setTint(p.kind === 'raro' ? 0xc9a8ff : 0x7af0ff);
      }
    }
    // Gates into each place, a post every 250 m, and a golden flag at the record. Their names are made a little
    // before they come into view (see LABEL_AHEAD).
    const ahead = v.x1 + pad + LABEL_AHEAD;
    this.labelBudget = 1;
    for (const p of w.portals) {
      if (p.x < v.x0 - pad || p.x > ahead) continue;
      const show = p.x <= v.x1 + pad;
      // Each place has its own gateway (the start has the plain signpost); the name goes on its blank plaque.
      const id = p.biome.id === BIOMES[0].id ? 'placa' : p.biome.id;
      const key = this.isFinal(`mk-portal-${id}`) ? `mk-portal-${id}` : 'mk-portal';
      // Both posts reach the snow: the gateway stands on the lower of the two (the world gives it a level bench).
      const base = Math.max(p.base, w.ground(p.x - 72), w.ground(p.x + 72)) + 4;
      if (show) this.markers.use(p.id, key).setPosition(p.x, base).setTint(lightTint);
      const fr = FINAL?.frames[key], bd = FINAL?.boards?.[key];
      if (fr && bd) {
        const [, , , fw, fh, ox, oy, s] = fr, W = fw * s, H = fh * s, [ink, line] = BOARD_INK[id] ?? BOARD_INK.placa;
        this.label(`portal-${p.id}`, p.biome.name, p.x + (bd[0] - ox) * W, base - (oy - bd[1]) * H, 16, ink, line, bd[2] * W, bd[3] * H, show);
      } else this.label(`portal-${p.id}`, p.biome.name, p.x, base - 83, 15, '#3b2717', null, 112, 0, show);
    }
    // Posts and the flag stand on firm snow near their mark (up to 8 m off, never on water, a ramp or a drop).
    const step = 250 * PX_PER_M;
    for (let mark = Math.ceil((v.x0 - 200) / step) * step; mark <= ahead + 200; mark += step) {
      if (mark <= 0) continue;
      const x = this.spotFor(w, mark);
      if (x === null || x < v.x0 - pad || x > ahead) continue;
      const base = w.ground(x), show = x <= v.x1 + pad;
      if (show) this.markers.use(-1000000 - mark, 'mk-placa').setPosition(x, base + 4).setTint(lightTint);
      this.label(`m-${mark}`, `${Math.round(mark / PX_PER_M)} m`, x + 6, base - 58, 18, '#2a1a10', null, 115, 0, show);
    }
    if (this.recordM > 20 && sim.phase !== 'demo') {
      const x = this.spotFor(w, Math.round(this.recordM * PX_PER_M));
      if (x !== null && x > v.x0 - pad && x < ahead) {
        const show = x < v.x1 + pad;
        if (show) this.markers.use(-1, 'mk-recorde').setPosition(x, w.ground(x) + 4);
        this.label('recorde', 'Recorde', x + 12, w.ground(x) - 124, 20, '#f9dc86', '#3b2717', 115, 0, show);
      }
    }
    sim.shots.forEach((s, i) => {
      const nb = this.frames('fx-bolt');
      const b = this.shots.use(i + 1, nb ? `fx-bolt-${Math.floor(this.clock * 18 + i) % nb}` : 'fx-bolt');
      b.setPosition(s.x, s.y).setRotation(Math.atan2(s.vy, s.vx)).setBlendMode(Phaser.BlendModes.ADD);
      const gl = this.glows.use(-1e9 - i, 'fx-glow');
      gl.setPosition(s.x, s.y).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setAlpha(0.9).setTint(0x9fe4ff);
      this.glitter.setParticleTint(0xbfeeff);
      if (Math.random() < this.quality) this.glitter.emitParticleAt(s.x, s.y, 1);
    });
    this.decorFar.end(); this.decorNear.end(); this.obstacles.end(); this.obstacleRims.end(); this.branchTrees.end(); this.pickups.end(); this.glows.end(); this.markers.end(); this.shots.end();
    for (const [k, txt] of this.labels) if (!this.labelSeen.has(k)) { txt.destroy(); this.labels.delete(k); }
  }
  /**
   * A dark rim around a hazard, from eight copies of its silhouette just behind it: painted scenery has none, so
   * what Galdrim must dodge reads apart from the background at a glance.
   */
  private rim(id: number, key: string, s: Phaser.GameObjects.Image) {
    const ink = mix(0x0b1424, hex(this.pal.fog), this.night * 0.15);
    RIM.forEach(([dx, dy], j) => {
      this.obstacleRims.use(id * RIM.length + j, key)
        .setPosition(s.x + dx * RIM_W, s.y + dy * RIM_W).setRotation(s.rotation).setScale(s.scaleX, s.scaleY).setFlipX(s.flipX)
        .setTint(ink).setTintMode(Phaser.TintModes.FILL).setAlpha(0.92);
    });
  }
  /**
   * A name written in the world. With `fitH` the type shrinks until the words fit a wrap x fitH box. With `show` false
   * it is only made ready, hidden, ahead of the view: one such label per frame.
   */
  private label(key: string, text: string, x: number, y: number, size: number, color: string, stroke: string | null, wrap = 115, fitH = 0, show = true) {
    let t = this.labels.get(key);
    if (!t) {
      if (!show && this.labelBudget <= 0) return;
      this.labelBudget--;
      const f = fitH ? this.fitLabel(text, size, wrap, fitH, stroke) : size;
      t = this.makeText(text, this.labelStyle(f, color, stroke, wrap, fitH)).setOrigin(0.5, 0.5).setScale(0.5).setDepth(19);
      this.worldLayer.add(t);
      this.labels.set(key, t);
    }
    t.setPosition(x, y).setVisible(show);
    this.labelSeen.add(key);
  }
  private labelStyle(f: number, color: string, stroke: string | null, wrap: number, fitH: number): Phaser.Types.GameObjects.Text.TextStyle {
    return { fontFamily: '"Cinzel", Georgia, serif', fontStyle: '700', fontSize: `${f * 2}px`, color, align: 'center', stroke: stroke ?? undefined, strokeThickness: stroke ? (fitH ? 4 : 6) : 0, wordWrap: { width: wrap * 2 }, lineSpacing: -f * 0.3 };
  }
  /** The largest size (8 at least) at which a plaque's words fit its box, worked out with Phaser's own wrap and sizing, without drawing. */
  private fitLabel(text: string, size: number, wrap: number, fitH: number, stroke: string | null) {
    const id = `${text}|${size}|${wrap}|${fitH}|${stroke ? 1 : 0}`;
    const known = this.labelFits.get(id);
    if (known) return known;
    const t = (this.labelScratch ??= this.make.text({ text: '', style: this.labelStyle(size, '#000', stroke, wrap, fitH) }, false));
    const st = t.style as FontStyle;
    st.wordWrapWidth = wrap * 2;
    st.strokeThickness = stroke ? 4 : 0;
    let f = size;
    for (; f > 8; f--) {
      st.fontSize = `${f * 2}px`;
      st._font = [st.fontStyle, st.fontSize, st.fontFamily].join(' ').trim();
      st.metrics = this.metricsOf(st);
      t.lineSpacing = -f * 0.3;
      const box = Phaser.GameObjects.GetTextSize(t, st.metrics, t.getWrappedText(text));
      if (box.height / 2 <= fitH && box.width / 2 <= wrap + 1) break;
    }
    if (this.fontsReady) this.labelFits.set(id, f);
    return f;
  }
  private metricsOf(st: FontStyle) {
    let m = this.fontMetrics.get(st._font);
    if (!m) { m = Phaser.GameObjects.MeasureText(st); if (this.fontsReady) this.fontMetrics.set(st._font, m); }
    return m;
  }
  /** A text whose font is measured once: each new one otherwise has Phaser scan the glyphs' pixels, a hitch mid-run. */
  private makeText(str: string, style: Phaser.Types.GameObjects.Text.TextStyle) {
    const font = [style.fontStyle ?? '', style.fontSize, style.fontFamily].join(' ').trim();
    const metrics = this.fontMetrics.get(font);
    const t = this.add.text(0, 0, str, metrics ? { ...style, metrics } : style);
    if (!metrics && this.fontsReady) this.fontMetrics.set(font, t.style.getTextMetrics());
    return t;
  }
  private fontsReady = false;
  /** The type is a web font that may arrive after the scene: measures are kept only once it is here, and the popups
   *  (made at the start, perhaps with the fallback) take its measure then. */
  private whenFontsReady() {
    const fonts = document.fonts;
    if (!fonts?.load) return;
    const faces = ['800 36px "Alegreya"', '700 32px "Cinzel"'];
    Promise.all(faces.map(f => fonts.load(f))).catch(() => []).then(() => {
      if (!faces.every(f => fonts.check(f))) return;
      this.fontMetrics.clear();
      this.labelFits.clear();
      this.fontsReady = true;
      for (const p of this.popups) if (p.text.active) p.text.style.update(true);
    });
  }

  private drawGaldrim(sim: Sim, x: number, y: number, rot: number, dt: number) {
    const pose = sim.pose, t = this.clock;
    // After a fall he comes to rest sitting (or face down) on the slope instead of spinning on.
    if (pose === 'crash' && this.finalGal && !this.crashSettled && t - this.crashAt > 0.45 && sim.speed < 90) this.crashSettled = true;
    if (this.crashSettled) rot = sim.world.angle(x);
    const air = (sim.state === 'air' || sim.state === 'crash') && !this.crashSettled;
    this.pivotMix += ((air ? 1 : 0) - this.pivotMix) * (1 - Math.exp(-14 * (dt || 0.016)));
    // Center of the body: on the snow it sits above the feet along the slope; in the air it follows the jump.
    const c = Math.cos(rot), s = Math.sin(rot);
    const cx = x + lerp(PIVOT * s, 0, this.pivotMix), cy = y + lerp(-PIVOT * c, -PIVOT, this.pivotMix);
    this.gal.setPosition(cx, cy).setRotation(rot);
    // Shadow on the snow (or rail) right below: smaller and fainter the higher he flies, so the landing is easy to read.
    const w = sim.world, below = sim.rail ? w.railY(sim.rail, x) : w.ground(x);
    const h = Math.max(0, below - y), fade = clamp(1 - h / 420, 0.15, 1);
    this.shadow.setPosition(x, below + 1).setRotation(sim.rail ? w.railAngle(sim.rail, x) : w.angle(x)).setScale(4.2 * fade, 0.55 * fade).setAlpha(0.32 * fade).setVisible(sim.state !== 'crash' && w.surfaceAt(x) !== 'water');

    if (this.finalGal) { this.drawPose(sim, pose, dt); return; }
    let frame = FRAME.glide, sx = 1, sy = 1, staff = -0.55;
    switch (pose) {
      case 'tuck': sx = 1.05; sy = 0.88; staff = -1.2; break;
      case 'push': frame = Math.floor(t * 6) % 2 ? FRAME.stride : FRAME.stand; staff = -0.2 + Math.sin(t * 12) * 0.5; break;
      case 'takeoff': frame = FRAME.stride; sx = 0.92; sy = 1.08; staff = -0.9; break;
      case 'air': frame = FRAME.stride; staff = -0.95; break;
      case 'flip': frame = FRAME.stride; sx = 0.94; sy = 0.9; staff = -1.4; break;
      case 'land': sx = 1.1; sy = 0.86; staff = -0.4; break;
      case 'grind': sx = 1.04; sy = 0.94; staff = -1.45; break;
      case 'cast': frame = FRAME.wave; staff = 0.95; break;
      case 'wobble': staff = -0.2 + Math.sin(t * 30) * 0.6; break;
      case 'celebrate': frame = FRAME.wave; staff = 1.2; break;
      case 'lookback': staff = -0.7; break;
      case 'crash': frame = FRAME.stand; staff = 2.2; break;
    }
    this.body.setFrame(frame).setFlipX(pose === 'lookback' && Math.sin(t * 5) > -0.2);
    const k = 1 - Math.exp(-18 * (dt || 0.016));
    this.squash.x += (sx - this.squash.x) * k;
    this.squash.y += (sy - this.squash.y) * k;
    this.body.setScale(BODY_SCALE * this.squash.x, BODY_SCALE * this.squash.y);
    this.galInner.setRotation(pose === 'wobble' ? Math.sin(t * 34) * 0.14 : 0);
    this.staffAngle += (staff - this.staffAngle) * (1 - Math.exp(-14 * (dt || 0.016)));
    const hx = 12 * this.squash.x, hy = -40 * this.squash.y;
    this.staff.setPosition(hx, hy + 22).setRotation(this.staffAngle);
    const ox = hx + Math.sin(this.staffAngle) * 34, oy = hy + 22 - Math.cos(this.staffAngle) * 34;
    const charge = sim.mana / MAGIC.max;
    this.orb.setPosition(ox, oy).setScale(0.35 + charge * 0.25 + (pose === 'cast' ? 0.5 : 0)).setAlpha(0.25 + charge * 0.45 + (pose === 'cast' ? 0.4 : 0));
    this.auraGlow.setAlpha(sim.aura > 0 ? 0.55 + Math.sin(t * 10) * 0.15 : 0);
    const tint = sim.aura > 0 ? mix(0xffffff, 0x9fe4ff, 0.35 + Math.sin(t * 10) * 0.15) : mix(0xffffff, tintOf(this.pal.snow, DAY.snow), 0.6);
    this.body.setTint(tint);
    this.skis.setTint(tint);
    this.updateScarf(cx, cy, rot, dt);
  }
  /** Galdrim drawn with the finished poses: a frame per state, a light squash, the orb's glow on the staff. */
  private drawPose(sim: Sim, pose: string, dt: number) {
    const t = this.clock;
    let key = `gal-glide-${Math.floor(t * (2.4 + sim.speed / 280)) % 2}`, sx = 1, sy = 1;
    switch (pose) {
      case 'tuck': key = 'gal-tuck'; break;
      case 'push': key = Math.floor(t * 5) % 2 ? 'gal-push' : 'gal-glide-0'; break;
      case 'takeoff': key = 'gal-takeoff'; sx = 0.97; sy = 1.04; break;
      case 'air': key = sim.vy > 520 ? 'gal-windup' : 'gal-air'; break;
      case 'flip': key = 'gal-flip'; break;
      case 'land': key = 'gal-land'; sx = 1.05; sy = 0.95; break;
      case 'grind': key = 'gal-grind'; break;
      case 'cast': key = t - this.castAt < 0.14 ? 'gal-cast-0' : 'gal-cast-1'; break;
      case 'wobble': key = 'gal-wobble'; break;
      case 'celebrate': key = 'gal-cheer'; break;
      case 'lookback': key = 'gal-look'; break;
      case 'crash': {
        const ct = t - this.crashAt;
        key = this.crashSettled ? (this.crashFace ? 'gal-faceplant' : `gal-dazed-${Math.floor(ct * 2.2) % 2}`) : `gal-tumble-${Math.floor(ct * 11) % 3}`;
        break;
      }
    }
    if (!this.looks.has(key)) key = 'gal-glide-0';
    const k = 1 - Math.exp(-18 * (dt || 0.016));
    this.squash.x += (sx - this.squash.x) * k;
    this.squash.y += (sy - this.squash.y) * k;
    const l = this.looks.get(key)!;
    this.look(this.body, key);
    this.body.setScale(l.s * this.squash.x, l.s * this.squash.y).setFlipX(false);
    // Drawings centred on themselves (tumbles) spin around the middle of the body, not around the feet.
    this.body.setPosition(0, l.oy === 0.5 ? -PIVOT : 0);
    this.galInner.setRotation(pose === 'wobble' ? Math.sin(t * 30) * 0.08 : 0);
    const orb = FINAL?.orb?.[key];
    const charge = sim.mana / MAGIC.max;
    if (orb) this.orb.setPosition(orb[0] * this.squash.x, orb[1] * this.squash.y);
    this.orb.setScale(0.32 + charge * 0.22 + (pose === 'cast' ? 0.45 : 0)).setAlpha(orb ? 0.2 + charge * 0.4 + (pose === 'cast' ? 0.4 : 0) : 0);
    this.auraGlow.setAlpha(sim.aura > 0 ? 0.4 + Math.sin(t * 10) * 0.12 : 0);
    const tint = sim.aura > 0 ? mix(0xffffff, 0x9fe4ff, 0.3 + Math.sin(t * 10) * 0.12) : mix(0xffffff, tintOf(this.pal.snow, DAY.snow), 0.6);
    this.body.setTint(tint);
    // The ring of the Aura de Inverno turns around him while it lasts.
    const ring = this.frames('fx-aura');
    if (sim.aura > 0 && ring) {
      this.look(this.auraRing, `fx-aura-${Math.floor(t * 12) % ring}`, 0.9 + Math.sin(t * 6) * 0.05);
      this.auraRing.setVisible(true).setPosition(this.gal.x, this.gal.y).setAlpha(Math.min(1, sim.aura * 2) * 0.85);
    } else this.auraRing.setVisible(false);
  }

  /** World point of a spot on Galdrim's body (local to the feet, before squash). */
  private galPoint(lx: number, ly: number) {
    const r = this.gal.rotation + this.galInner.rotation, c = Math.cos(r), s = Math.sin(r);
    const px = lx, py = ly + PIVOT;
    return { x: this.gal.x + c * px - s * py, y: this.gal.y + s * px + c * py };
  }
  private updateScarf(_cx: number, _cy: number, _rot: number, dt: number) {
    const sim = this.sim!;
    const neck = this.galPoint(-7 * this.squash.x, -47 * this.squash.y);
    const n = 6, len = 4.5;
    if (this.scarf.length !== n) this.scarf = Array.from({ length: n }, (_, i) => ({ x: neck.x - i * len, y: neck.y, px: 0, py: 0 }));
    // The scarf streams back against the motion, hangs when slow, and flutters more towards the tip.
    const vx = sim.state === 'crash' ? sim.vx : sim.vx - (sim.wind.left > 0 ? sim.wind.force * 0.5 : 0), vy = sim.vy;
    const speed = Math.hypot(vx, vy);
    const back = Math.atan2(-vy, -vx), sag = 0.18 + clamp(1 - speed / 520, 0, 1) * 0.7;
    const base = back + angleDiff(Math.PI / 2, back) * sag;
    const k = 1 - Math.exp(-26 * (dt || 0.016));
    let x = neck.x, y = neck.y;
    this.scarf[0].x = x; this.scarf[0].y = y;
    for (let i = 1; i < n; i++) {
      const a = base + Math.sin(this.clock * (11 + speed / 90) - i * 0.9) * (0.1 + i * 0.07);
      x += Math.cos(a) * len; y += Math.sin(a) * len;
      const p = this.scarf[i];
      p.x += (x - p.x) * k; p.y += (y - p.y) * k;
      x = p.x; y = p.y;
    }
    // A ribbon that narrows to the tip, with a dark outline.
    const g = this.scarfG;
    g.clear();
    const left: Phaser.Math.Vector2[] = [], right: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < n; i++) {
      const a = this.scarf[Math.max(0, i - 1)], b = this.scarf[Math.min(n - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const half = lerp(4.2, 1.6, i / (n - 1));
      left.push(new Phaser.Math.Vector2(this.scarf[i].x - (dy / d) * half, this.scarf[i].y + (dx / d) * half));
      right.push(new Phaser.Math.Vector2(this.scarf[i].x + (dy / d) * half, this.scarf[i].y - (dx / d) * half));
    }
    const ribbon = [...left, ...right.reverse()];
    g.fillStyle(sim.aura > 0 ? 0x9fe4ff : 0x3f9fd8, 1).fillPoints(ribbon, true);
    g.lineStyle(1.6, 0x142030, 1).strokePoints(ribbon, true, true);
    g.fillStyle(0xbfeeff, 0.75).fillCircle(this.scarf[0].x, this.scarf[0].y, 2.4);
  }

  private drawTrail(sim: Sim, x: number, y: number) {
    const onSnow = sim.state === 'ground' || sim.state === 'rail';
    const tr = this.trail, last = this.lastTrail;
    if (!onSnow) { if (!last.air) { tr.push(NaN, NaN); last.air = true; } }
    else if (sim.state === 'ground' && (last.air || x - last.x > 7)) { tr.push(x, y); last.x = x; last.y = y; last.air = false; }
    while (tr.length > 400 || (tr.length && (Number.isNaN(tr[0]) || tr[0] < x - 1400))) tr.splice(0, 2);
    const g = this.trailG;
    g.clear();
    const col = mul(mix(this.biome.snow[1], 0x8fa8c4, 0.3), ratio(this.pal.shade, DAY.shade));
    g.lineStyle(2.2, col, 0.6);
    let open = false;
    g.beginPath();
    for (let i = 0; i < tr.length; i += 2) {
      if (Number.isNaN(tr[i])) { open = false; continue; }
      const surf = sim.world.surfaceAt(tr[i]);
      const yy = sim.world.ground(tr[i]) + (surf === 'roof' ? 2 : 4);
      if (!open) { g.moveTo(tr[i], yy); open = true; } else g.lineTo(tr[i], yy);
    }
    if (open && onSnow && sim.state === 'ground') g.lineTo(x, sim.world.ground(x) + 4);
    g.strokePath();
  }

  private drawChasers(sim: Sim) {
    const b = sim.bear;
    if (b && !b.done) {
      const key = b.frozen ? 'ob-urso-gelo' : `bear-${Math.floor(this.clock * 9) % 2}`;
      this.look(this.bear.setVisible(true), key, this.isFinal(key) ? 1 : b.frozen ? 1.1 : 1.15);
      this.bear.setPosition(b.x, b.y + 3).setRotation(sim.world.angle(b.x) * 0.8);
      if (!b.frozen && Math.random() < 0.5 * this.quality) { this.spray.setEmitterAngle({ min: 190, max: 250 }).setParticleTint(0xffffff); this.spray.emitParticleAt(b.x - 30, b.y, 1); }
    } else this.bear.setVisible(false);
    const av = sim.avalanche;
    if (av && !av.done) {
      const n = this.frames('avalanche');
      // The front of the finished wave (its right edge) is where the rules put the avalanche.
      if (n) this.look(this.avalanche, `avalanche-${Math.floor(this.clock * 7) % n}`).setOrigin(0.96, 0.94).setPosition(av.x + 40, av.y + 26);
      else this.look(this.avalanche, 'avalanche', 1.8).setPosition(av.x + 30, av.y + 60);
      this.avalanche.setVisible(true);
      this.avalanche.setRotation(sim.world.angle(av.x) * 0.5);
      if (Math.random() < 0.9 * this.quality) this.cloud.emitParticleAt(av.x + 40, av.y - 100 - Math.random() * 300, 2);
    } else this.avalanche.setVisible(false);
  }

  private drawFx(sim: Sim, x: number, y: number, rot: number, dt: number) {
    if (!dt) return;
    this.stepFx(dt);
    this.stepDebris(dt);
    const q = this.quality, deg = (rot * 180) / Math.PI;
    if (sim.state === 'ground') {
      const surf = sim.world.surfaceAt(x);
      const rate = clamp((sim.v - 160) / 700, 0, 1.4) * q;
      // A pixel spray from the tails when he carves fast.
      if (surf !== 'water' && sim.v > 560 && (this.sprayIn -= dt) <= 0) {
        this.sprayIn = 0.16 + Math.random() * 0.1;
        this.playFx('fx-spray', x - Math.cos(rot) * 20, y - Math.sin(rot) * 20 + 1, { rot, fps: 26, scale: clamp(sim.v / 900, 0.6, 1.1), depth: 44 });
      }
      if (Math.random() < rate) {
        this.spray.setEmitterAngle({ min: deg + 190, max: deg + 248 }).setParticleTint(surf === 'ice' ? 0xdff6ff : 0xffffff);
        this.spray.emitParticleAt(x - Math.cos(rot) * 22, y - Math.sin(rot) * 22 - 2, 1 + Math.floor(rate * 2));
      }
      if (surf === 'ice' && Math.random() < rate * 0.4) { this.sparks.setParticleTint(0xffffff); this.sparks.emitParticleAt(x - 20, y - 2, 1); }
    } else if (sim.state === 'rail') {
      const wood = sim.rail && (sim.rail.kind === 'tronco' || sim.rail.kind === 'varal');
      this.sparks.setEmitterAngle({ min: deg + 160, max: deg + 220 }).setParticleTint(sim.rail?.kind === 'gelo' ? 0xbfeeff : wood ? 0xf2c14e : 0xffe2a8);
      if (Math.random() < 0.8 * q) this.sparks.emitParticleAt(x - Math.cos(rot) * 18, y - 1, 1);
    }
    if (sim.aura > 0 && Math.random() < 0.9 * q) { this.glitter.setParticleTint(0x9fe4ff); this.glitter.emitParticleAt(x - 10 + Math.random() * 20, y - 20 - Math.random() * 40, 1); }
    if (sim.state === 'air' && sim.spin > 0.5 && Math.random() < 0.6 * q) { this.glitter.setParticleTint(0xffffff); this.glitter.emitParticleAt(this.gal.x, this.gal.y, 1); }
  }

  private drawPopups(dt: number) {
    // On a small screen the world is drawn small: points grow back to a readable size (about 15 CSS px).
    const css = (this.cam.zoom * this.baseZoom) / screenDpr();
    const boost = clamp(1.05 / css, 1, 2.2);
    for (const p of this.popups) {
      if (p.life <= 0) continue;
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { p.life = 0; p.text.setVisible(false); continue; }
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : 1.15 - Math.min(0.15, (k - 0.12) * 0.6);
      p.text.setPosition(this.galFeet.x + p.x + p.t * 20, this.galFeet.y + (p.y - p.t * 46) * boost).setScale(0.5 * pop * boost).setAlpha(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
    }
  }

  private drawForeground(sim: Sim, dt: number) {
    const g = this.fgG, W = this.W, H = this.H, dpr = H / 540;
    g.clear();
    const snowy = this.biome.id === 'cordilheira' ? 1.4 : this.biome.id === 'baia' ? 0.5 : 1;
    const count = Math.round(this.flakes.length * clamp(this.quality * snowy, 0.3, 1));
    const camV = this.cam.vx * this.cam.zoom * this.baseZoom / W;
    const wind = (sim.wind.left > 0 ? sim.wind.force : 0) / 900;
    const light = mix(0xffffff, hex(this.pal.snow), 0.4);
    for (let i = 0; i < count; i++) {
      const f = this.flakes[i];
      f.x += (-camV * f.z * 0.9 + (wind - 0.03) * f.z + Math.sin(this.clock * 1.3 + f.ph) * 0.01) * dt;
      f.y += (0.05 + f.z * 0.11) * dt;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      f.x = ((f.x % 1.05) + 1.05) % 1.05;
      const r = (0.8 + f.z * 2.2) * dpr;
      g.fillStyle(light, 0.35 + f.z * 0.5);
      if (f.z < 0.6) g.fillRect(f.x * W - 0.025 * W, f.y * H, r, r); else g.fillCircle(f.x * W - 0.025 * W, f.y * H, r * 0.7);
    }
    // Speed lines once Galdrim really flies down the hill.
    const fast = clamp((sim.speed - 720) / 400, 0, 1) * this.quality;
    if (fast > 0 && Math.random() < fast * 0.8) this.streaks.push({ x: W * (0.6 + Math.random() * 0.5), y: H * (0.1 + Math.random() * 0.8), len: (60 + Math.random() * 120) * dpr, life: 0.35 });
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.life -= dt; s.x -= 2400 * dpr * dt;
      if (s.life <= 0 || s.x + s.len < 0) { this.streaks.splice(i, 1); continue; }
      g.lineStyle(1.6 * dpr, 0xffffff, (s.life / 0.35) * 0.45).lineBetween(s.x, s.y, s.x + s.len, s.y);
    }
    const danger = sim.avalanche && !sim.avalanche.done ? clamp(1 - (sim.x - sim.avalanche.x) / 1200, 0, 1) : 0;
    this.vignette.setAlpha(0.42 + this.night * 0.2 + danger * 0.35).setTint(danger > 0.1 ? mix(0xffffff, 0xbfdcff, danger) : 0xffffff);
  }
}

export function startGame(parent: HTMLElement, hooks: SceneHooks): Phaser.Game {
  const DPR = screenDpr;
  const scene = new SlopeScene();
  scene.hooks = hooks;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: false,
    backgroundColor: '#0a111b',
    // Up to 8 textures per draw: fewer shader variants to build (see queueShaders) and a shorter lookup per pixel.
    render: { antialias: true, pixelArt: false, powerPreference: 'high-performance', maxTextures: 8 },
    scale: { mode: Phaser.Scale.NONE, width: parent.clientWidth * DPR(), height: parent.clientHeight * DPR(), zoom: 1 / DPR() },
    scene,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  });
  const fit = () => {
    const dpr = DPR();
    game.scale.setZoom(1 / dpr);
    game.scale.resize(Math.max(1, parent.clientWidth) * dpr, Math.max(1, parent.clientHeight) * dpr);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(parent);
  game.events.once(Phaser.Core.Events.DESTROY, () => observer.disconnect());
  return game;
}
