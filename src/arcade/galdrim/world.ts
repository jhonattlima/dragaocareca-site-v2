// The endless slope: a heightfield sampled every SEG units, with a surface per sample, and everything placed on it.
import { SEG, PX_PER_M, SURFACES, type Surface, clamp, lerp, smooth, TAU } from './config.ts';
import { regionAt, type Biome, type DecorKind, type ObstacleKind, type RailKind, type SectionKind } from './biomes.ts';
import { rng, type Rng } from './rng.ts';

export type ObstacleDef = { w: number; h: number; lift?: number; rail?: boolean; reason: string };
export const OBSTACLE: Record<ObstacleKind, ObstacleDef> = {
  'pedra-p': { w: 30, h: 20, reason: 'Galdrim deu de cara numa pedra.' },
  'pedra-g': { w: 44, h: 36, reason: 'Galdrim deu de cara numa pedrona.' },
  boneco: { w: 26, h: 46, reason: 'Galdrim atropelou o boneco de neve careca.' },
  espinhos: { w: 34, h: 26, reason: 'Galdrim descobriu que espinho de gelo espeta.' },
  treno: { w: 44, h: 20, reason: 'Galdrim e o trenó quebrado viraram um só.' },
  toco: { w: 26, h: 22, reason: 'Galdrim tropeçou num toco.' },
  tronco: { w: 104, h: 18, rail: true, reason: 'Galdrim tropeçou num tronco caído.' },
  galho: { w: 74, h: 16, lift: 64, reason: 'Galdrim levou uma galhada na testa.' },
  barril: { w: 26, h: 30, reason: 'Galdrim derrubou os barris de peixe.' },
  'placa-gelo': { w: 32, h: 30, reason: 'Galdrim bateu numa placa de gelo solta.' },
  coluna: { w: 28, h: 44, reason: 'Galdrim abraçou uma coluna antiga.' },
  muro: { w: 120, h: 26, rail: true, reason: 'Galdrim não pulou o muro das ruínas.' },
  carroca: { w: 58, h: 34, reason: 'Galdrim foi parar dentro da carroça.' },
  chamine: { w: 22, h: 34, reason: 'Galdrim entrou pela chaminé errada.' },
  urso: { w: 66, h: 34, reason: 'Galdrim acordou o urso do jeito errado.' },
  foca: { w: 40, h: 22, reason: 'Galdrim tropeçou numa foca. Ela passa bem.' },
  rocha: { w: 40, h: 40, reason: 'Galdrim achou a rocha mais dura da Cordilheira.' },
};

export type Rail = { id: number; kind: RailKind; xs: number[]; ys: number[]; obstacle?: Obstacle; life: number; age: number; growing: boolean };
export type Obstacle = { id: number; kind: ObstacleKind; x: number; base: number; angle: number; w: number; h: number; lift: number; broken: boolean; frozen: boolean; grazed: boolean; rail?: Rail };
export type Pickup = { id: number; kind: 'cristal' | 'raro' | 'runa'; x: number; y: number; got: boolean; ph: number };
export type Decor = { id: number; kind: DecorKind; x: number; base: number; scale: number; flip: boolean; far: boolean };
export type Portal = { id: number; x: number; base: number; biome: Biome; name: string; m: number };
export type Zone = { id: number; kind: 'bear' | 'avalanche'; x: number; fired: boolean };
export type House = { id: number; x0: number; x1: number; street: number; style: number };
export type Water = { id: number; x0: number; x1: number; level: number };

const TRACK_SCENERY = false;
const BACKDROP = new Set<DecorKind>(['casa-a', 'casa-b', 'casa-c', 'arco', 'cranio', 'caverna', 'escadaria', 'cabana']);
const SURF_ID: Record<Surface, number> = Object.fromEntries(SURFACES.map((s, i) => [s, i])) as Record<Surface, number>;
const NOMINAL_V = 600;

export class World {
  start = 0;
  ys: number[] = [];
  surf: number[] = [];
  obstacles: Obstacle[] = [];
  rails: Rail[] = [];
  pickups: Pickup[] = [];
  decor: Decor[] = [];
  portals: Portal[] = [];
  zones: Zone[] = [];
  houses: House[] = [];
  waters: Water[] = [];
  readonly seed: number;
  private r: Rng;
  private id = 1;
  private gi = 0;
  private gy = 0;
  private gslope = 0.26;
  private lastRegionFrom = -1;
  private lastSection: SectionKind | 'portal' | 'start' = 'start';
  private startX = 1800;

