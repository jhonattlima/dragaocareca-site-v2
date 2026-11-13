// The rules of the descent, with no drawing: Galdrim's physics, magic, combos, events and score.
import { PHYS, MAGIC, SCORE, SURFACE, PX_PER_M, TAU, clamp, angleDiff, flipName, flipPoints } from './config.ts';
import { regionAt, type Region } from './biomes.ts';
import { World, OBSTACLE, type Obstacle, type Rail } from './world.ts';
import { rng, type Rng } from './rng.ts';

export type Input = { jump: boolean; jumpPressed: boolean; magic: boolean; magicPressed: boolean; magicReleased: boolean };
export const idleInput = (): Input => ({ jump: false, jumpPressed: false, magic: false, magicPressed: false, magicReleased: false });

export type SimEvent =
  | { t: 'jump'; x: number; y: number }
  | { t: 'land'; x: number; y: number; impact: number; perfect: boolean; heavy: boolean; surface: string; airT: number }
  | { t: 'stumble'; x: number; y: number }
  | { t: 'crash'; x: number; y: number; reason: string }
  | { t: 'pickup'; kind: 'cristal' | 'raro' | 'runa'; x: number; y: number }
  | { t: 'trick'; name: string; pts: number }
  | { t: 'combo'; total: number; mult: number; names: string[] }
  | { t: 'comboLost' }
  | { t: 'cast'; x: number; y: number }
  | { t: 'shatter'; x: number; y: number; kind: string }
  | { t: 'fizzle' }
  | { t: 'railStart'; kind: string }
  | { t: 'railEnd'; kind: string }
  | { t: 'bridge'; on: boolean }
  | { t: 'aura'; on: boolean }
  | { t: 'region'; name: string; m: number; biome: string; lap: number }
  | { t: 'bear'; phase: 'start' | 'end' | 'frozen' }
  | { t: 'avalanche'; phase: 'start' | 'end' }
  | { t: 'gust'; dir: number }
  | { t: 'nearMiss'; x: number; y: number }
  | { t: 'over' };

export type Pose = 'glide' | 'tuck' | 'push' | 'takeoff' | 'air' | 'flip' | 'land' | 'grind' | 'cast' | 'wobble' | 'celebrate' | 'lookback' | 'crash';
type State = 'ground' | 'air' | 'rail' | 'crash';
export type Phase = 'demo' | 'run' | 'crash' | 'over';

export type Shot = { x: number; y: number; vx: number; vy: number; life: number; target: Obstacle | 'bear' | null };
export type Chaser = { x: number; y: number; v: number; t: number; frozen: boolean; done: boolean };

export type Stats = {
  maxFlips: number; flips: number; perfects: number; grindTime: number; bridges: number; bridgeOverWater: number;
  shatters: number; shattered: Record<string, number>; nearMisses: number; bestCombo: number; bestChain: number;
  crystals: number; rares: number; runes: number; regions: string[]; bearEscaped: boolean; bearFrozen: boolean;
  avalancheEscaped: boolean; longAirs: number; stumbles: number; maxSpeed: number; auras: number;
};

const freshStats = (): Stats => ({
  maxFlips: 0, flips: 0, perfects: 0, grindTime: 0, bridges: 0, bridgeOverWater: 0, shatters: 0, shattered: {}, nearMisses: 0,
  bestCombo: 0, bestChain: 0, crystals: 0, rares: 0, runes: 0, regions: [], bearEscaped: false, bearFrozen: false,
  avalancheEscaped: false, longAirs: 0, stumbles: 0, maxSpeed: 0, auras: 0,
});

export class Sim {
  readonly world: World;
  phase: Phase;
  events: SimEvent[] = [];
  time = 0;

  // Galdrim
  x = 0; y = 0; vx = 0; vy = 0; v = 340; rot = 0; angVel = 0; spin = 0;
  state: State = 'ground';
  airT = 0; coyote = 0; jumped = false; groundT = 0;
  rail: Rail | null = null; railT = 0; railOverWater = false;
  landT = 0; stumbleT = 0; castT = 0; celebrateT = 0; crashT = 0; jumpT = 0; pushing = false;
  prevX = 0; prevY = 0; prevRot = 0;

  // Score and magic
  dist = 0; crystals = 0; rares = 0; runes = 0; banked = 0;
  mana = 30; aura = 0;
  combo = { count: 0, base: 0, names: [] as string[], idle: 0 };
  region: Region;
  reason = '';
  stats: Stats = freshStats();

