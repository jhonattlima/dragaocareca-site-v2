import Phaser from 'phaser';
import { Callbacks, type Room } from '@colyseus/sdk';
import { FIRST_MAP, mapImage, MAPS, TILE, type Thing } from '../../taverna/shared/map.ts';
import { compileMaps, DIRS, findPath, isDir, RUN_MS, step, STEP_MS, type Dir, type Place, type TavernMap } from '../../taverna/shared/movement.ts';
import { PROVISIONAL_SHEET, SHEETS, sheetFor } from '../../taverna/shared/sprites.ts';
import type { ChatKind, ChatLine } from '../../taverna/shared/chat.ts';
import type { Screening } from '../../taverna/shared/cinema.ts';
import { HANG_UP_RADIUS } from '../../taverna/shared/calls.ts';
import { GESTURE_KEYS, GESTURES, type Gesture, type GestureEvent } from '../../taverna/shared/gestures.ts';

// The Taverna in the browser: the painting of the map the player is on, the avatars of the members on
// that map, and the player's own avatar moved at once by the same rules the server applies
// (taverna/shared/movement.ts). When the server's answer disagrees (a refused step), the avatar goes back
// to where the server says. A door to another map fades the screen out and the next map in.

const maps = compileMaps(MAPS);
const center = (cell: number) => cell * TILE + TILE / 2;
const mapKey = (id: string) => `mapa-${id}`;
const seatAt = (at: { map: string; x: number; y: number }) => maps[at.map]?.seat(at.x, at.y) ?? null;
const scaleOf = (id: string) => maps[id]?.scale ?? 1;
// The fade between maps goes through the page's dark brown.
const FADE = { ms: 200, red: 13, green: 9, blue: 5 };

export type TravelerState = { memberId: string; name: string; species: string; className: string; emblem: string; level: number; map: string; x: number; y: number; dir: string; seq: number; run: boolean; mic: boolean; cam: boolean };
// Another member near enough for a call (taverna/shared/calls.ts), `distance` cells away.
export type Nearby = { sessionId: string; name: string; emblem: string; distance: number; mic: boolean; cam: boolean };
type Located = Place & { map: string };
export type TavernHooks = {
  tints: Record<string, string>; // emblem key → color, from the character sheet
  sheet: string | null; // a sprite sheet in public/taverna/sprites to try on the player's own avatar
  onArea(name: string): void;
  onCount(count: number): void;
  onMap(id: string): void; // the map on screen changed
  onThing(thing: Thing | null): void; // the thing the player stands by, if any
  onUse(thing: Thing): void; // Space or E by it
  onScreen(box: ScreenBox | null): void; // where a screen's picture is on the page, while one is on screen
  onNearby(nearby: Nearby[]): void; // the members within reach of a call, whenever that changes
};
export type ScreenBox = { left: number; top: number; width: number; height: number };

const KEY_DIRS: Record<string, Dir> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
// Keys typed into a field are words, not steps.
const typing = () => { const el = document.activeElement as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); };
const colorOf = (hex: string | undefined, fallback: number) => (hex && /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : fallback);

// Poses in a character's sprite sheet (scripts/taverna-sprite.mjs, taverna/arte/README.md): one side per
// direction, each standing still and mid-stride with either leg, and sitting facing the viewer or with the
// back to the viewer. Frames are 64 × 96 px with the feet on the baseline and the head about 84 px above
// it, drawn at the map's `scale`.
const SIDES: Record<Dir, string> = { down: 'frente', up: 'costas', left: 'esquerda', right: 'direita' };
const SHEET = { feet: 92 / 96, head: 84 };
// Sitting, the body goes down onto the bench: the hips of the pose facing the viewer sit higher in the
// frame than those of the pose seen from behind.
const SIT: Partial<Record<Dir, { frame: string; drop: number }>> = { down: { frame: 'sentado-frente', drop: 12 }, up: { frame: 'sentado-costas', drop: 6 } };
const SHEETS_PATH = '/taverna/sprites';
// Avatars stand a little below the middle of their cell, so the feet look planted on it.
const spot = (x: number, y: number) => ({ x: center(x), y: y * TILE + TILE * 0.7 });
// Balloons and gestures float above every avatar.
const OVERLAY_DEPTH = 100_000;
// Dancing faces each side in turn.
const DANCE: Dir[] = ['down', 'right', 'up', 'left', 'down', 'left', 'up', 'right', 'down'];
const BUBBLE = { width: 180, font: 'Crimson Pro, Georgia, serif' };
const BUBBLE_ICONS: Record<ChatKind, string> = { fala: '', dado: '🎲 ', dardo: '🎯 ' };

