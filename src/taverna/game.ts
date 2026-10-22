import Phaser from 'phaser';
import { Callbacks, type Room } from '@colyseus/sdk';
import { SEDE, TILE } from '../../taverna/shared/map.ts';
import { compileMap, findPath, isDir, step, STEP_MS, type Dir, type Place } from '../../taverna/shared/movement.ts';

// The Taverna in the browser: the headquarters' painting, one avatar per member in the room, and the
// player's own avatar moved at once by the same rules the server applies (taverna/shared/movement.ts).
// When the server's answer disagrees (a refused step), the avatar goes back to where the server says.

const map = compileMap(SEDE);
const WORLD = { width: map.width * TILE, height: map.height * TILE };
const center = (cell: number) => cell * TILE + TILE / 2;

export type TravelerState = { memberId: string; name: string; species: string; className: string; emblem: string; level: number; x: number; y: number; dir: string; seq: number };
export type TavernHooks = {
  tints: Record<string, string>; // emblem key → color, from the character sheet
  sheet: string | null; // a sprite sheet in public/taverna/sprites to try; the provisional one stands in without it
  onArea(name: string): void;
  onCount(count: number): void;
};

const KEY_DIRS: Record<string, Dir> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
// Keys typed into a field are words, not steps.
const typing = () => { const el = document.activeElement as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
const colorOf = (hex: string | undefined, fallback: number) => (hex && /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : fallback);

// Poses in a character's sprite sheet (scripts/taverna-sprite.mjs, taverna/arte/README.md): one side per
// direction, each standing still and mid-stride with either leg. Sheets are drawn at twice their size on
// the map, with the feet on the frame's baseline.
const SIDES: Record<Dir, string> = { down: 'frente', up: 'costas', left: 'esquerda', right: 'direita' };
const SHEET = { scale: 0.5, feet: 92 / 96, height: 42 };
const SHEETS = '/taverna/sprites';
const PROVISIONAL_SHEET = 'provisorio';
// Avatars stand a little below the middle of their cell, so the feet look planted on it.
const spot = (x: number, y: number) => ({ x: center(x), y: y * TILE + TILE * 0.7 });

// One member on the map: their character walking, a ring in their emblem's color at the feet (gold
// around the player's own) and their name above.
class Avatar {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Sprite;
  private dir: Dir = 'down';
  private walk?: Phaser.Tweens.Tween;
  private rest?: Phaser.Time.TimerEvent;

  constructor(private readonly scene: Phaser.Scene, sheet: string, traveler: TravelerState, mine: boolean, tints: Record<string, string>) {
    const emblem = colorOf(tints[traveler.emblem], 0xe9c06a);
    const ground = scene.add.graphics().fillStyle(0x000000, 0.3).fillEllipse(0, 0, 26, 9).lineStyle(2, emblem, 0.9).strokeEllipse(0, 0, 26, 9);
    if (mine) ground.lineStyle(2, 0xf2c14e, 0.95).strokeEllipse(0, 0, 34, 13);
    this.body = scene.add.sprite(0, 2, sheet, 'frente-parado').setScale(SHEET.scale).setOrigin(0.5, SHEET.feet);
    if (traveler.species === 'Fantasma') this.body.setAlpha(0.65);
    const label = scene.add.text(0, -SHEET.height - 2, traveler.name, {
      fontFamily: 'Cinzel, serif', fontSize: '11px', fontStyle: '700', color: mine ? '#ffe3a6' : '#fff6e0',
      stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 1);
    const at = spot(traveler.x, traveler.y);
    this.root = scene.add.container(at.x, at.y, [ground, this.body, label]).setDepth(at.y);
    this.face(isDir(traveler.dir) ? traveler.dir : 'down');
  }

  face(dir: Dir) {
    this.dir = dir;
    this.body.stop().setFrame(`${SIDES[dir]}-parado`);
  }

  // Walks to the cell in one step's time; farther away than a few cells (a portal) it jumps. The walk
  // keeps going while steps keep coming and settles into standing a step after the last one.
  moveTo(x: number, y: number, dir: Dir) {
    this.rest?.remove();
    this.walk?.stop();
    const to = spot(x, y);
    const cells = (Math.abs(to.x - this.root.x) + Math.abs(to.y - this.root.y)) / TILE;
    if (cells < 0.01) return this.face(dir);
    if (cells > 3) return this.jump(x, y, dir);
    this.dir = dir;
    this.body.play(`andar-${SIDES[dir]}`, true);
    this.walk = this.scene.tweens.add({
      targets: this.root, x: to.x, y: to.y, duration: STEP_MS * cells, ease: 'Linear',
      onUpdate: () => this.root.setDepth(this.root.y),
      onComplete: () => { this.rest = this.scene.time.delayedCall(STEP_MS, () => this.face(this.dir)); },
    });
  }

  jump(x: number, y: number, dir = this.dir) {
    this.rest?.remove();
    this.walk?.stop();
    const to = spot(x, y);
    this.face(dir);
    this.root.setPosition(to.x, to.y).setDepth(to.y).setAlpha(0.2);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 260 });
  }

  destroy() { this.rest?.remove(); this.walk?.stop(); this.root.destroy(); }
}