  constructor(seed: number) {
    this.seed = seed;
    this.r = rng(seed);
    this.push(0, 'snow');
    this.generate(2600);
    // The signpost a little way down the first slope (after the opening banner has gone), on its own level bench.
    const start = regionAt(0);
    this.portals.push({ id: this.id++, x: this.startX, base: this.ground(this.startX), biome: start.biome, name: start.name, m: 0 });
  }

  // ---------- Sampling ----------
  private Y(k: number) {
    const i = k - this.start, n = this.ys.length;
    return this.ys[i < 0 ? 0 : i >= n ? n - 1 : i];
  }
  ground(x: number) {
    const k = x / SEG, k0 = Math.floor(k), a = this.Y(k0);
    return a + (this.Y(k0 + 1) - a) * (k - k0);
  }
  /** Angle of the snow at x (positive = downhill to the right), smoothed over a ski's length. */
  angle(x: number, span = 14) { return Math.atan((this.ground(x + span) - this.ground(x - span)) / (2 * span)); }
  slopeAt(x: number) { const k0 = Math.floor(x / SEG); return (this.Y(k0 + 1) - this.Y(k0)) / SEG; }
  surfaceAt(x: number): Surface {
    const i = Math.floor(x / SEG) - this.start, n = this.surf.length;
    return SURFACES[this.surf[i < 0 ? 0 : i >= n ? n - 1 : i]];
  }
  sampleRange(x0: number, x1: number) { return { k0: Math.floor(x0 / SEG), k1: Math.ceil(x1 / SEG) }; }
  sample(k: number) { return this.Y(k); }
  surfaceSample(k: number): Surface { const i = k - this.start, n = this.surf.length; return SURFACES[this.surf[i < 0 ? 0 : i >= n ? n - 1 : i]]; }
  get genX() { return this.gi * SEG; }