// One member on the map: their character walking (or sitting, stopped on a seat), a ring in their
// emblem's color at the feet (gold around the player's own) and their name above.
class Avatar {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly overlay: Phaser.GameObjects.Container; // follows the avatar, above everyone
  private bubble?: Phaser.GameObjects.Container;
  private acting?: Phaser.Time.TimerEvent; // a gesture moving the body
  private dir: Dir = 'down';
  private seat: Dir | null = null; // the way the seat it stands on faces
  private scale = 1;
  private walk?: Phaser.Tweens.Tween;
  private rest?: Phaser.Time.TimerEvent;
  private gone = false; // off the map on screen, or on the way out through a door
  private media = '';

  constructor(private readonly scene: Phaser.Scene, private readonly sheet: string, traveler: TravelerState, mine: boolean, tints: Record<string, string>, scale: number) {
    const emblem = colorOf(tints[traveler.emblem], 0xe9c06a);
    this.ground = scene.add.graphics().fillStyle(0x000000, 0.3).fillEllipse(0, 0, 40, 14).lineStyle(2, emblem, 0.9).strokeEllipse(0, 0, 40, 14);
    if (mine) this.ground.lineStyle(2, 0xf2c14e, 0.95).strokeEllipse(0, 0, 52, 20);
    this.body = scene.add.sprite(0, 2, sheet, 'frente-parado').setOrigin(0.5, SHEET.feet);
    if (traveler.species === 'Fantasma') this.body.setAlpha(0.65);
    this.label = scene.add.text(0, 0, traveler.name, {
      fontFamily: 'Cinzel, serif', fontSize: '11px', fontStyle: '700', color: mine ? '#ffe3a6' : '#fff6e0',
      stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
    }).setOrigin(0.5, 1);
    const at = spot(traveler.x, traveler.y);
    this.root = scene.add.container(at.x, at.y, [this.ground, this.body, this.label]).setDepth(at.y);
    this.overlay = scene.add.container(at.x, at.y).setDepth(OVERLAY_DEPTH);
    this.dir = isDir(traveler.dir) ? traveler.dir : 'down';
    this.resize(scale);
  }

  // The size characters are drawn at on the map on screen. The ring stays big enough to see outside.
  resize(scale: number) {
    this.scale = scale;
    this.body.setScale(scale);
    this.ground.setScale(Math.max(scale, 0.65));
    this.label.setY(-SHEET.head * scale - 4);
    this.stand();
  }

  face(dir: Dir) {
    this.dir = dir;
    this.stand();
  }

  // Still: sitting when on a seat (and the sheet has the pose), standing towards `dir` otherwise.
  private stand() {
    const sit = this.seat && SIT[this.seat];
    if (sit && this.body.texture.has(sit.frame)) this.body.stop().setFrame(sit.frame).setY(2 + sit.drop * this.scale);
    else this.body.stop().setFrame(`${SIDES[this.dir]}-parado`).setY(2);
  }

  // Running plays the same stride faster.
  private stride(run = false) {
    this.body.play(`${this.sheet}:andar-${SIDES[this.dir]}`, true).setY(2);
    this.body.anims.timeScale = run ? STEP_MS / RUN_MS : 1;
  }

  // Walks (or runs) to the cell in one step's time; farther away than a few cells (a portal) it jumps.
  // The walk keeps going while steps keep coming and settles a step after the last one, sitting down
  // when it ends on a seat. Running kicks up a little dust.
  moveTo(x: number, y: number, dir: Dir, seat: Dir | null, run = false) {
    this.rest?.remove();
    this.walk?.stop();
    this.still();
    const to = spot(x, y), pace = run ? RUN_MS : STEP_MS;
    const cells = (Math.abs(to.x - this.root.x) + Math.abs(to.y - this.root.y)) / TILE;
    this.seat = seat;
    if (cells < 0.01) return this.face(dir);
    if (cells > 3) return this.jump(x, y, dir, seat);
    this.dir = dir;
    this.stride(run);
    if (run) this.puff();
    this.walk = this.scene.tweens.add({
      targets: this.root, x: to.x, y: to.y, duration: pace * cells, ease: 'Linear',
      onUpdate: () => this.root.setDepth(this.root.y),
      onComplete: () => { this.rest = this.scene.time.delayedCall(pace, () => this.face(this.dir)); },
    });
  }