class TavernScene extends Phaser.Scene {
  private avatars = new Map<string, Avatar>();
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private pos: Place | null = null; // the player's own cell, predicted ahead of the server
  private seq = 0;
  private tapped: Dir | null = null;
  private pending: { seq: number; dir: Dir }[] = [];
  private path: Dir[] = [];
  private nextStepAt = 0;
  private area = '';
  private target?: Phaser.GameObjects.Graphics;
  private sheet = PROVISIONAL_SHEET;

  constructor(private readonly room: Room, private readonly hooks: TavernHooks) { super('taverna'); }

  preload() {
    this.load.image('sede', SEDE.image);
    for (const name of new Set([PROVISIONAL_SHEET, this.hooks.sheet ?? PROVISIONAL_SHEET])) this.load.atlas(name, `${SHEETS}/${name}.png`, `${SHEETS}/${name}.json`);
  }

  create() {
    this.cameras.main.setBackgroundColor('#0d0905').setBounds(0, 0, WORLD.width, WORLD.height);
    this.add.image(0, 0, 'sede').setOrigin(0).setDepth(-10);
    this.drawPortals();
    this.makeWalks();
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);
    // No key capture: the rest of the page (the help balloon, for one) still gets W, A, S, D and the arrows.
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', w: 'W', a: 'A', s: 'S', d: 'D' }, false) as typeof this.keys;
    keyboard.on('keydown', (event: KeyboardEvent) => {
      const dir = KEY_DIRS[event.code];
      if (!dir || typing()) return;
      if (event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) this.tapped = dir;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.walkTowards(pointer));
    this.listen();
  }

  // Walking cycles through a step with one leg, standing, a step with the other and standing again: two
  // poses per step.
  private makeWalks() {
    if (this.hooks.sheet && this.textures.exists(this.hooks.sheet)) this.sheet = this.hooks.sheet;
    for (const side of Object.values(SIDES)) {
      this.anims.create({
        key: `andar-${side}`, repeat: -1, frameRate: 2000 / STEP_MS,
        frames: ['passo-1', 'parado', 'passo-2', 'parado'].map(pose => ({ key: this.sheet, frame: `${side}-${pose}` })),
      });
    }
  }

  // The painting fills the view; around 1000 × 700 px of it shows on a desktop, a bit closer on phones.
  private fitZoom() {
    const { width, height } = this.scale;
    const cover = Math.max(width / WORLD.width, height / WORLD.height);
    this.cameras.main.setZoom(Math.max(cover, Phaser.Math.Clamp(Math.min(width / 1000, height / 700), 0.8, 1.6)));
  }