  // Magic in flight and the things chasing him
  shots: Shot[] = [];
  bridge: Rail | null = null;
  private magicHeld = 0;
  private magicUsed = false;
  private bridgeArmed = false;
  bear: Chaser | null = null;
  avalanche: Chaser | null = null;
  wind = { force: 0, left: 0, next: 4 };
  private rand: Rng;

  constructor(seed: number, phase: Phase = 'run') {
    this.world = new World(seed);
    this.rand = rng(seed ^ 0x5bd1e995);
    this.phase = phase;
    this.y = this.world.ground(0);
    this.rot = this.world.angle(0);
    this.vx = this.v;
    this.region = regionAt(0);
    this.stats.regions.push(this.region.name);
    this.prevX = this.x; this.prevY = this.y; this.prevRot = this.rot;
  }

  get points() { return Math.floor(this.dist) + this.crystals * SCORE.crystal + this.rares * SCORE.rareCrystal + this.runes * SCORE.rune + this.banked; }
  get comboMult() { return Math.min(SCORE.comboMax, this.combo.count); }
  get comboValue() { return this.combo.base * this.comboMult; }
  get speed() { return this.state === 'air' || this.state === 'crash' ? Math.hypot(this.vx, this.vy) : this.v; }

  get pose(): Pose {
    if (this.state === 'crash') return 'crash';
    if (this.stumbleT > 0) return 'wobble';
    if (this.castT > 0) return 'cast';
    if (this.state === 'rail') return 'grind';
    if (this.state === 'air') {
      if (this.angVel < -2.5) return 'flip';
      return this.airT < 0.16 && this.jumped ? 'takeoff' : 'air';
    }
    if (this.landT > 0) return 'land';
    if (this.celebrateT > 0) return 'celebrate';
    if ((this.bear && !this.bear.done && !this.bear.frozen) || (this.avalanche && !this.avalanche.done)) return 'lookback';
    if (this.pushing) return 'push';
    return this.v > 640 || (this.world.angle(this.x) > 0.42 && this.v > 420) ? 'tuck' : 'glide';
  }

  step(dt: number, input: Input) {
    this.events.length = 0;
    this.time += dt;
    this.prevX = this.x; this.prevY = this.y; this.prevRot = this.rot;
    if (this.phase === 'over') return;
    const demo = this.phase === 'demo';
    if (demo) input = this.autopilot();

    this.landT = Math.max(0, this.landT - dt);
    this.stumbleT = Math.max(0, this.stumbleT - dt);
    this.castT = Math.max(0, this.castT - dt);
    this.celebrateT = Math.max(0, this.celebrateT - dt);
    this.jumpT += dt;

    if (this.state === 'crash') this.updateCrash(dt);
    else {
      this.handleMagic(dt, input, demo);
      if (input.jumpPressed && (this.state === 'ground' || this.state === 'rail' || (this.coyote > 0 && !this.jumped))) this.jump();
      else if (this.state === 'ground') this.updateGround(dt);
      else if (this.state === 'rail') this.updateRail(dt);
      else this.updateAir(dt, input.jump && !demo);
      // A jump or a step on the snow may have ended in a crash just now.
      if ((this.state as State) !== 'crash' && !demo) this.interact(dt);
    }
    this.updateShots(dt);
    this.updateRails(dt);
    if (!demo) this.updateChasers(dt);
    this.updateCombo(dt);
    if (this.aura > 0) { this.aura -= dt; if (this.aura <= 0) { this.aura = 0; this.events.push({ t: 'aura', on: false }); } }

    if (!demo && this.phase === 'run') {
      this.dist = Math.max(this.dist, this.x / PX_PER_M);
      this.stats.maxSpeed = Math.max(this.stats.maxSpeed, this.speed);
      const reg = regionAt(this.dist);
      if (reg.from !== this.region.from) {
        this.region = reg;
        if (!this.stats.regions.includes(reg.name)) this.stats.regions.push(reg.name);
        this.events.push({ t: 'region', name: reg.biome.name, m: reg.from, biome: reg.biome.id, lap: reg.lap });
      }
    } else if (demo) {
      this.region = regionAt(this.x / PX_PER_M);
    }
    this.world.generate(this.x + 3200);
    this.world.cull(this.x - 900);
  }