  railY(rail: Rail, x: number) {
    const { xs, ys } = rail;
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) {
      if (x <= xs[i]) { const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + (ys[i] - ys[i - 1]) * t; }
    }
    return ys[ys.length - 1];
  }
  railAngle(rail: Rail, x: number) { return Math.atan((this.railY(rail, x + 6) - this.railY(rail, x - 6)) / 12); }

  addRail(kind: RailKind, xs: number[], ys: number[], life = -1, obstacle?: Obstacle): Rail {
    const rail: Rail = { id: this.id++, kind, xs, ys, obstacle, life, age: 0, growing: false };
    this.rails.push(rail);
    return rail;
  }

  // ---------- Generation ----------
  private push(y: number, s: Surface) { this.ys.push(y); this.surf.push(SURF_ID[s]); this.gy = y; this.gi++; }

  generate(toX: number) { while (this.genX < toX) this.nextSection(); }

  private difficulty(m: number) { const reg = regionAt(m); return clamp(m / 4500, 0, 1) + 0.15 * reg.lap; }

  private nextSection() {
    const x0 = this.genX, m = x0 / PX_PER_M, reg = regionAt(m), b = reg.biome, d = this.difficulty(m);
    if (x0 < 1400) {
      this.slope(1660 - x0, 0.26, 0.04, 'snow');
      this.startX = this.bench(260, 'snow');
      this.lastRegionFrom = 0;
      return;
    }
    if (reg.from !== this.lastRegionFrom) {
      this.lastRegionFrom = reg.from;
      this.portalSection(reg.biome, reg.name, reg.from);
      return;
    }
    let kind = this.r.weighted(b.sections);
    if (kind === this.lastSection && (kind === 'gap' || kind === 'cliff' || kind === 'roofs' || kind === 'floes')) kind = 'slope';
    this.lastSection = kind;
    const s = b.surface;
    switch (kind) {
      case 'slope': {
        const sx = this.genX;
        this.slope(700 + this.r() * 700, 0.22 + this.r() * 0.16 + d * 0.1, 0.02 + this.r() * 0.03, s);
        this.dress(b, sx, this.genX, d, true);
        break;
      }
      case 'rolls': {
        const sx = this.genX;
        this.slope(800 + this.r() * 600, 0.26 + this.r() * 0.12 + d * 0.08, 0.09 + this.r() * 0.08, s);
        this.dress(b, sx, this.genX, d, false);
        break;
      }
      case 'iceRun': {
        const sx = this.genX;
        this.slope(900 + this.r() * 600, 0.12 + this.r() * 0.08 + d * 0.06, 0.015, 'ice');
        this.dress(b, sx, this.genX, d, true);
        if (this.r.chance(0.7)) this.crystalRow(sx, this.genX, false);
        break;
      }
      case 'steep': {
        const sx = this.genX;
        this.slope(700 + this.r() * 500, 0.46 + this.r() * 0.14, 0.04, s);
        this.dress(b, sx, this.genX, d * 0.6, true);
        break;
      }
      case 'kicker': this.kicker(36 + this.r() * 30, 80 + this.r() * 140 + d * 90, s); break;
      case 'cliff': this.cliff(110 + this.r() * 120 + d * 90, s); break;
      case 'bump': this.bump(34 + this.r() * 26, 260 + this.r() * 120, s); this.slope(300, 0.28, 0.06, s); break;
      case 'gap': this.gap(130 + this.r() * 90 + d * 70, s === 'ice' ? 'ice' : 'snow'); break;
      case 'floes': this.floes(d); break;
      case 'stairs': this.stairs(3 + this.r.int(0, 3), b, d); break;
      case 'roofs': this.roofs(3 + this.r.int(0, 2), b, d); break;
    }
    this.decorate(b, x0, this.genX);
  }

  /** A run of slope easing toward `target`, with rolling waves that fade in and out; `roll` is the most a wave tilts it. */
  private slope(len: number, target: number, roll: number, s: Surface) {
    const n = Math.max(4, Math.round(len / SEG)), s0 = this.gslope;
    const ph = this.r() * TAU, wl = 320 + this.r() * 320, amp = (roll * wl) / TAU;
    let prev = 0;
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const sl = lerp(s0, target, smooth(Math.min(1, t * 2.5)));
      const wave = amp * Math.sin(ph + (j * SEG * TAU) / wl) * Math.min(1, t * 4, (1 - t) * 4);
      this.push(this.gy + sl * SEG + wave - prev, s);
      prev = wave;
    }
    this.gslope = target;
  }

  /** A short, almost level bench where a gateway stands with both posts on the snow. Returns its middle. */
  private bench(len: number, s: Surface) {
    const n = Math.round(len / SEG), s0 = this.gslope;
    for (let j = 1; j <= n; j++) this.push(this.gy + lerp(s0, 0.03, smooth(Math.min(1, j / 5))) * SEG, s);
    this.gslope = 0.03;
    return this.genX - SEG * (n + 1) / 2;
  }

  /**
   * The spot nearest x (within reach) where a post or a hovering rune reads as standing on the slope: plain snow
   * going downhill, no water, no drop or ramp lip under it, and clear of obstacles by `clear`. Null when there is none.
   */
  firmSpot(x: number, reach: number, clear = 0): number | null {
    for (let d = 0; d <= reach; d += SEG) {
      for (const c of d ? [x + d, x - d] : [x]) {
        if (this.waters.some(w => c > w.x0 - 40 && c < w.x1 + 40)) continue;
        if (clear && this.obstacles.some(o => Math.abs(o.x - c) < clear)) continue;
        let ok = true;
        for (let dx = -32; dx < 32 && ok; dx += 8) {
          const sl = (this.ground(c + dx + 8) - this.ground(c + dx)) / 8;
          if (sl < -0.02 || sl > 0.8) ok = false;
        }
        if (ok) return c;
      }
    }
    return null;
  }

  private bump(h: number, len: number, s: Surface) {
    const n = Math.round(len / SEG);
    let prev = 0;
    for (let j = 1; j <= n; j++) {
      const b = -h * Math.sin((Math.PI * j) / n);
      this.push(this.gy + this.gslope * SEG + b - prev, s);
      prev = b;
    }
  }

  /** Approach, a curved lip, then a long steep landing. Returns the lip. */
  private kicker(rise: number, drop: number, s: Surface) {
    this.slope(240, 0.08, 0, s);
    const n = 8, y0 = this.gy;
    for (let j = 1; j <= n; j++) { const t = j / n; this.push(y0 - rise * t * t, s); }
    const lip = { x: this.genX - SEG, y: this.gy, slope: (-2 * rise) / (n * SEG) };
    this.push(lip.y + drop * 0.55, s);
    this.push(lip.y + drop, s);
    this.gslope = 0.6;
    this.slope(560, 0.58, 0, s);
    this.slope(320, 0.3, 0.06, s);
    this.crystalArc(lip, this.r.chance(0.12));
    return lip;
  }

  private cliff(drop: number, s: Surface) {
    this.slope(200, 0.16, 0, s);
    const x = this.genX;
    this.push(this.gy + drop * 0.5, 'rock');
    this.push(this.gy + drop * 0.5, 'rock');
    this.gslope = 0.62;
    this.slope(500, 0.58, 0, s);
    this.slope(300, 0.3, 0.06, s);
    if (this.r.chance(0.5)) this.crystalArc({ x, y: this.ground(x), slope: 0.1 }, false);
  }

  /** Water between two banks: jump at the little lip, or draw an ice bridge. */
  private gap(width: number, bank: Surface) {
    this.slope(220, 0.1, 0, bank);
    const n = 6, y0 = this.gy, rise = 22;
    for (let j = 1; j <= n; j++) { const t = j / n; this.push(y0 - rise * t * t, bank); }
    const lip = { x: this.genX - SEG, y: this.gy, slope: (-2 * rise) / (n * SEG) };
    const level = lip.y + 64;
    const w0 = this.genX;
    const cols = Math.max(4, Math.round(width / SEG));
    this.push(level, 'water');
    for (let j = 1; j < cols; j++) this.push(level, 'water');
    this.waters.push({ id: this.id++, x0: w0 - SEG, x1: this.genX, level });
    const far = lip.y + 34;
    this.push(far, 'rock');
    this.push(far, bank);
    this.gslope = 0.3;
    this.slope(420, 0.42, 0, bank);
    this.slope(260, 0.26, 0.04, bank);
    this.crystalArc(lip, this.r.chance(0.2));
  }

  /** Turquoise water with floating floes: hop from floe to floe, or bridge it. */
  private floes(d: number) {
    this.slope(260, 0.2, 0, 'snow');
    const bankY = this.gy;
    const level = bankY + 46;
    const x0 = this.genX;
    this.push(level, 'water');
    const count = 2 + this.r.int(0, 2);
    for (let i = 0; i <= count; i++) {
      const water = Math.round((110 + this.r() * 80 + d * 50) / SEG);
      for (let j = 0; j < water; j++) this.push(level, 'water');
      if (i === count) break;
      const top = level - 12 - this.r() * 6;
      const fx = this.genX;
      const len = Math.round((200 + this.r() * 160) / SEG);
      for (let j = 0; j < len; j++) this.push(top, 'ice');
      if (this.r.chance(0.35 + d * 0.3)) this.place('foca', fx + len * SEG * (0.45 + this.r() * 0.2));
      else if (this.r.chance(0.5)) this.crystalRowAt(fx + 40, top - 40, Math.min(4, len - 2));
    }
    this.waters.push({ id: this.id++, x0, x1: this.genX, level });
    const far = level - 18;
    this.push(far, 'rock');
    this.push(far, 'snow');
    this.gslope = 0.32;
    this.slope(420, 0.4, 0, 'snow');
    this.slope(240, 0.26, 0.04, 'snow');
  }

  private stairs(steps: number, b: Biome, d: number) {
    this.slope(200, 0.12, 0, 'snow');
    for (let i = 0; i < steps; i++) {
      const run = Math.round((80 + this.r() * 70) / SEG), drop = 26 + this.r() * 22;
      const sx = this.genX;
      for (let j = 0; j < run; j++) this.push(this.gy + 0.05 * SEG, 'rock');
      this.push(this.gy + drop, 'rock');
      if (i > 0 && this.r.chance(0.35 + d * 0.2)) this.place(this.r.chance(0.6) ? 'coluna' : 'pedra-p', sx + run * SEG * 0.55);
    }
    this.gslope = 0.4;
    this.slope(360, 0.36, 0, 'snow');
    const sx = this.genX;
    this.slope(500, 0.24, 0.02, 'snow');
    if (this.r.chance(b.railRate)) this.railOnGround('muro', sx + 120);
  }

  /** Rooftops of the Tundra village: a ramp onto the first roof, then roof to roof over the streets. */
  private roofs(count: number, b: Biome, d: number) {
    this.slope(260, 0.08, 0, 'snow');
    const rise = 66, n = 8, y0 = this.gy;
    for (let j = 1; j <= n; j++) { const t = j / n; this.push(y0 - rise * t * t, 'snow'); }
    const lip = { x: this.genX - SEG, y: this.gy, slope: (-2 * rise) / (n * SEG) };
    let street = y0 + 6;
    const gapCols = 4;
    for (let j = 0; j < gapCols; j++) this.push(street, 'snow');
    let roof = lip.y + 14;
    for (let h = 0; h < count; h++) {
      const x0 = this.genX;
      const cols = Math.round((200 + this.r() * 140) / SEG);
      const gable = this.r.chance(0.55);
      for (let j = 0; j < cols; j++) {
        const t = j / (cols - 1);
        const y = gable ? roof - 26 * Math.sin(Math.PI * t) : roof + 4 * t;
        this.push(y, 'roof');
      }
      const x1 = this.genX;
      this.houses.push({ id: this.id++, x0: x0 - SEG / 2, x1, street, style: this.r.int(0, 2) });
      if (!gable && this.r.chance(0.4 + d * 0.3)) this.place('chamine', x0 + (x1 - x0) * (0.4 + this.r() * 0.2));
      else if (this.r.chance(0.5)) this.crystalRowAt(x0 + 30, roof - 40 - (gable ? 26 : 0), 3);
      if (h === count - 1) break;
      const nextRoof = roof + 10 + this.r() * 22;
      const streetNext = nextRoof + 120 + this.r() * 40;
      const cross = Math.round((96 + this.r() * 70 + d * 40) / SEG);
      const sx = this.genX;
      for (let j = 0; j < cross; j++) this.push(streetNext, 'snow');
      if (this.r.chance(b.railRate + 0.2)) {
        const rx0 = sx - 70, rx1 = this.genX + 70;
        this.addRail('varal', [rx0, rx1], [roof - 46, nextRoof - 46]);
      }
      street = streetNext;
      roof = nextRoof;
    }
    this.push(roof + 120, 'snow');
    this.gslope = 0.5;
    this.slope(420, 0.42, 0, 'snow');
    this.slope(300, 0.26, 0.04, 'snow');
    this.crystalArc(lip, false);
  }

  private portalSection(b: Biome, name: string, m: number) {
    const sx = this.genX, s = b.surface === 'ice' ? 'ice' : 'snow';
    this.slope(300, 0.16, 0.02, s);
    const x = this.bench(260, s);
    this.portals.push({ id: this.id++, x, base: this.ground(x), biome: b, name, m });
    if (b.event) this.zones.push({ id: this.id++, kind: b.event, x: sx + (b.event === 'bear' ? 2600 : 3200), fired: false });
    this.lastSection = 'portal';
  }

  // ---------- Placing things ----------
  private place(kind: ObstacleKind, x: number): Obstacle {
    const def = OBSTACLE[kind];
    const o: Obstacle = { id: this.id++, kind, x, base: this.ground(x), angle: this.angle(x, 20), w: def.w, h: def.h, lift: def.lift ?? 0, broken: false, frozen: false, grazed: false };
    if (def.rail) {
      const x0 = x - def.w / 2, x1 = x + def.w / 2;
      o.rail = this.addRail(kind === 'muro' ? 'muro' : 'tronco', [x0, x1], [this.ground(x0) - def.h + 2, this.ground(x1) - def.h + 2], -1, o);
    }
    this.obstacles.push(o);
    return o;
  }

  private railOnGround(kind: RailKind, x: number) {
    if (kind === 'tronco' || kind === 'muro') return this.place(kind, x);
    const x0 = x, x1 = x + 240 + this.r() * 160;
    this.addRail(kind, [x0, x1], [this.ground(x0) - 92, this.ground(x1) - 92]);
    if (this.r.chance(0.6)) this.crystalRowAt(x0 + 40, Math.min(this.ground(x0), this.ground(x1)) - 130, 4);
    return null;
  }

  /** Obstacles, a rail and crystals on a gentle stretch, spaced so a jump always fits between them. */
  private dress(b: Biome, x0: number, x1: number, d: number, gentle: boolean) {
    if (gentle && b.rails.length && b.railRate > 0 && this.r.chance(b.railRate)) this.railOnGround(this.r.pick(b.rails), x0 + 260 + this.r() * 200);
    if (gentle) {
      const count = Math.floor(this.r() * (b.obstacleRate + d * 2.2));
      let x = x0 + 420 + this.r() * 200;
      for (let i = 0; i < count && x < x1 - 220; i++) {
        if (!this.obstacles.some(o => Math.abs(o.x - x) < 360)) this.place(this.r.weighted(b.obstacles), x);
        x += 640 + this.r() * 380;
      }
    }
    if (this.r.chance(0.55)) this.crystalRow(x0, x1, true);
  }

  private crystalRow(x0: number, x1: number, avoid: boolean) {
    const span = 44 * 4;
    const start = x0 + 200 + this.r() * Math.max(0, x1 - x0 - 400 - span);
    const blocked = avoid && this.obstacles.some(o => o.x > start - 60 && o.x < start + span + 60);
    const lift = blocked || this.r.chance(0.45) ? 96 : 30;
    for (let j = 0; j < 5; j++) {
      const cx = start + j * 44;
      this.pickups.push({ id: this.id++, kind: 'cristal', x: cx, y: this.ground(cx) - lift, got: false, ph: this.r() * TAU });
    }
  }
  private crystalRowAt(x: number, y: number, n: number) {
    for (let j = 0; j < n; j++) this.pickups.push({ id: this.id++, kind: 'cristal', x: x + j * 44, y, got: false, ph: this.r() * TAU });
  }

  /** Crystals along the flight path off a lip at the usual speed; a rare one at the top of a real jump. */
  private crystalArc(lip: { x: number; y: number; slope: number }, rare: boolean) {
    const a = Math.atan(lip.slope), vx = NOMINAL_V * Math.cos(a), vy = NOMINAL_V * Math.sin(a) - 120;
    for (let i = 0; i < 6; i++) {
      const t = 0.08 + i * 0.075, dx = vx * t, cy = lip.y + vy * t + 750 * t * t - 34;
      if (cy < this.ground(lip.x + dx) - 34) this.pickups.push({ id: this.id++, kind: 'cristal', x: lip.x + dx, y: cy, got: false, ph: this.r() * TAU });
    }
    if (rare) {
      const vy2 = vy - 420, t = -vy2 / 1500;
      this.pickups.push({ id: this.id++, kind: 'raro', x: lip.x + vx * t, y: lip.y + vy2 * t + 750 * t * t - 40, got: false, ph: 0 });
    }
  }

  private decorate(b: Biome, x0: number, x1: number) {
    const n = Math.round(((x1 - x0) / 1000) * b.decorRate * (0.6 + this.r() * 0.8));
    for (let i = 0; i < n; i++) {
      const x = x0 + this.r() * (x1 - x0);
      const s = this.surfaceAt(x);
      if (s === 'water' || s === 'roof') continue;
      const kind = this.r.weighted(b.decor);
      const scale = 0.8 + this.r() * 0.45, flip = this.r.chance(0.5), far = this.r.chance(0.45);
      // Props on the slope's line read like obstacles at speed (2026-11-12 playtest), so for now the painted backgrounds
      // carry each region alone. The dice are still rolled so every seed keeps the same slope, obstacles and crystals.
      if (TRACK_SCENERY) this.decor.push({ id: this.id++, kind, x, base: this.ground(x), scale, flip, far: far || BACKDROP.has(kind) });
    }
    if (b.id === 'ruinas' && this.r.chance(0.5)) {
      // A rune is a carved stone: it hovers just over plain snow, never over water, a drop or a rock.
      const at = this.firmSpot(x0 + this.r() * (x1 - x0), 320, 160);
      if (at !== null && at > x0 && at < x1 - 40) this.pickups.push({ id: this.id++, kind: 'runa', x: at, y: this.ground(at) - 64, got: false, ph: 0 });
    }
  }

  // ---------- Housekeeping ----------
  cull(behind: number) {
    const k = Math.floor(behind / SEG) - this.start;
    if (k > 256) { this.ys.splice(0, k); this.surf.splice(0, k); this.start += k; }
    const keep = <T extends { x: number }>(arr: T[], minX: number) => { let w = 0; for (const e of arr) if (e.x >= minX) arr[w++] = e; arr.length = w; };
    keep(this.obstacles, behind - 100);
    keep(this.pickups, behind);
    keep(this.decor, behind - 300);
    keep(this.portals, behind - 400);
    let w = 0;
    for (const r of this.rails) if (r.xs[r.xs.length - 1] >= behind - 200 && (r.life < 0 || r.age < r.life + 1)) this.rails[w++] = r;
    this.rails.length = w;
    w = 0; for (const h of this.houses) if (h.x1 >= behind - 200) this.houses[w++] = h; this.houses.length = w;
    w = 0; for (const h of this.waters) if (h.x1 >= behind - 200) this.waters[w++] = h; this.waters.length = w;
  }
}