  // A puff of dust left behind at the feet.
  private puff() {
    const dust = this.scene.add.graphics({ x: this.root.x - DIRS[this.dir].x * 6, y: this.root.y + 2 }).setDepth(this.root.y - 1);
    dust.fillStyle(0xd9c3a0, 0.55).fillCircle(-5, 0, 4 * this.scale).fillCircle(4, -2, 3 * this.scale).fillCircle(0, 2, 3 * this.scale);
    this.scene.tweens.add({ targets: dust, alpha: 0, scale: 2, y: dust.y - 6, duration: 380, ease: 'Quad.easeOut', onComplete: () => dust.destroy() });
  }

  get shown() { return !this.gone; }

  // Stands (or sits) on the cell at once.
  place(x: number, y: number, dir: Dir, seat: Dir | null) {
    this.rest?.remove();
    this.walk?.stop();
    this.still();
    const to = spot(x, y);
    this.gone = false;
    this.seat = seat;
    this.face(dir);
    this.root.setPosition(to.x, to.y).setDepth(to.y).setAlpha(1).setVisible(true);
  }

  // Appears on the cell, fading in.
  jump(x: number, y: number, dir: Dir, seat: Dir | null) {
    this.place(x, y, dir, seat);
    this.root.setAlpha(0.2);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 260 });
  }

  // Walks on into the doorway ahead, fading out, and leaves the map on screen.
  vanish() {
    if (this.gone) return;
    this.gone = true;
    this.rest?.remove();
    this.walk?.stop();
    this.seat = null;
    this.stride();
    this.walk = this.scene.tweens.add({
      targets: this.root, x: this.root.x + DIRS[this.dir].x * TILE, y: this.root.y + DIRS[this.dir].y * TILE, alpha: 0, duration: STEP_MS * 2,
      onComplete: () => this.root.setVisible(false),
    });
  }

  hide() {
    this.rest?.remove();
    this.walk?.stop();
    this.gone = true;
    this.root.setVisible(false);
    this.bubble?.destroy();
    this.bubble = undefined;
  }

  // The name says when the member's microphone or camera is on.
  setMedia(name: string, mic: boolean, cam: boolean) {
    const media = `${mic ? ' 🎙' : ''}${cam ? ' 📷' : ''}`;
    if (media === this.media) return;
    this.media = media;
    this.label.setText(`${name}${media}`);
  }

  // What floats above the avatar goes where it is, every frame.
  sync() {
    this.overlay.setPosition(this.root.x, this.root.y).setVisible(this.root.visible).setAlpha(this.root.alpha);
  }

  // A balloon over the head with what the member said, for a few seconds (longer for longer lines).
  say(text: string, kind: ChatKind) {
    this.bubble?.destroy();
    const words = this.scene.add.text(0, 0, `${BUBBLE_ICONS[kind]}${text}`, {
      fontFamily: BUBBLE.font, fontSize: '15px', color: '#2a1a0c', align: 'center', resolution: 2,
      wordWrap: { width: BUBBLE.width, useAdvancedWrap: true },
    }).setOrigin(0.5, 1);
    const width = words.width + 18, height = words.height + 10, bottom = -SHEET.head * this.scale - 22;
    words.setY(bottom - 5);
    const frame = this.scene.add.graphics()
      .fillStyle(kind === 'fala' ? 0xfff6e0 : 0xf6e2b0, 0.97).lineStyle(1.5, 0x7a5326, 0.9)
      .fillRoundedRect(-width / 2, bottom - height, width, height, 8).strokeRoundedRect(-width / 2, bottom - height, width, height, 8)
      .fillTriangle(-6, bottom - 1, 6, bottom - 1, 0, bottom + 7).lineBetween(-6, bottom, 0, bottom + 7).lineBetween(6, bottom, 0, bottom + 7);
    const bubble = this.bubble = this.scene.add.container(0, 0, [frame, words]).setScale(0.6).setAlpha(0);
    this.overlay.add(bubble);
    this.scene.tweens.add({ targets: bubble, scale: 1, alpha: 1, duration: 140, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: bubble, alpha: 0, delay: Math.min(10_000, 3500 + text.length * 60), duration: 400,
      onComplete: () => { bubble.destroy(); if (this.bubble === bubble) this.bubble = undefined; },
    });
  }

  // The emoji floats up over the head. Standing still, the body joins in: waving raises the hand (when
  // the sheet has the pose), dancing turns to each side with little hops, the others hop or jump.
  gesture(gesture: Gesture) {
    const emoji = this.scene.add.text(14, -SHEET.head * this.scale - 18, GESTURES[gesture].emoji, { fontSize: '26px', resolution: 2 }).setOrigin(0.5, 1).setScale(0.3);
    this.overlay.add(emoji);
    this.scene.tweens.add({ targets: emoji, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: emoji, y: emoji.y - 34, alpha: 0, delay: 900, duration: 900, ease: 'Quad.easeIn', onComplete: () => emoji.destroy() });
    if (this.walk?.isPlaying() || this.gone) return;
    this.still();
    const base = this.body.y, hop = (height: number, times: number, ms = 150) =>
      this.scene.tweens.add({ targets: this.body, y: base - height * this.scale, duration: ms, yoyo: true, repeat: times - 1, ease: 'Quad.easeOut' });
    if (this.seat) { hop(3, 2); return; }
    if (gesture === 'acenar' && this.body.texture.has('acenar-1')) {
      this.body.play(`${this.sheet}:acenar`);
      this.acting = this.scene.time.delayedCall(1500, () => this.still());
    } else if (gesture === 'dancar') {
      let turn = 0;
      hop(5, DANCE.length, 110);
      this.acting = this.scene.time.addEvent({
        delay: 220, repeat: DANCE.length - 1,
        callback: () => { this.body.setFrame(`${SIDES[DANCE[turn++]]}-${turn % 2 ? 'passo-1' : 'passo-2'}`); if (turn === DANCE.length) this.still(); },
      });
    } else if (gesture === 'susto') hop(14, 1, 120);
    else if (gesture !== 'pensar') hop(6, 2);
  }

  // Back to standing (or sitting) after a gesture.
  private still() {
    if (!this.acting && !this.scene.tweens.isTweening(this.body)) return;
    this.acting?.remove();
    this.acting = undefined;
    this.scene.tweens.killTweensOf(this.body);
    this.stand();
  }

  destroy() { this.rest?.remove(); this.walk?.stop(); this.acting?.remove(); this.root.destroy(); this.overlay.destroy(); }
}