  // ---------- Movement ----------
  private jump() {
    const a = this.state === 'rail' && this.rail ? this.world.railAngle(this.rail, this.x) : this.world.angle(this.x);
    const along = this.state === 'air' ? this.vx * Math.cos(a) + this.vy * Math.sin(a) : this.v;
    if (this.state === 'rail') this.leaveRail();
    this.vx = along * Math.cos(a) + PHYS.jump * Math.sin(a) * 0.5;
    this.vy = along * Math.sin(a) - PHYS.jump * Math.cos(a);
    this.state = 'air';
    this.airT = 0;
    this.jumped = true;
    this.coyote = 0;
    this.spin = 0;
    this.jumpT = 0;
    this.y -= 1;
    this.events.push({ t: 'jump', x: this.x, y: this.y });
  }

  private updateGround(dt: number) {
    const w = this.world, a = w.angle(this.x), surf = w.surfaceAt(this.x);
    if (surf === 'water') { this.crash('Galdrim foi nadar com as focas.'); return; }
    const mu = SURFACE[surf].mu;
    let acc = PHYS.gravity * Math.sin(a) * PHYS.slopeGain - mu * PHYS.gravity * Math.cos(a) - PHYS.drag * this.v * this.v * (this.aura > 0 ? 0.6 : 1);
    if (this.aura > 0) acc += 140;
    this.pushing = this.v < PHYS.pushBelow;
    if (this.pushing) acc += PHYS.pushAcc * (1 - this.v / PHYS.pushBelow) + 60;
    this.v = Math.max(PHYS.minSpeed, this.v + acc * dt);
    // A face of snow, stone or wood rising almost straight up ahead is a wall.
    if (w.ground(this.x + 20) - w.ground(this.x + 4) < -28) { this.crash(this.wallReason()); return; }
    const nx = this.x + this.v * Math.cos(a) * dt, gy = w.ground(nx);
    const by = this.y + this.v * Math.sin(a) * dt + 0.5 * PHYS.gravity * dt * dt;
    this.x = nx;
    if (by < gy - 2.5) {
      // The snow drops away faster than gravity: airborne without jumping.
      this.state = 'air';
      this.vx = this.v * Math.cos(a);
      this.vy = this.v * Math.sin(a) + PHYS.gravity * dt;
      this.y = by;
      this.airT = 0; this.coyote = PHYS.coyote; this.jumped = false; this.spin = 0;
      return;
    }
    this.y = gy;
    this.vx = this.v * Math.cos(a);
    this.vy = this.v * Math.sin(a);
    this.rot += angleDiff(w.angle(this.x), this.rot) * Math.min(1, 16 * dt);
    this.groundT += dt;
  }

  private wallReason() {
    const s = this.world.surfaceAt(this.x + 24);
    if (s === 'roof') return 'Galdrim deu de cara com a parede de uma casa.';
    if (s === 'rock' || this.region.biome.id === 'ruinas') return 'Galdrim deu de cara num paredão de pedra.';
    return 'Galdrim deu de cara num paredão de neve.';
  }

  private updateRail(dt: number) {
    const rail = this.rail!;
    const w = this.world, a = w.railAngle(rail, this.x);
    const acc = PHYS.gravity * Math.sin(a) * 0.75 - PHYS.railFriction * PHYS.gravity - PHYS.drag * this.v * this.v;
    this.v = Math.max(PHYS.minSpeed + 80, this.v + acc * dt);
    const nx = this.x + this.v * Math.cos(a) * dt;
    const end = rail.xs[rail.xs.length - 1];
    this.railT += dt;
    this.stats.grindTime += dt;
    this.mana = Math.min(MAGIC.max, this.mana + MAGIC.railPerSecond * dt);
    if (w.surfaceAt(this.x) === 'water') this.railOverWater = true;
    if (nx >= end && !(rail === this.bridge && rail.growing)) {
      this.x = nx;
      this.leaveRail();
      this.state = 'air';
      this.vx = this.v * Math.cos(a);
      this.vy = this.v * Math.sin(a);
      this.airT = 0; this.coyote = PHYS.coyote; this.jumped = false; this.spin = 0;
      return;
    }
    this.x = Math.min(nx, end);
    const ry = w.railY(rail, this.x), gy = w.ground(this.x);
    if (gy < ry - 2 && w.surfaceAt(this.x) !== 'water') {
      // The rail sank into the snow: ski on.
      this.leaveRail();
      this.state = 'ground';
      this.y = gy;
      return;
    }
    this.y = ry;
    this.rot += angleDiff(a, this.rot) * Math.min(1, 18 * dt);
  }