  private drawPortals() {
    for (const portal of map.portals) {
      const ring = this.add.graphics().setDepth(-5);
      for (const spot of portal.from) ring.lineStyle(2, 0xffe3a6, 0.9).strokeCircle(center(spot.x), center(spot.y), 10).fillStyle(0xf2c14e, 0.25).fillCircle(center(spot.x), center(spot.y), 10);
      this.tweens.add({ targets: ring, alpha: 0.35, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const first = portal.from[0];
      this.add.text(center(first.x) + (portal.from.length - 1) * TILE / 2, first.y * TILE - 2, portal.name, {
        fontFamily: 'Cinzel, serif', fontSize: '10px', fontStyle: '700', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
      }).setOrigin(0.5, 1).setDepth(-4);
    }
  }

  private listen() {
    const $ = Callbacks.get(this.room);
    // The callbacks don't know the server's schema classes; entries are travelers keyed by session id.
    $.onAdd('travelers', (value, key) => {
      const traveler = value as TravelerState, sessionId = String(key);
      const mine = sessionId === this.room.sessionId;
      const avatar = new Avatar(this, this.sheet, traveler, mine, this.hooks.tints);
      this.avatars.get(sessionId)?.destroy();
      this.avatars.set(sessionId, avatar);
      if (mine) {
        this.pos = { x: traveler.x, y: traveler.y, dir: isDir(traveler.dir) ? traveler.dir : 'up' };
        this.cameras.main.startFollow(avatar.root, false, 0.12, 0.12);
        this.showArea();
      }
      $.onChange(traveler, () => (mine ? this.reconcile(traveler) : avatar.moveTo(traveler.x, traveler.y, isDir(traveler.dir) ? traveler.dir : 'down')));
      this.hooks.onCount(this.avatars.size);
    });
    $.onRemove('travelers', (_value, key) => {
      this.avatars.get(String(key))?.destroy();
      this.avatars.delete(String(key));
      this.hooks.onCount(this.avatars.size);
    });
  }

  // Replays the steps the server has not confirmed yet on top of its confirmed position. Usually that
  // lands where the avatar already is; when it doesn't (a step refused), the avatar is put right.
  private reconcile(server: TravelerState) {
    this.pending = this.pending.filter(item => item.seq > server.seq);
    let at: Place = { x: server.x, y: server.y, dir: isDir(server.dir) ? server.dir : 'down' };
    for (const item of this.pending) at = step(map, at, item.dir);
    if (!this.pos || at.x !== this.pos.x || at.y !== this.pos.y) {
      this.pos = at;
      this.path = [];
      this.avatars.get(this.room.sessionId)?.jump(at.x, at.y, at.dir);
      this.showArea();
    }
  }

  private held(): Dir | null {
    const k = this.keys;
    if (typing()) return null;
    if (k.up.isDown || k.w.isDown) return 'up';
    if (k.down.isDown || k.s.isDown) return 'down';
    if (k.left.isDown || k.a.isDown) return 'left';
    if (k.right.isDown || k.d.isDown) return 'right';
    return null;
  }

  update(time: number) {
    if (!this.pos || time < this.nextStepAt) return;
    // A quick tap can start and end between two frames, so it counts even when the key is already up.
    let dir = this.held() ?? this.tapped;
    this.tapped = null;
    if (dir) this.clearTarget();
    else dir = this.path.shift() ?? null;
    if (!dir) return this.clearTarget();
    const next = step(map, this.pos, dir);
    this.pending.push({ seq: ++this.seq, dir });
    this.room.send('step', { dir, seq: this.seq });
    this.nextStepAt = time + STEP_MS;
    this.pos = next;
    const me = this.avatars.get(this.room.sessionId);
    if (next.portal) { me?.jump(next.x, next.y, next.dir); this.path = []; }
    else me?.moveTo(next.x, next.y, next.dir);
    this.showArea();
  }

  // A click or tap walks there along the paths (a tap on a roof walks to the nearest reachable spot).
  private walkTowards(pointer: Phaser.Input.Pointer) {
    if (!this.pos || pointer.getDistance() > 12) return;
    const cell = { x: Math.floor(pointer.worldX / TILE), y: Math.floor(pointer.worldY / TILE) };
    this.path = findPath(map, this.pos, cell);
    this.clearTarget();
    if (!this.path.length) return;
    let end: Place = this.pos;
    for (const dir of this.path) end = step(map, end, dir);
    const target = map.portalAt(end.x, end.y) ? cell : end;
    this.target = this.add.graphics().setDepth(-3).lineStyle(2, 0xffe3a6, 0.9).strokeCircle(center(target.x), center(target.y), 7);
    this.tweens.add({ targets: this.target, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
  }

  private clearTarget() { this.target?.destroy(); this.target = undefined; }

  private showArea() {
    const name = this.pos ? (map.areas[map.area(this.pos.x, this.pos.y)] ?? '') : '';
    if (name !== this.area) { this.area = name; this.hooks.onArea(name); }
  }
}

export function startTavern(parent: HTMLElement, room: Room, hooks: TavernHooks) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0d0905',
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    scene: new TavernScene(room, hooks),
    banner: false,
    audio: { noAudio: true },
  });
}