class TavernScene extends Phaser.Scene {
  private avatars = new Map<string, Avatar>();
  private travelers = new Map<string, TravelerState>();
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'shift', Phaser.Input.Keyboard.Key>;
  running = false; // the run button, for phones; Shift runs while held
  private pos: Located | null = null; // the player's own place, predicted ahead of the server
  private here = ''; // the map on screen
  private going = ''; // the map the screen is fading to, while it does
  private background!: Phaser.GameObjects.Image;
  private doors: Phaser.GameObjects.GameObject[] = [];
  private marks = new Map<string, Phaser.GameObjects.Text>(); // the names over the things, shown up close
  private near: Thing | null = null;
  private dim!: Phaser.GameObjects.Rectangle; // the lights going down in the cinema
  private screening: Screening | null = null;
  private screenBox = '';
  private nearbyAt = 0;
  private nearbyKey = '';
  private seq = 0;
  private tapped: Dir | null = null;
  private pending: { seq: number; dir: Dir }[] = [];
  private path: Dir[] = [];
  private nextStepAt = 0;
  private area = '';
  private target?: Phaser.GameObjects.Graphics;

  constructor(private readonly room: Room, private readonly hooks: TavernHooks) { super('taverna'); }

  // Newcomers arrive on the first map; the rooms behind its doors load once it is on screen. The
  // characters' sheets are few and small, so all of them load up front.
  preload() {
    this.load.image(mapKey(FIRST_MAP), mapImage(FIRST_MAP));
    for (const name of this.sheets()) this.load.atlas(name, `${SHEETS_PATH}/${name}.png`, `${SHEETS_PATH}/${name}.json`);
  }