  private leaveRail() {
    const rail = this.rail;
    if (!rail) return;
    const kind = rail.kind, t = this.railT;
    this.rail = null;
    this.state = 'air';
    if (rail === this.bridge) this.stopBridge();
    this.events.push({ t: 'railEnd', kind });
    if (this.phase !== 'run') return;
    if (kind === 'gelo') {
      const water = this.railOverWater;
      this.addTrick(water ? (this.region.biome.id === 'baia' ? 'Ponte sobre a Baía' : 'Ponte sobre o Lago') : 'Ponte de Gelo', SCORE.bridge + Math.round(t * SCORE.railPerSecond) + (water ? 150 : 0));
      if (water) this.stats.bridgeOverWater++;
    } else if (t > 0.12) {
      this.addTrick(t > 2.4 ? 'Grind lendário' : t > 1.2 ? 'Grind longo' : 'Grind', Math.round(40 + t * SCORE.railPerSecond));
    }
    this.railT = 0;
    this.railOverWater = false;
  }

  private updateAir(dt: number, holding: boolean) {
    const w = this.world;
    this.airT += dt;
    this.coyote -= dt;
    if (this.wind.left > 0) this.vx += this.wind.force * dt;
    this.vy += PHYS.gravity * dt;
    this.vx *= 1 - PHYS.airDrag * dt;
    this.vx = Math.max(this.vx, 60);
    const spinning = holding && this.airT > 0.07;
    if (spinning) this.angVel = Math.max(-PHYS.rotMax, this.angVel - PHYS.rotAcc * dt);
    else this.angVel *= Math.exp(-PHYS.rotDamp * dt);
    this.rot += this.angVel * dt;
    if (this.angVel < 0) this.spin -= this.angVel * dt;
    if (!spinning && Math.abs(this.angVel) < 1.6) {
      const target = w.angle(this.x + this.vx * 0.12), d = angleDiff(target, this.rot);
      const assist = this.timeToGround(PHYS.assistWindow) && Math.abs(d) < PHYS.assistAngle;
      const rate = assist ? PHYS.alignAssist : PHYS.alignAir;
      this.rot += clamp(d, -rate * dt, rate * dt);
    }
    const oy = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.vy >= 0) {
      for (const rail of w.rails) {
        const x0 = rail.xs[0], x1 = rail.xs[rail.xs.length - 1];
        if (this.x < x0 + 2 || this.x > x1 - 6) continue;
        const ry = w.railY(rail, this.x);
        if (oy <= ry + 3 && this.y >= ry) {
          if (Math.abs(angleDiff(this.rot, w.railAngle(rail, this.x))) < PHYS.railSnap) { this.landOnRail(rail, ry); return; }
        }
      }
    }
    const gy = w.ground(this.x);
    if (this.y >= gy) this.land(gy);
  }

  /** True when the ballistic path reaches the snow within `window` seconds. */
  private timeToGround(window: number) {
    let x = this.x, y = this.y, vy = this.vy;
    const h = window / 4;
    for (let i = 0; i < 4; i++) { vy += PHYS.gravity * h; x += this.vx * h; y += vy * h; if (y >= this.world.ground(x)) return true; }
    return false;
  }

  /** Where the current flight meets the snow (for the camera). */
  predictLanding() {
    let x = this.x, y = this.y, vx = this.vx, vy = this.vy;
    for (let i = 0; i < 60; i++) { vy += PHYS.gravity * 0.03; x += vx * 0.03; y += vy * 0.03; if (y >= this.world.ground(x)) break; }
    return { x, y };
  }

  private landingScore(flips: number, perfect: boolean) {
    if (this.phase !== 'run') return;
    if (flips > 0) {
      this.addTrick(flipName(flips), flipPoints(flips));
      this.mana = Math.min(MAGIC.max, this.mana + MAGIC.perFlip * flips);
      this.stats.flips += flips;
      this.stats.maxFlips = Math.max(this.stats.maxFlips, flips);
      if (flips >= 3) this.celebrateT = 0.6;
    }
    if (perfect) { this.addTrick('Pouso perfeito', SCORE.perfect); this.mana = Math.min(MAGIC.max, this.mana + MAGIC.perfect); this.stats.perfects++; }
    if (this.airT > SCORE.longAirTime) { this.addTrick('Salto longo', SCORE.longAir); this.stats.longAirs++; }
  }

  private land(gy: number) {
    const w = this.world, s = w.angle(this.x), surf = w.surfaceAt(this.x);
    const off = Math.abs(angleDiff(this.rot, s));
    if (this.phase === 'demo') { this.y = gy; this.rot = s; this.toGround(Math.max(300, this.vx * Math.cos(s) + this.vy * Math.sin(s))); return; }
    this.y = gy;
    if (surf === 'water') { this.crash(this.region.biome.id === 'lago' ? 'Galdrim caiu num buraco de pesca.' : 'Galdrim foi nadar com as focas.'); return; }
    // A little hop over a crest is absorbed by the knees: only a real flight can go wrong.
    const hop = !this.jumped && this.airT < 0.3 && this.spin < 1;
    if (off > PHYS.crashTol * (hop ? 1.4 : 1)) { this.crash('Galdrim aterrissou de mau jeito.'); return; }
    const vt = this.vx * Math.cos(s) + this.vy * Math.sin(s);
    const vn = -this.vx * Math.sin(s) + this.vy * Math.cos(s);
    const flips = this.spin > TAU * 0.7 ? Math.round(this.spin / TAU) : 0;
    if (off > PHYS.stumbleTol && !hop) {
      this.toGround(Math.max(vt * 0.6, 150));
      this.stumbleT = 0.65;
      this.loseCombo();
      this.stats.stumbles++;
      this.events.push({ t: 'stumble', x: this.x, y: this.y });
      return;
    }
    const perfect = off < PHYS.perfectTol && this.airT > 0.35;
    let v = Math.min(PHYS.maxLanding, vt * (perfect ? 1.04 : 0.97));
    if (perfect && s > 0.15) v += 40;
    const heavy = vn > PHYS.heavyImpact && !perfect;
    if (heavy) v *= 0.9;
    this.landingScore(flips, perfect);
    this.events.push({ t: 'land', x: this.x, y: this.y, impact: vn, perfect, heavy, surface: surf, airT: this.airT });
    this.toGround(Math.max(v, PHYS.minSpeed));
  }

  private toGround(v: number) {
    const s = this.world.angle(this.x);
    this.v = v;
    this.state = 'ground';
    this.rot = s + angleDiff(this.rot, s);
    this.angVel = 0; this.spin = 0; this.groundT = 0;
    this.landT = this.airT > 0.25 ? 0.2 : 0;
    this.combo.idle = 0;
  }

  private landOnRail(rail: Rail, ry: number) {
    const w = this.world, a = w.railAngle(rail, this.x);
    const flips = this.spin > TAU * 0.7 ? Math.round(this.spin / TAU) : 0;
    const off = Math.abs(angleDiff(this.rot, a));
    this.landingScore(flips, off < PHYS.perfectTol && this.airT > 0.35);
    this.v = Math.max(PHYS.minSpeed + 80, this.vx * Math.cos(a) + this.vy * Math.sin(a));
    this.y = ry;
    this.state = 'rail';
    this.rail = rail;
    this.railT = 0;
    this.railOverWater = false;
    this.angVel = 0; this.spin = 0;
    this.rot = a + angleDiff(this.rot, a);
    this.combo.idle = 0;
    this.events.push({ t: 'railStart', kind: rail.kind });
  }

  private updateCrash(dt: number) {
    this.crashT += dt;
    this.vy += PHYS.gravity * dt;
    this.vx *= 1 - 1.2 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const gy = this.world.ground(this.x);
    if (this.y > gy) {
      this.y = gy;
      if (this.vy > 0) this.vy = this.vy > 120 ? -this.vy * 0.35 : 0;
      this.vx *= 0.9;
      this.angVel *= 0.8;
    }
    this.rot += this.angVel * dt;
    if (this.crashT > 1.7 && this.phase === 'crash') { this.phase = 'over'; this.events.push({ t: 'over' }); }
  }

  crash(reason: string) {
    if (this.phase !== 'run' || this.state === 'crash') return;
    if (this.rail) { this.rail = null; }
    if (this.bridge) this.stopBridge();
    this.phase = 'crash';
    this.state = 'crash';
    this.reason = reason;
    this.crashT = 0;
    this.vy = Math.min(this.vy, 0) - 260;
    this.vx = Math.max(this.vx * 0.55, 160);
    this.angVel = 8 + this.rand() * 3;
    this.loseCombo();
    this.events.push({ t: 'crash', x: this.x, y: this.y, reason });
  }

  // ---------- Magic ----------
  private handleMagic(dt: number, input: Input, demo: boolean) {
    if (demo) return;
    if (input.magicPressed) { this.magicHeld = 0; this.magicUsed = false; if (this.state !== 'air') { this.cast(); this.magicUsed = true; } }
    if (input.magic) {
      this.magicHeld += dt;
      // Held in the air: the Ice Bridge. While the button stays down it comes back each time Galdrim leaves the
      // snow again (a bridge begun over the bank can sink into the lip and still save the jump after it).
      if (this.state === 'air' && !this.bridge && this.magicHeld >= MAGIC.tapWindow && (!this.magicUsed || this.bridgeArmed)) {
        const first = !this.magicUsed;
        this.magicUsed = true;
        if (this.mana >= 6) { this.bridgeArmed = true; this.startBridge(); }
        else if (first) this.events.push({ t: 'fizzle' });
      }
    }
    if (input.magicReleased) {
      if (!this.magicUsed) this.cast();
      this.magicUsed = true;
      this.bridgeArmed = false;
      if (this.bridge?.growing) this.stopBridge();
    }
    if (this.bridge?.growing) this.growBridge(dt);
  }

  private cast() {
    if (this.mana < MAGIC.shatterCost) { this.events.push({ t: 'fizzle' }); return; }
    this.mana -= MAGIC.shatterCost;
    const ox = this.x + 18, oy = this.y - 50;
    let target: Shot['target'] = null;
    if (this.bear && !this.bear.done && !this.bear.frozen && this.x - this.bear.x < 900) target = 'bear';
    else {
      let best = Infinity;
      for (const o of this.world.obstacles) {
        if (o.broken || o.frozen) continue;
        const dx = o.x - this.x;
        if (dx > 10 && dx < MAGIC.shatterRange && dx < best) { best = dx; target = o; }
      }
    }
    const dir = target === 'bear' ? -1 : 1;
    this.shots.push({ x: ox, y: oy, vx: dir * MAGIC.shatterSpeed + (dir > 0 ? this.vx : 0), vy: 0, life: 0.6, target });
    this.castT = 0.32;
    this.events.push({ t: 'cast', x: ox, y: oy });
  }

  private updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt;
      let tx: number | null = null, ty = 0;
      if (s.target === 'bear' && this.bear) { tx = this.bear.x; ty = this.bear.y - 24; }
      else if (s.target && s.target !== 'bear') { tx = s.target.x; ty = s.target.base - s.target.lift - s.target.h / 2; }
      if (tx !== null) {
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
        const sp = Math.max(MAGIC.shatterSpeed, Math.hypot(s.vx, s.vy));
        if (d < 26 || sp * dt >= d) { this.hit(s); this.shots.splice(i, 1); continue; }
        s.vx = (dx / d) * sp; s.vy = (dy / d) * sp;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0) this.shots.splice(i, 1);
    }
  }

  private hit(s: Shot) {
    if (s.target === 'bear' && this.bear) {
      this.bear.frozen = true;
      this.stats.bearFrozen = true;
      this.events.push({ t: 'bear', phase: 'frozen' });
      this.events.push({ t: 'shatter', x: this.bear.x, y: this.bear.y - 24, kind: 'urso' });
      if (this.phase === 'run') this.addTrick('Urso congelado', SCORE.freezeBear);
      return;
    }
    const o = s.target as Obstacle;
    this.breakObstacle(o, 'Estilhaço');
  }

  private breakObstacle(o: Obstacle, name: string) {
    if (o.kind === 'urso' && !o.frozen) o.frozen = true; else o.broken = true;
    if (o.rail) o.rail.xs = [o.rail.xs[0], o.rail.xs[0] + 0.01];
    this.stats.shatters++;
    this.stats.shattered[o.kind] = (this.stats.shattered[o.kind] ?? 0) + 1;
    this.events.push({ t: 'shatter', x: o.x, y: o.base - o.lift - o.h / 2, kind: o.kind });
    if (this.phase === 'run') this.addTrick(name, SCORE.shatter);
  }

  private startBridge() {
    const a = clamp(Math.atan2(this.vy, this.vx), -0.08, 0.38);
    const x0 = this.x - 8, y0 = this.y + 2;
    const rail = this.world.addRail('gelo', [x0, this.x + 8], [y0, y0 + Math.tan(a) * 16]);
    rail.growing = true;
    this.bridge = rail;
    this.stats.bridges++;
    this.events.push({ t: 'bridge', on: true });
    this.growBridge(0);
    this.landOnRail(rail, this.world.railY(rail, this.x));
  }

  private growBridge(dt: number) {
    const rail = this.bridge!;
    this.mana -= MAGIC.bridgeCost * dt;
    if (this.mana <= 0) { this.mana = 0; this.stopBridge(); return; }
    const { xs, ys } = rail;
    while (xs[xs.length - 1] < this.x + MAGIC.bridgeLead) {
      const n = xs.length, prevA = Math.atan2(ys[n - 1] - ys[n - 2], xs[n - 1] - xs[n - 2]);
      const a = Math.min(0.42, prevA + 0.012);
      xs.push(xs[n - 1] + 16);
      ys.push(ys[n - 1] + Math.tan(a) * 16);
    }
  }

  private stopBridge() {
    const rail = this.bridge;
    if (!rail) return;
    if (rail.growing) { rail.growing = false; rail.life = MAGIC.bridgeLife; rail.age = 0; this.events.push({ t: 'bridge', on: false }); }
    if (this.rail !== rail) this.bridge = null;
  }

  private updateRails(dt: number) {
    for (const r of this.world.rails) if (r.life >= 0 && !r.growing) r.age += dt;
    if (this.bridge && !this.bridge.growing && this.rail !== this.bridge) this.bridge = null;
  }

  // ---------- Things in the way ----------
  private interact(dt: number) {
    const w = this.world;
    const cx = this.x, cy = this.y - 30;
    for (const c of w.pickups) {
      if (c.got || Math.abs(c.x - cx) > 36 || Math.hypot(c.x - cx, c.y - cy) > 34) continue;
      c.got = true;
      if (c.kind === 'cristal') { this.crystals++; this.stats.crystals++; this.mana = Math.min(MAGIC.max, this.mana + MAGIC.crystal); }
      else if (c.kind === 'raro') { this.rares++; this.stats.rares++; this.mana = Math.min(MAGIC.max, this.mana + MAGIC.rareCrystal); }
      else { this.runes++; this.stats.runes++; this.mana = Math.min(MAGIC.max, this.mana + MAGIC.rune); }
      this.events.push({ t: 'pickup', kind: c.kind, x: c.x, y: c.y });
    }
    const l = this.x - 12, r = this.x + 14, t = this.y - 56, b = this.y - 3;
    for (const o of w.obstacles) {
      if (o.broken || (o.frozen && o.kind !== 'urso')) continue;
      if (o.x + o.w < l - 40 || o.x - o.w > r + 40) continue;
      if (this.rail && o.rail === this.rail) continue;
      const top = o.base - o.lift - o.h, bottom = o.base - o.lift + 2;
      if (this.state === 'air' && !o.grazed && o.lift === 0 && this.prevX < o.x && this.x >= o.x) {
        const gap = top - this.y;
        if (gap > 0 && gap < SCORE.nearMissGap) {
          o.grazed = true;
          this.stats.nearMisses++;
          this.addTrick('Rasante', SCORE.nearMiss);
          this.events.push({ t: 'nearMiss', x: this.x, y: this.y });
        }
      }
      if (r > o.x - o.w / 2 && l < o.x + o.w / 2 && b > top && t < bottom) {
        if (o.frozen) { this.breakObstacle(o, 'Estilhaço'); continue; }
        if (this.aura > 0) { this.breakObstacle(o, 'Aura de Inverno'); continue; }
        this.crash(OBSTACLE[o.kind].reason);
        return;
      }
    }
    void dt;
  }

  private updateChasers(dt: number) {
    const w = this.world;
    for (const z of w.zones) {
      if (z.fired || this.x < z.x || this.phase !== 'run') continue;
      z.fired = true;
      if (z.kind === 'bear') { this.bear = { x: this.x - 560, y: w.ground(this.x - 560), v: 480, t: 0, frozen: false, done: false }; this.events.push({ t: 'bear', phase: 'start' }); }
      else { this.avalanche = { x: this.x - 950, y: w.ground(this.x - 950), v: 470, t: 0, frozen: false, done: false }; this.events.push({ t: 'avalanche', phase: 'start' }); }
    }
    const bear = this.bear;
    if (bear && !bear.done) {
      bear.t += dt;
      if (!bear.frozen) {
        bear.v = Math.min(650, 500 + bear.t * 12);
        bear.x += bear.v * dt;
        bear.y = w.ground(bear.x);
        if (this.phase === 'run' && bear.x > this.x - 34) this.crash('O urso alcançou o Galdrim. Abraço de urso.');
        if (this.x - bear.x > 1150 || bear.t > 12) {
          bear.done = true;
          this.stats.bearEscaped = true;
          this.events.push({ t: 'bear', phase: 'end' });
          if (this.phase === 'run') this.addTrick('Fugiu do urso', 150);
        }
      } else if (this.x - bear.x > 1400) bear.done = true;
    }
    const av = this.avalanche;
    if (av && !av.done) {
      av.t += dt;
      av.v = Math.min(840, 470 + av.t * 15);
      av.x += av.v * dt;
      av.y = w.ground(av.x);
      if (this.phase === 'run' && av.x > this.x - 50) this.crash('A avalanche engoliu o Galdrim.');
      if (this.x - av.x > 2000 || av.t > 28) {
        av.done = true;
        this.stats.avalancheEscaped = true;
        this.events.push({ t: 'avalanche', phase: 'end' });
        if (this.phase === 'run') this.addTrick('Venceu a avalanche', 300);
      }
    }
    if (this.region.biome.wind) {
      if (this.wind.left > 0) this.wind.left -= dt;
      else if ((this.wind.next -= dt) <= 0) {
        const dir = this.rand() < 0.6 ? -1 : 1;
        this.wind = { force: dir * (220 + this.rand() * 200), left: 1.6, next: 3 + this.rand() * 4 };
        this.events.push({ t: 'gust', dir });
      }
    } else this.wind.left = 0;
  }

  // ---------- Combo ----------
  private addTrick(name: string, pts: number) {
    if (this.phase !== 'run') return;
    this.combo.count++;
    this.combo.base += pts;
    this.combo.names.push(name);
    this.combo.idle = 0;
    this.events.push({ t: 'trick', name, pts });
    this.stats.bestChain = Math.max(this.stats.bestChain, this.combo.count);
    if (this.combo.count >= MAGIC.auraChain) {
      if (this.aura <= 0) { this.events.push({ t: 'aura', on: true }); this.stats.auras++; }
      this.aura = MAGIC.auraTime;
    }
  }

  private updateCombo(dt: number) {
    if (this.combo.count === 0) return;
    if (this.state === 'ground') this.combo.idle += dt;
    if (this.combo.idle > SCORE.comboIdle) this.bankCombo();
  }

  private bankCombo() {
    const total = this.comboValue;
    this.banked += total;
    this.stats.bestCombo = Math.max(this.stats.bestCombo, total);
    if (this.combo.count > 1) this.events.push({ t: 'combo', total, mult: this.comboMult, names: this.combo.names.slice() });
    this.combo = { count: 0, base: 0, names: [], idle: 0 };
  }

  private loseCombo() {
    if (this.combo.count > 0) this.events.push({ t: 'comboLost' });
    this.combo = { count: 0, base: 0, names: [], idle: 0 };
  }

  /** Finishes the run's open combo (when the player quits or the run ends cleanly). */
  settle() { if (this.combo.count && this.phase !== 'crash') this.bankCombo(); }

  // ---------- Menu attract mode ----------
  autopilot(): Input {
    const input = idleInput();
    if (this.state !== 'ground') return input;
    const w = this.world, look = this.v * 0.26;
    const danger = w.obstacles.some(o => !o.broken && o.lift === 0 && o.x - this.x > look * 0.8 && o.x - this.x < look * 1.25);
    const water = w.surfaceAt(this.x + look * 0.6) === 'water' || w.surfaceAt(this.x + look) === 'water';
    const wall = w.ground(this.x + look) - w.ground(this.x + look * 0.6) < -24;
    if (danger || water || wall) input.jumpPressed = input.jump = true;
    return input;
  }
}