  create() {
    this.cameras.main.setBackgroundColor('#0d0905');
    this.background = this.add.image(0, 0, mapKey(FIRST_MAP)).setOrigin(0).setDepth(-10).setVisible(false);
    this.dim = this.add.rectangle(0, 0, 48 * TILE, 32 * TILE, 0x05030a).setOrigin(0).setDepth(-9).setAlpha(0);
    this.makeWalks();
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);
    // No key capture: the rest of the page (the help balloon, for one) still gets W, A, S, D and the arrows.
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', w: 'W', a: 'A', s: 'S', d: 'D', shift: 'SHIFT' }, false) as typeof this.keys;
    keyboard.on('keydown', (event: KeyboardEvent) => {
      if ((event.code === 'Space' || event.code === 'KeyE') && this.near && !typing()) {
        event.preventDefault();
        if (!event.repeat) this.hooks.onUse(this.near);
        return;
      }
      const gesture = GESTURE_KEYS[Number(event.code.match(/^(?:Digit|Numpad)([1-8])$/)?.[1]) - 1];
      if (gesture && !typing() && !event.repeat) return this.gesture(gesture);
      const dir = KEY_DIRS[event.code];
      if (!dir || typing()) return;
      if (event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) this.tapped = dir;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.walkTowards(pointer));
    this.listen();
    // Lines said and gestures made on the map on screen show over the member's head.
    this.room.onMessage('chat', (line: ChatLine) => {
      if (line.map !== this.here) return;
      if (line.kind === 'dardo') this.dart(line.sessionId);
      this.avatars.get(line.sessionId)?.say(line.text, line.kind);
    });
    this.room.onMessage('gesture', (event: GestureEvent) => { if (event.map === this.here) this.avatars.get(event.sessionId)?.gesture(event.gesture); });
  }

  // Walking cycles through a step with one leg, standing, a step with the other and standing again: two
  // poses per step.
  private makeWalks() {
    for (const sheet of this.sheets()) {
      if (!this.textures.exists(sheet)) continue;
      for (const side of Object.values(SIDES)) {
        this.anims.create({
          key: `${sheet}:andar-${side}`, repeat: -1, frameRate: 2000 / STEP_MS,
          frames: ['passo-1', 'parado', 'passo-2', 'parado'].map(pose => ({ key: sheet, frame: `${side}-${pose}` })),
        });
      }
      if (this.textures.get(sheet).has('acenar-1')) {
        this.anims.create({ key: `${sheet}:acenar`, repeat: 3, frameRate: 6, frames: [{ key: sheet, frame: 'acenar-1' }, { key: sheet, frame: 'acenar-2' }] });
      }
    }
  }

  private sheets() { return new Set([PROVISIONAL_SHEET, ...SHEETS, this.hooks.sheet ?? PROVISIONAL_SHEET]); }

  // Each character walks as their own sheet; ?boneco= tries another one on the player's own avatar. A
  // sheet that failed to load leaves the provisional one.
  private sheetOf(traveler: TravelerState, mine: boolean) {
    const sheet = (mine && this.hooks.sheet) || sheetFor(traveler.name);
    return this.textures.exists(sheet) ? sheet : PROVISIONAL_SHEET;
  }

  // The painting fills the view; around 1000 × 700 px of it shows on a desktop, a bit closer on phones.
  private fitZoom() {
    const { width, height } = this.scale, map = maps[this.here] ?? maps[FIRST_MAP];
    const cover = Math.max(width / (map.width * TILE), height / (map.height * TILE));
    this.cameras.main.setZoom(Math.max(cover, Phaser.Math.Clamp(Math.min(width / 1000, height / 700), 0.8, 1.6)));
  }

  // Golden rings on the door cells, with the name of the room behind the door above them.
  private drawDoors(map: TavernMap) {
    this.tweens.killTweensOf(this.doors);
    for (const item of this.doors) item.destroy();
    this.doors = [];
    for (const portal of map.portals) {
      const ring = this.add.graphics().setDepth(-5);
      for (const spot of portal.from) ring.lineStyle(2, 0xffe3a6, 0.9).strokeCircle(center(spot.x), center(spot.y), 10).fillStyle(0xf2c14e, 0.25).fillCircle(center(spot.x), center(spot.y), 10);
      this.tweens.add({ targets: ring, alpha: 0.35, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const xs = portal.from.map(spot => spot.x), top = Math.min(...portal.from.map(spot => spot.y));
      const label = this.add.text((Math.min(...xs) + Math.max(...xs) + 1) * TILE / 2, top * TILE - 2, portal.name, {
        fontFamily: 'Cinzel, serif', fontSize: '10px', fontStyle: '700', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
      }).setOrigin(0.5, 1).setDepth(-4);
      this.doors.push(ring, label);
    }
    // A twinkle over each thing that can be used; its name shows when the player is next to it.
    this.marks.clear();
    for (const thing of map.things ?? []) {
      const x = (thing.area.x + thing.area.w / 2) * TILE, y = thing.area.y * TILE + 4;
      const star = this.add.text(x, y, '✦', { fontSize: '16px', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(-4);
      this.tweens.add({ targets: star, alpha: 0.25, scale: 0.7, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const label = this.add.text(x, y - 12, thing.name, {
        fontFamily: 'Cinzel, serif', fontSize: '11px', fontStyle: '700', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
      }).setOrigin(0.5, 1).setDepth(OVERLAY_DEPTH - 1).setVisible(false);
      this.marks.set(thing.id, label);
      this.doors.push(star, label);
    }
  }

  // Resolves once the map's painting is in (or failed to load: the map then shows without it).
  private loadMap(id: string) {
    const key = mapKey(id);
    if (this.textures.exists(key)) return Promise.resolve();
    return new Promise<void>(resolve => {
      const done = () => { this.load.off(`filecomplete-image-${key}`, done).off(Phaser.Loader.Events.FILE_LOAD_ERROR, failed); resolve(); };
      const failed = (file: Phaser.Loader.File) => { if (file.key === key) done(); };
      this.load.on(`filecomplete-image-${key}`, done).on(Phaser.Loader.Events.FILE_LOAD_ERROR, failed);
      this.load.image(key, mapImage(id));
      if (!this.load.isLoading()) this.load.start();
    });
  }

  // The rooms behind the doors start loading as soon as the player is on a map, so walking through one
  // rarely waits.
  private prefetch(map: TavernMap) {
    for (const { to } of map.portals) if (!this.textures.exists(mapKey(to.map))) this.load.image(mapKey(to.map), mapImage(to.map));
    if (!this.load.isLoading()) this.load.start();
  }

  // Fades out (unless nothing is on screen yet), waits for the map's painting and fades the map in. A
  // newer trip started meanwhile wins.
  private goTo(id: string) {
    this.going = id;
    this.tapped = null;
    const camera = this.cameras.main, fading = this.here !== '';
    if (fading) camera.fadeOut(FADE.ms, FADE.red, FADE.green, FADE.blue);
    void Promise.all([this.loadMap(id), fading && new Promise(resolve => this.time.delayedCall(FADE.ms, resolve))]).then(() => {
      if (this.going !== id) return;
      this.going = '';
      this.showMap(id);
      camera.fadeIn(FADE.ms * 1.5, FADE.red, FADE.green, FADE.blue);
    });
  }

  private showMap(id: string) {
    const map = maps[id], key = mapKey(id);
    this.here = id;
    this.background.setVisible(this.textures.exists(key));
    if (this.textures.exists(key)) this.background.setTexture(key);
    this.cameras.main.setBounds(0, 0, map.width * TILE, map.height * TILE);
    this.drawDoors(map);
    this.clearTarget();
    for (const [sessionId, avatar] of this.avatars) {
      const at = sessionId === this.room.sessionId ? this.pos : this.travelers.get(sessionId);
      avatar.resize(scaleOf(id));
      if (at?.map === id) avatar.place(at.x, at.y, isDir(at.dir) ? at.dir : 'down', seatAt(at));
      else avatar.hide();
    }
    const me = this.avatars.get(this.room.sessionId);
    if (me) this.cameras.main.centerOn(me.root.x, me.root.y);
    this.fitZoom();
    this.showArea();
    this.prefetch(map);
    this.hooks.onMap(id);
    this.dimLights();
  }

  // What the page says the screens show (the page hears it from the room, also before the map is up).
  setScreening(value: Screening | null) {
    this.screening = value;
    if (this.dim) this.dimLights();
  }

  // With something on a screen in the room on screen, the lights go down.
  private dimLights() {
    const screen = maps[this.here]?.things?.some(thing => thing.picture);
    this.tweens.killTweensOf(this.dim);
    this.tweens.add({ targets: this.dim, alpha: screen && this.screening ? 0.5 : 0, duration: 900 });
  }

  // The members on this map within reach of a call, a few times a second; told when anything changes.
  private findNearby(time: number) {
    if (time < this.nearbyAt) return;
    this.nearbyAt = time + 250;
    const nearby: Nearby[] = [], me = this.pos;
    if (me && !this.going) {
      for (const [sessionId, other] of this.travelers) {
        const distance = Math.hypot(other.x - me.x, other.y - me.y);
        if (sessionId === this.room.sessionId || other.map !== me.map || distance > HANG_UP_RADIUS) continue;
        nearby.push({ sessionId, name: other.name, emblem: other.emblem, distance: Math.round(distance * 10) / 10, mic: other.mic, cam: other.cam });
      }
    }
    const key = JSON.stringify(nearby);
    if (key === this.nearbyKey) return;
    this.nearbyKey = key;
    this.hooks.onNearby(nearby);
  }

  // Where the picture of the screen on this map sits on the page, told whenever it moves.
  private placeScreen() {
    const picture = this.going ? undefined : maps[this.here]?.things?.find(thing => thing.picture)?.picture;
    const camera = this.cameras.main, view = camera.worldView;
    const box = picture && {
      left: (picture.x * TILE - view.x) * camera.zoom, top: (picture.y * TILE - view.y) * camera.zoom,
      width: picture.w * TILE * camera.zoom, height: picture.h * TILE * camera.zoom,
    };
    const key = box ? [box.left, box.top, box.width, box.height].map(Math.round).join() : '';
    if (key === this.screenBox) return;
    this.screenBox = key;
    this.hooks.onScreen(box || null);
  }

  private listen() {
    const $ = Callbacks.get(this.room);
    // The callbacks don't know the server's schema classes; entries are travelers keyed by session id.
    $.onAdd('travelers', (value, key) => {
      const traveler = value as TravelerState, sessionId = String(key);
      const mine = sessionId === this.room.sessionId;
      const avatar = new Avatar(this, this.sheetOf(traveler, mine), traveler, mine, this.hooks.tints, scaleOf(this.here || traveler.map));
      this.avatars.get(sessionId)?.destroy();
      this.avatars.set(sessionId, avatar);
      this.travelers.set(sessionId, traveler);
      if (traveler.map !== this.here) avatar.hide();
      else avatar.place(traveler.x, traveler.y, isDir(traveler.dir) ? traveler.dir : 'down', seatAt(traveler));
      if (mine) {
        this.pos = { map: traveler.map, x: traveler.x, y: traveler.y, dir: isDir(traveler.dir) ? traveler.dir : 'up' };
        this.cameras.main.startFollow(avatar.root, false, 0.12, 0.12);
        this.goTo(traveler.map);
      }
      avatar.setMedia(traveler.name, traveler.mic, traveler.cam);
      $.onChange(traveler, () => {
        avatar.setMedia(traveler.name, traveler.mic, traveler.cam);
        if (mine) this.reconcile(traveler);
        else this.follow(avatar, traveler);
      });
      this.hooks.onCount(this.avatars.size);
    });
    $.onRemove('travelers', (_value, key) => {
      this.avatars.get(String(key))?.destroy();
      this.avatars.delete(String(key));
      this.travelers.delete(String(key));
      this.hooks.onCount(this.avatars.size);
    });
  }

  // Another member walks around this map, out through one of its doors or in through one.
  private follow(avatar: Avatar, traveler: TravelerState) {
    const dir = isDir(traveler.dir) ? traveler.dir : 'down';
    if (traveler.map !== this.here) avatar.vanish();
    else if (!avatar.shown) avatar.jump(traveler.x, traveler.y, dir, seatAt(traveler));
    else avatar.moveTo(traveler.x, traveler.y, dir, seatAt(traveler), traveler.run);
  }

  // Replays the steps the server has not confirmed yet on top of its confirmed position. Usually that
  // lands where the avatar already is; when it doesn't (a step refused), the avatar is put right.
  private reconcile(server: TravelerState) {
    this.pending = this.pending.filter(item => item.seq > server.seq);
    let at: Located = { map: server.map, x: server.x, y: server.y, dir: isDir(server.dir) ? server.dir : 'down' };
    for (const item of this.pending) if (maps[at.map]) at = step(maps[at.map], at, item.dir);
    if (this.pos && at.map === this.pos.map && at.x === this.pos.x && at.y === this.pos.y) return;
    this.pos = at;
    this.path = [];
    if (at.map !== this.here || this.going) this.goTo(at.map);
    else this.avatars.get(this.room.sessionId)?.jump(at.x, at.y, at.dir, seatAt(at));
    this.showArea();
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
    for (const avatar of this.avatars.values()) avatar.sync();
    this.placeScreen();
    this.findNearby(time);
    if (!this.pos || this.going || time < this.nextStepAt) return;
    // A quick tap can start and end between two frames, so it counts even when the key is already up.
    let dir = this.held() ?? this.tapped;
    this.tapped = null;
    if (dir) this.clearTarget();
    else dir = this.path.shift() ?? null;
    if (!dir) return this.clearTarget();
    const from = this.pos, next = step(maps[from.map], from, dir), run = this.running || this.keys.shift.isDown;
    this.pending.push({ seq: ++this.seq, dir });
    this.room.send('step', { dir, seq: this.seq, run });
    this.nextStepAt = time + (run ? RUN_MS : STEP_MS);
    this.pos = next;
    const me = this.avatars.get(this.room.sessionId);
    if (next.map !== from.map) {
      // Into the doorway while the screen fades to the next map.
      me?.moveTo(from.x + DIRS[dir].x, from.y + DIRS[dir].y, dir, null);
      this.path = [];
      this.goTo(next.map);
    } else if (next.portal) {
      me?.jump(next.x, next.y, next.dir, seatAt(next));
      this.path = [];
    } else me?.moveTo(next.x, next.y, next.dir, seatAt(next), run);
    this.showArea();
  }

  gesture(gesture: Gesture) { this.room.send('gesture', { gesture }); }

  // A click or tap walks there along the paths (a tap on a roof walks to the nearest reachable spot).
  private walkTowards(pointer: Phaser.Input.Pointer) {
    if (!this.pos || this.going || pointer.getDistance() > 12) return;
    const map = maps[this.pos.map], cell = { x: Math.floor(pointer.worldX / TILE), y: Math.floor(pointer.worldY / TILE) };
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

  // The area (or the room) the player stands in, once its map is on screen.
  private showArea() {
    if (!this.pos || this.pos.map !== this.here) return this.showThing(null);
    const name = maps[this.pos.map].areaName(this.pos.x, this.pos.y);
    if (name !== this.area) { this.area = name; this.hooks.onArea(name); }
    this.showThing(maps[this.pos.map].thingAt(this.pos.x, this.pos.y));
  }

  // The thing the player is next to: its name lights up and the page offers to use it.
  private showThing(thing: Thing | null) {
    if (thing?.id === this.near?.id) return;
    if (this.near) this.marks.get(this.near.id)?.setVisible(false);
    this.near = thing;
    if (thing) this.marks.get(thing.id)?.setVisible(true);
    this.hooks.onThing(thing);
  }

  // A dart flies from the thrower to the board.
  private dart(sessionId: string) {
    const board = maps[this.here]?.things?.find(thing => thing.kind === 'dardos'), from = this.avatars.get(sessionId)?.root;
    if (!board || !from) return;
    const to = { x: (board.area.x + board.area.w / 2) * TILE + Phaser.Math.Between(-10, 10), y: (board.area.y + 1.2) * TILE + Phaser.Math.Between(-8, 8) };
    const dart = this.add.graphics({ x: from.x, y: from.y - 40 }).setDepth(OVERLAY_DEPTH - 2);
    dart.lineStyle(2, 0x5a3a1a, 1).lineBetween(-7, 0, 5, 0).fillStyle(0xb3261e, 1).fillTriangle(-9, -3, -9, 3, -5, 0).fillStyle(0xd9d9d9, 1).fillTriangle(5, -1.5, 5, 1.5, 9, 0);
    dart.setRotation(Math.atan2(to.y - dart.y, to.x - dart.x));
    this.tweens.add({
      targets: dart, x: to.x, y: to.y, duration: 380, ease: 'Quad.easeIn',
      onComplete: () => {
        this.tweens.add({ targets: dart, scale: 1.3, duration: 80, yoyo: true });
        this.tweens.add({ targets: dart, alpha: 0, delay: 1800, duration: 400, onComplete: () => dart.destroy() });
      },
    });
  }
}

// What the page around the map can do to it.
export type Tavern = { destroy(): void; setRunning(on: boolean): void; gesture(gesture: Gesture): void; setScreening(value: Screening | null): void };

export function startTavern(parent: HTMLElement, room: Room, hooks: TavernHooks): Tavern {
  const scene = new TavernScene(room, hooks);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0d0905',
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    scene,
    banner: false,
    audio: { noAudio: true },
  });
  return {
    destroy: () => game.destroy(true),
    setRunning: on => { scene.running = on; },
    gesture: gesture => scene.gesture(gesture),
    setScreening: value => scene.setScreening(value),
  };
}
