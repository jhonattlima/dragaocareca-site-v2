import Phaser from 'phaser';
import{backgroundFrameAt}from'../../taverna/shared/fountain.ts';
import type{BackgroundAnimation}from'../../taverna/shared/map.ts';
import {floatingShift} from './floating.ts';
import { galdrimFraming } from './galdrim-framing';
import {curiosityLine,inThing,nearbyCuriosity} from '../../taverna/shared/curiosities.ts';
import {costumeAtlas} from '../../taverna/shared/costumes.ts';
import {COMPANIONS,isLabCharacter,labCharacterScale,spriteDensity,spriteFeet} from '../../taverna/shared/lab.ts';
import { screenPanels } from './screen-panels';
import { boundary, facing, usable, InteractionIntent } from '../../taverna/shared/interaction.ts';
import { Callbacks, type Room } from '@colyseus/sdk';
import { FIRST_MAP, MAPS, V2_MAPS, TILE, type Thing, type Furniture } from '../../taverna/shared/map.ts';
import { compileMaps, diagonalPath, DIRS, findPath, isDir, type Move, stepDuration, smoothMoveDuration, step, STEP_MS, type Dir, type Place, type TavernMap } from '../../taverna/shared/movement.ts';
import { PROVISIONAL_SHEET, SHEETS } from '../../taverna/shared/sprites.ts';
import type { ChatKind, ChatLine } from '../../taverna/shared/chat.ts';
import type { Screening } from '../../taverna/shared/cinema.ts';
import { HANG_UP_RADIUS } from '../../taverna/shared/calls.ts';
import { GESTURE_KEYS, GESTURES, type Gesture, type GestureEvent } from '../../taverna/shared/gestures.ts';

// The Taverna in the browser: the painting of the map the player is on, the avatars of the members on
// that map, and the player's own avatar moved at once by the same rules the server applies
// (taverna/shared/movement.ts). When the server's answer disagrees (a refused step), the avatar goes back
// to where the server says. A door to another map fades the screen out and the next map in.


const center = (cell: number) => cell * TILE + TILE / 2;
const mapKey = (id: string) => `mapa-${id}`;
const seatAt = (at: {map:string;x:number;y:number;seatId?:string;dir?:string}) => at.seatId && isDir(at.dir) ? at.dir : null;

// The fade between maps goes through the page's dark brown.
const FADE = { ms: 200, red: 13, green: 9, blue: 5 };

export type TravelerState = { memberId: string; name: string; species: string; className: string; emblem: string; level: number; map: string; x: number; y: number; dir: string; seatId:string; characterSheet:string; previewSheet:string; seq: number; run: boolean; mic: boolean; cam: boolean };
// Another member near enough for a call (taverna/shared/calls.ts), `distance` cells away.
export type OnlinePerson = {sessionId:string;name:string;map:string};
export type Nearby = { sessionId: string; name: string; emblem: string; distance: number; mic: boolean; cam: boolean };
type Located = Place & { map: string };
export type TavernHooks = {
  v2?: boolean;
  tints: Record<string, string>; // emblem key → color, from the character sheet
  onHint(message:string):void;
  onPreview?(sheet:string):void;
  onArea(name: string): void;
  onCount(count: number): void;
  onRoster?(people:OnlinePerson[]):void;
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
const HIP:Record<Dir,number>={down:68,up:72,left:68,right:68};
const SIT: Partial<Record<Dir, { frame: string; drop: number }>> = {left:{frame:'sentado-frente',drop:12},right:{frame:'sentado-frente',drop:12}, down: { frame: 'sentado-frente', drop: 12 }, up: { frame: 'sentado-costas', drop: 6 } };
const SHEETS_PATH = '/taverna/sprites';
// The rooms, their furniture and the HD characters download as WebP (scripts/taverna-hd/webp.mjs makes
// them from the PNG originals, same pixel size).
const webp = (src: string) => /^\/taverna\/(r0[3-9]\/.*|sprites\/.*-r18)\.png$/.test(src) ? src.replace(/\.png$/, '.webp') : src;
const atlas = (name: string): [string, string] => name==='opicutim-invisivel'?atlas('provisorio'):[webp(`${SHEETS_PATH}/${costumeAtlas(name)}.png`), `${SHEETS_PATH}/${costumeAtlas(name)}.json`];
// Avatars stand a little below the middle of their cell, so the feet look planted on it.
const spot = (x: number, y: number) => ({ x: center(x), y: y * TILE + TILE * 0.7 });
// The canvas is drawn with the screen's real pixels; CSS pixels are multiplied by this.
const DPR = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
// Balloons and gestures float above every avatar.
const OVERLAY_DEPTH = 100_000;
// Dancing faces each side in turn.
const DANCE: Dir[] = ['down', 'right', 'up', 'left', 'down', 'left', 'up', 'right', 'down'];
const BUBBLE = { width: 300, font: 'Crimson Pro, Georgia, serif' };
const BUBBLE_ICONS: Record<ChatKind, string> = { fala: '', dado: '🎲 ', dardo: '🎯 ', carinho: '👁️ ' };

// A balloon whose tip points down at `bottom`: what a member says, or a statue's plaque. The text keeps the
// same size on screen whatever the zoom.
function balloon(scene: Phaser.Scene, text: string, fill: number, bottom: number) {
  const words = scene.add.text(0, 0, text, {
    fontFamily: BUBBLE.font, fontSize: `${Math.round(16.5 * DPR() / scene.cameras.main.zoom)}px`, color: '#2a1a0c', align: 'center', resolution: 1,
    wordWrap: { width: Math.max(80,Math.min(BUBBLE.width,scene.scale.width/DPR()-40)*DPR()/scene.cameras.main.zoom), useAdvancedWrap: true },
  }).setOrigin(0.5, 1);
  const width = words.width + 18, height = words.height + 10;
  words.setY(bottom - 5);
  const frame = scene.add.graphics()
    .fillStyle(fill, 0.97).lineStyle(1.5, 0x7a5326, 0.9)
    .fillRoundedRect(-width / 2, bottom - height, width, height, 8).strokeRoundedRect(-width / 2, bottom - height, width, height, 8)
    .fillTriangle(-6, bottom - 1, 6, bottom - 1, 0, bottom + 7).lineBetween(-6, bottom, 0, bottom + 7).lineBetween(6, bottom, 0, bottom + 7);
  return scene.add.container(0, 0, [frame, words]).setScale(0.6).setAlpha(0);
}

// It pops in and fades after a few seconds (longer for longer lines).
function fitFloating(scene:Phaser.Scene,item:Phaser.GameObjects.Container|Phaser.GameObjects.Text){
  const camera=scene.cameras.main;
  const shift=floatingShift(item.getBounds(),camera.worldView,12*DPR()/camera.zoom);
  item.x+=shift.x;item.y+=shift.y;
}

function popBalloon(scene: Phaser.Scene, bubble: Phaser.GameObjects.Container, text: string, gone: () => void) {
  scene.tweens.add({ targets: bubble, scale: 1, alpha: 1, duration: 140, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: bubble, alpha: 0, delay: Math.min(10_000, 3500 + text.length * 60), duration: 400,
    onComplete: () => { bubble.destroy(); gone(); },
  });
}

// A pet walking after its owner. It keeps to the trail the owner leaves, a little behind; when the owner
// stops it comes to the owner's side and sits, in sight, and it lies down when the owner sits. Only drawn on screen: the server does not know about it.
const PET = { gap: TILE * 0.9, sit: 1200, lie: 900, speed: TILE * 10 / 1000 };
class Companion {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private trail: { x: number; y: number }[] = [];
  private dir: Dir = 'down';
  private pose = '';
  private quiet = 0; // ms standing still
  private target = { x: 0, y: 0 };
  private aside = { x: 0, y: 0 }; // from the trail to the owner's side, once the owner stops
  private beside = false;
  private scale = 1;

  constructor(private readonly scene: Phaser.Scene, readonly sheet: string, owner: Phaser.GameObjects.Container, dir: Dir) {
    this.shadow = scene.add.graphics().fillStyle(0x000000, 0.25).fillEllipse(0, 0, 70, 20);
    this.body = scene.add.sprite(0, 2, sheet, 'frente-parado').setOrigin(0.5, spriteFeet(sheet));
    this.root = scene.add.container(owner.x, owner.y, [this.shadow, this.body]);
    this.reset(owner, dir);
  }

  resize(mapScale: number) {
    const scale = mapScale * labCharacterScale(this.sheet);
    this.scale = scale;
    this.body.setScale(scale / spriteDensity(this.sheet));
    this.shadow.setScale(scale);
  }

  // Right behind the owner: on arriving, and after the owner jumps (a door, a teleport).
  private reset(owner: Phaser.GameObjects.Container, dir: Dir) {
    const behind = { x: owner.x - DIRS[dir].x * PET.gap, y: owner.y - DIRS[dir].y * PET.gap };
    this.trail = [behind, { x: owner.x, y: owner.y }];
    this.dir = dir;
    this.root.setPosition(behind.x, behind.y).setDepth(behind.y);
    this.target = behind;
    this.aside = { x: 0, y: 0 };
    this.beside = false;
    this.show('parado');
  }

  follow(owner: Phaser.GameObjects.Container, ownerScale: number, dir: Dir, seated: boolean, delta: number) {
    this.root.setVisible(owner.visible).setAlpha(owner.alpha);
    const last = this.trail[this.trail.length - 1];
    const moved = Math.hypot(owner.x - last.x, owner.y - last.y);
    if (!seated && moved > TILE * 3) return this.reset(owner, dir);
    if (!seated && moved > 1) this.trail.push({ x: owner.x, y: owner.y });
    // The point PET.gap behind the owner, along the trail.
    let left = PET.gap, target = this.trail[this.trail.length - 1];
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i], b = this.trail[i - 1], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d >= left) { target = { x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d }; this.trail.splice(0, i - 1); break; }
      left -= d; target = b;
    }
    if (Math.hypot(target.x - this.target.x, target.y - this.target.y) > 0.05) { this.aside = { x: 0, y: 0 }; this.beside = false; }
    else if (!seated && this.quiet > 300 && !this.beside) {
      // Half the owner's width and half its own apart, on the side it already is.
      const reach = 24 * ownerScale + 36 * this.scale + 2, side = this.root.x < owner.x ? -1 : 1;
      this.aside = { x: owner.x + side * reach - target.x, y: owner.y + 2 - target.y };
      this.beside = true;
    }
    this.target = target;
    const dx = target.x + this.aside.x - this.root.x, dy = target.y + this.aside.y - this.root.y, distance = Math.hypot(dx, dy);
    if (distance > 0.05) {
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.quiet = 0;
      const k = Math.min(1, PET.speed * delta / distance);
      this.root.setPosition(this.root.x + dx * k, this.root.y + dy * k).setDepth(this.root.y + dy * k);
      return this.show('andar');
    }
    this.quiet += delta;
    if (this.quiet > (seated ? PET.lie : PET.sit)) {
      if (this.beside) this.dir = 'down';
      this.show(seated ? 'deitar' : 'sentar');
    }
    else if (this.pose.startsWith('andar')) this.show('parado');
  }

  private show(action: string) {
    const side = SIDES[this.dir], key = `${action}-${side}`;
    if (this.pose === key) return;
    this.pose = key;
    const anim = `${this.sheet}:${key}`;
    if (this.scene.anims.exists(anim)) this.body.play(anim, true);
    else this.body.stop().setFrame(this.body.texture.has(`${side}-${action}-2`) ? `${side}-${action}-2` : `${side}-parado`);
  }

  destroy() { this.root.destroy(); }
}

// One member on the map: their character walking (or sitting, stopped on a seat), a ring in their
// emblem's color at the feet (gold around the player's own) and their name above.
class Avatar {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Sprite;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly overlay: Phaser.GameObjects.Container; // follows the avatar, above everyone
  private bubble?: Phaser.GameObjects.Container;
  private emotes=new Set<Phaser.GameObjects.Text>();
  private acting?: Phaser.Time.TimerEvent; // a gesture moving the body
  private downed = false; // knocked out: stays on the floor until the next gesture or step
  private dancing = false; // keeps dancing until the next gesture or step (talking does not stop it)
  private dir: Dir = 'down';
  private seat: Dir | null = null; // the way the seat it stands on faces
  private scale = 1;
  private mapScale=1;
  private explicitSeat = false;
  private walk?: Phaser.Tweens.Tween;
  private rest?: Phaser.Time.TimerEvent;
  private gone = false; // off the map on screen, or on the way out through a door
  private species='';
  private media = '';
  private labelSize = 0;
  private framed?: { sheet: string; frame: string; scale: number };
  private pet?: Companion;

  constructor(private readonly scene: Phaser.Scene, private sheet: string, traveler: TravelerState, mine: boolean, tints: Record<string, string>, scale: number) {
    this.species=traveler.species;
    const emblem = colorOf(tints[traveler.emblem], 0xe9c06a);
    this.ground = scene.add.graphics().fillStyle(0x000000, 0.3).fillEllipse(0, 0, 40, 14).lineStyle(2, emblem, 0.9).strokeEllipse(0, 0, 40, 14);
    if (mine) this.ground.lineStyle(2, 0xf2c14e, 0.95).strokeEllipse(0, 0, 52, 20);
    this.body = scene.add.sprite(0, 2, sheet, 'frente-parado').setOrigin(0.5, spriteFeet(sheet));
    if (traveler.species === 'Fantasma') this.body.setAlpha(0.65);
    this.label = scene.add.text(0, 0, traveler.name, {
      fontFamily: 'Cinzel, serif', fontSize: '11px', fontStyle: '700', color: mine ? '#ffe3a6' : '#fff6e0',
      stroke: '#1a0f07', strokeThickness: 3, resolution: 1,
    }).setOrigin(0.5, 1);
    const at = spot(traveler.x, traveler.y);
    this.root = scene.add.container(at.x, at.y, [this.ground, this.body, this.label]).setDepth(at.y);
    this.overlay = scene.add.container(at.x, at.y).setDepth(OVERLAY_DEPTH);
    this.dir = isDir(traveler.dir) ? traveler.dir : 'down';
    this.resize(scale);
  }

  // The size characters are drawn at on the map on screen. The ring stays big enough to see outside.
  resize(mapScale: number) {
    this.mapScale=mapScale;
    const scale=mapScale*labCharacterScale(this.sheet,this.species);
    this.scale = scale;
    this.ground.setScale(Math.max(scale, 0.65));
    this.label.setY(-SHEET.head * scale - 4);
    this.pet?.resize(mapScale);
    this.stand();
  }

  // The pet that comes with the character (none for most).
  companion(sheet: string | null) {
    if ((this.pet?.sheet ?? null) === sheet) return;
    this.pet?.destroy();
    this.pet = sheet ? new Companion(this.scene, sheet, this.root, this.dir) : undefined;
    this.pet?.resize(this.mapScale);
  }

  poseSeat(seat:NonNullable<TavernMap['seats']>[number],dir:Dir) {
    const changed=!this.explicitSeat || this.seat!==dir;
    this.explicitSeat=true;this.walk?.stop();this.rest?.remove();this.seat=dir;this.dir=dir;if(changed)this.stand();
    this.root.setPosition(seat.anchor.x*TILE,seat.anchor.y*TILE+(92-HIP[dir]-(SIT[dir]?.drop??0))*this.scale-2);
    this.root.setDepth(seat.depth??seat.anchor.y*TILE);
  }

  leaveSeat(x:number,y:number,dir:Dir) {
    if(!this.explicitSeat)return;
    this.explicitSeat=false;this.seat=null;this.dir=dir;this.stand();
    const at=spot(x,y);this.root.setPosition(at.x,at.y).setDepth(at.y);
  }

  face(dir: Dir) {
    this.dir = dir;
    this.stand();
  }

  get spriteSheet(){return this.sheet;}
  changeSheet(sheet:string) {
    if(this.sheet===sheet)return;
    this.still();this.sheet=sheet;this.body.stop().setTexture(sheet,'frente-parado');this.resize(this.mapScale);
  }
  // A complete profile is available in the experimental Galdrim, with legacy fallback retained.
  private stand() {
    const profile=this.seat==='left'?'sentado-esquerda':this.seat==='right'?'sentado-direita':null;
    const sit=this.seat && SIT[this.seat];
    this.body.setAngle(0).setOrigin(.5,spriteFeet(this.sheet)).setFlipX(this.seat==='left' && !this.body.texture.has('sentado-esquerda'));
    if(sit){this.body.stop().setFrame(profile && this.body.texture.has(profile)?profile:sit.frame).setY(2+sit.drop*this.scale);}
    else if(this.body.texture.has(`${SIDES[this.dir]}-parado-2`))this.body.play(`${this.sheet}:parado-${SIDES[this.dir]}`,true).setY(2);
    else this.body.stop().setFrame(`${SIDES[this.dir]}-parado`).setY(2);
    this.frameBody();
  }

  // Running plays the same stride faster.
  private stride(pace = STEP_MS) {
    this.body.play(`${this.sheet}:andar-${SIDES[this.dir]}`, true).setY(2);
    this.body.anims.timeScale = STEP_MS/pace;
  }

  // Ordinary walking, running and same-map reconciliation always interpolate, including delayed snapshots.
  // The walk keeps going while steps keep coming and settles a step after the last one, sitting down
  // when it ends on a seat. Running kicks up a little dust.
  moveTo(x: number, y: number, dir: Dir, seat: Dir | null, run = false, pace = STEP_MS) {
    const to = spot(x, y);
    const cells = (Math.abs(to.x - this.root.x) + Math.abs(to.y - this.root.y)) / TILE;
    // A change that is not a move (the microphone, say) leaves a gesture, or a fall, as it is.
    if (cells < 0.01 && dir === this.dir && seat === this.seat && !this.walk?.isPlaying()) return;
    this.rest?.remove();
    this.walk?.stop();
    this.still();
    this.seat = seat;
    if (cells < 0.01) return this.face(dir);
    this.dir = dir;
    this.stride(pace);
    if (run) this.puff();
    this.walk = this.scene.tweens.add({
      targets: this.root, x: to.x, y: to.y, duration: smoothMoveDuration(cells,pace), ease: 'Linear',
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
  vanish(pace=STEP_MS) {
    if (this.gone) return;
    this.gone = true;
    this.rest?.remove();
    this.walk?.stop();
    this.seat = null;
    this.stride(pace);
    this.walk = this.scene.tweens.add({
      targets: this.root, x: this.root.x + DIRS[this.dir].x * TILE, y: this.root.y + DIRS[this.dir].y * TILE, alpha: 0, duration: pace * 2,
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

  private frameBody() {
    const sheet = this.sheet, frame = this.body.frame.name, scale = this.scale / spriteDensity(sheet);
    if (this.framed?.sheet === sheet && this.framed.frame === frame && this.framed.scale === scale) return;
    const [width, height, offset] = galdrimFraming(sheet, frame);
    this.body.setScale(scale * width, scale * height).setX(offset * scale);
    this.framed = { sheet, frame, scale };
  }

  // What floats above the avatar goes where it is, every frame.
  sync() {
    this.frameBody();
    this.body.setVisible(this.sheet!=='opicutim-invisivel');this.ground.setVisible(this.sheet!=='opicutim-invisivel');
    const size=Math.round(12*DPR()/this.scene.cameras.main.zoom);
    if(size!==this.labelSize){this.labelSize=size;this.label.setFontSize(size).setStroke('#1a0f07',Math.max(2,size/5));}
    this.overlay.setPosition(this.root.x, this.root.y).setVisible(this.root.visible).setAlpha(this.root.alpha);
    this.pet?.follow(this.root, this.scale, this.dir, this.seat !== null, this.scene.game.loop.delta);
    if(this.bubble){this.bubble.setPosition(0,0);fitFloating(this.scene,this.bubble);}
    for(const emoji of this.emotes){emoji.x=0;fitFloating(this.scene,emoji);}
  }

  // A balloon over the head with what the member said, for a few seconds (longer for longer lines).
  say(text: string, kind: ChatKind) {
    const talking=`${SIDES[this.dir]}-falar-1`;
    if(kind==='fala'&&!this.downed&&!this.dancing&&!this.walk?.isPlaying()&&!this.seat&&!this.gone&&this.body.texture.has(talking)){
      this.still();this.body.stop().setFrame(talking);this.acting=this.scene.time.delayedCall(1700,()=>this.still());
    }
    this.bubble?.destroy();
    const bubble = this.bubble = balloon(this.scene, `${BUBBLE_ICONS[kind]}${text}`, kind === 'fala' ? 0xfff6e0 : 0xf6e2b0, -SHEET.head * this.scale - 22);
    this.overlay.add(bubble);
    popBalloon(this.scene, bubble, text, () => { if (this.bubble === bubble) this.bubble = undefined; });
  }

  // The emoji floats up from just above the name. Standing still, the body joins in: waving raises the hand (when
  // the sheet has the pose), dancing turns to each side with little hops, the others hop or jump.
  gesture(gesture: Gesture) {
    const emoji = this.scene.add.text(0, this.label.y - this.label.height - 2, GESTURES[gesture].emoji, { fontSize: `${Math.round(36*DPR()/this.scene.cameras.main.zoom)}px`, resolution: 1, padding:{left:8,right:8,top:10,bottom:10} }).setOrigin(0.5, 1).setScale(0.3);
    this.emotes.add(emoji);
    this.overlay.add(emoji);
    this.scene.tweens.add({ targets: emoji, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: emoji, y: emoji.y - 34, alpha: 0, delay: 900, duration: 900, ease: 'Quad.easeIn', onComplete: () => {this.emotes.delete(emoji);emoji.destroy();} });
    if (this.sheet==='opicutim-invisivel'||this.walk?.isPlaying() || this.gone) return;
    this.still();
    const base = this.body.y, hop = (height: number, times: number, ms = 150) =>
      this.scene.tweens.add({ targets: this.body, y: base - height * this.scale, duration: ms, yoyo: true, repeat: times < 0 ? -1 : times - 1, ease: 'Quad.easeOut' });
    if (this.seat) { hop(3, 2); return; }
    const side=SIDES[this.dir],key=`${this.sheet}:gesto-${gesture}-${side}`;
    if(gesture==='nocaute') {
      // Falls once and stays down; the next gesture or step gets the character up.
      const fall=`${this.sheet}:queda-${side}`;
      if(this.scene.anims.exists(fall))this.body.play(fall);
      else this.scene.tweens.add({targets:this.body,angle:this.dir==='left'?-90:90,duration:260,ease:'Quad.easeIn'});
      this.downed=true;return;
    }
    if(this.scene.anims.exists(key)) {
      this.body.play(key);
      if(gesture==='bravo')this.scene.tweens.add({targets:this.body,angle:4,duration:85,yoyo:true,repeat:7});
      if(gesture==='rir')hop(2,5,130);
      this.acting=this.scene.time.delayedCall(1800,()=>this.still());
    } else if (gesture==='acenar' && this.scene.anims.exists(`${this.sheet}:acenar`)) {
      this.body.play(`${this.sheet}:acenar`);this.acting=this.scene.time.delayedCall(1500,()=>this.still());
    } else if(gesture==='dancar') {
      // Dances on until the next gesture or step.
      let turn=0;hop(4,-1,140);
      this.scene.tweens.add({targets:this.body,angle:7,duration:180,yoyo:true,repeat:-1});
      this.acting=this.scene.time.addEvent({delay:170,loop:true,callback:()=>{
        const direction=SIDES[DANCE[turn%DANCE.length]],frame=`${direction}-andar-${turn%4+1}`;
        this.body.stop().setFrame(this.body.texture.has(frame)?frame:`${direction}-${turn%2?'passo-1':'passo-2'}`);
        turn++;
      }});
      this.dancing=true;
    } else if(gesture==='bravo') {
      this.scene.tweens.add({targets:this.body,angle:4,duration:85,yoyo:true,repeat:7});
      this.acting=this.scene.time.delayedCall(1500,()=>this.still());
    } else if(gesture==='susto')hop(14,1,120);
    else if(gesture!=='pensar')hop(6,2);
  }

  // Back to standing (or sitting) after a gesture.
  private still() {
    if (!this.acting && !this.downed && !this.dancing && !this.scene.tweens.isTweening(this.body)) return;
    this.downed = false;
    this.dancing = false;
    this.acting?.remove();
    this.acting = undefined;
    this.scene.tweens.killTweensOf(this.body);
    this.stand();
  }

  destroy() { this.rest?.remove(); this.walk?.stop(); this.acting?.remove(); this.pet?.destroy(); this.root.destroy(); this.overlay.destroy(); }
}

class TavernScene extends Phaser.Scene {
  private get definitions(){return this.hooks.v2 ? V2_MAPS : MAPS;}
  private maps:ReturnType<typeof compileMaps>;
  private imageOf(id:string){return webp(this.definitions[id]?.painting?.src ?? `/taverna/mapas/${id}.webp`);}
  // The images a room needs on screen: its painting and its furniture.
  private filesOf(id:string):[string,string][]{
    const map=this.definitions[id];if(!map)return [];
    return [[mapKey(id),this.imageOf(id)],...[...new Set([...(map.decoration??[]),...(map.furniture??[]),...(map.backgroundAnimations??[])].map(d=>d.src).concat((map.backgroundAnimations??[]).flatMap(d=>d.underlaySrc?[d.underlaySrc]:[])))].map(src=>[`decoration:${src}`,webp(src)] as [string,string])];
  }
  private avatars = new Map<string, Avatar>();
  private travelers = new Map<string, TravelerState>();
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'shift', Phaser.Input.Keyboard.Key>;
  controlsPaused=false;
  running = false; // the run button, for phones; Shift runs while held
  private stick: Move | null = null; // the on-screen thumbstick, while held
  private stickRun = false;
  private pos: Located | null = null; // the player's own place, predicted ahead of the server
  private here = ''; // the map on screen
  private going = ''; // the map the screen is fading to, while it does
  private background!: Phaser.GameObjects.Image;
  private projectionPanels:Phaser.GameObjects.Image[]=[];
  private doors: Phaser.GameObjects.GameObject[] = [];
  private intent = new InteractionIntent();
  private focusedObject:string|null=null;
  private approaching:string|null=null;
  private screenText:{text:Phaser.GameObjects.Text;px:number}[]=[];
  private focusedSeat:string|null=null;
  private outline?:Phaser.GameObjects.Graphics;
  private outlineKey='';
  private plaqueBubble?:Phaser.GameObjects.Container;
  private plaqueAnchor?:{x:number;y:number};
  private rosterKey='';
  private curiosityAt=0;
  private seated='';

  private travelling = false;
  private travelTimeout?: Phaser.Time.TimerEvent;
  private furniture: Phaser.GameObjects.Image[] = [];
  // Furniture drawn from a strip of frames (the portals' light, the bebeholder), and when each
  // bebeholder last got a cuddle (scene time).
  private backgroundAnimated:{image:Phaser.GameObjects.Image;definition:BackgroundAnimation;frame:number}[]=[];
  private animated: { image: Phaser.GameObjects.Image; item: Furniture; frame: number }[] = [];
  private cuddled = new Map<string, number>();
  private marks = new Map<string, Phaser.GameObjects.Text>(); // the names over the things, shown up close
  private near: Thing | null = null;
  private dim!: Phaser.GameObjects.Graphics; // the lights going down in the cinema
  private screening: Screening | null = null;
  private screenBox = '';
  private nearbyAt = 0;
  private nearbyKey = '';
  private seq = 0;
  private tapped: Dir | null = null;
  private pending: { seq: number; dir: Dir; side: Dir | null }[] = [];
  private path: Move[] = [];
  private nextStepAt = 0;
  private recent: { x: number; y: number }[] = []; // the last steps of the walk, to settle the facing when it ends
  private area = '';
  private target?: Phaser.GameObjects.Graphics;

  constructor(private readonly room: Room, private readonly hooks: TavernHooks) { super('taverna'); this.maps=compileMaps(this.definitions); }

  // Newcomers arrive on the first map; each room (painting and furniture) loads when it is next door,
  // and each member's character when someone wearing it is around.
  preload() {
    for (const [key, src] of this.filesOf(FIRST_MAP)) this.load.image(key, src);
    for (const name of this.sheets()) this.load.atlas(name, ...atlas(name));
  }

  create() {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.background = this.add.image(0, 0, mapKey(FIRST_MAP)).setOrigin(0).setDepth(-10).setVisible(false);
    this.dim = this.add.graphics().setDepth(-9).setAlpha(0);
    this.makeWalks();
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);
    // No key capture: the rest of the page (the help balloon, for one) still gets W, A, S, D and the arrows.
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', w: 'W', a: 'A', s: 'S', d: 'D', shift: 'SHIFT' }, false) as typeof this.keys;
    keyboard.on('keydown', (event: KeyboardEvent) => {
      if(this.controlsPaused)return;
      if ((event.code==='Space'||event.code==='KeyE') && !typing() && !document.querySelector('.taverna-dialog,dialog[open]')) {
        event.preventDefault(); if(event.repeat)return;
        if(this.seated){this.clearSelection();this.room.send('seat',{id:null});return;}
        if(this.near){const thing=this.near;this.clearSelection();this.hooks.onUse(thing);}
        return;
      }
      const gesture = GESTURE_KEYS[Number(event.code.match(/^(?:Digit|Numpad)([1-8])$/)?.[1]) - 1];
      if (gesture && !typing() && !event.repeat) return this.gesture(gesture);
      const dir = KEY_DIRS[event.code];
      if (!dir || typing() || document.querySelector('.taverna-dialog,dialog[open]')) return;
      this.cancelPointer();
      if (event.code.startsWith('Arrow')) event.preventDefault();
      if (!event.repeat) this.tapped = dir;
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.walkTowards(pointer));
    this.listen();
    // Lines said and gestures made on the map on screen show over the member's head.
    this.room.onMessage('portal-light',(event:{map:string;x:number;y:number})=>{
      if(event.map!==this.here)return;
      const light=this.add.circle(center(event.x),center(event.y)-35,50,0x6cecff,.65).setDepth(OVERLAY_DEPTH-2).setBlendMode(Phaser.BlendModes.ADD);
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.tweens.add({targets:light,alpha:0,scale:reduced?1:3,duration:650,onComplete:()=>light.destroy()});
    });
    this.room.onMessage('cuddle',(event:{thing?:string;happy?:boolean})=>{if(typeof event?.thing==='string'&&event.happy)this.cuddle(event.thing);});
    this.room.onMessage('teleport-result',(event:{ok:boolean;map?:string;x?:number;y?:number})=>{
      this.travelling=false;this.travelTimeout?.remove();this.path=[];this.pending=[];this.tapped=null;this.clearTarget();
      if(event.ok && event.map && typeof event.x==='number' && typeof event.y==='number') {
        this.pos={map:event.map,x:event.x,y:event.y,dir:'down'};
        this.hooks.onNearby([]);this.goTo(event.map);
      }
    });
    this.room.onMessage('chat', (line: ChatLine) => {
      if (line.map !== this.here) return;
      if (line.kind === 'dardo') this.dart(line.sessionId);
      if(line.kind==='carinho') {
        const thing=this.maps[this.here]?.things?.find(t=>t.id===(line.thingId??'bebeholder'));
        if(thing)this.objectSpeech(thing,'👁️: '+line.text.replace(/^fez carinho no Bebeholder: /,''));
      } else this.avatars.get(line.sessionId)?.say(line.text, line.kind);
    });
    this.room.onMessage('gesture', (event: GestureEvent) => { if (event.map === this.here) this.avatars.get(event.sessionId)?.gesture(event.gesture); });
  }

  // Walking cycles through a step with one leg, standing, a step with the other and standing again: two
  // poses per step.
  private makeWalks() {
    for (const sheet of this.sheets()) {
      if(this.anims.exists(`${sheet}:andar-frente`))continue;
      if (!this.textures.exists(sheet)) continue;
      for (const side of Object.values(SIDES)) {
        this.anims.create({
          key: `${sheet}:andar-${side}`, repeat: -1, frameRate: 2000 / 160,
          frames: (this.textures.get(sheet).has(`${side}-andar-4`)?['andar-1','andar-2','andar-3','andar-4']:['passo-1','parado','passo-2','parado']).map(pose=>({key:sheet,frame:`${side}-${pose}`})),
        });
      }
      const texture=this.textures.get(sheet);
      for(const side of Object.values(SIDES))if(texture.has(`${side}-parado-2`)){
        this.anims.create({key:`${sheet}:parado-${side}`,repeat:-1,frameRate:2,frames:texture.has(`${side}-olho-1`)?[{key:sheet,frame:`${side}-parado-1`,duration:1800},{key:sheet,frame:`${side}-parado-2`,duration:1800},{key:sheet,frame:`${side}-olho-2`,duration:100},{key:sheet,frame:`${side}-olho-1`,duration:100}]:[1,2].map(i=>({key:sheet,frame:`${side}-parado-${i}`}))});
        if(texture.has(`${side}-acenar-1`))this.anims.create({key:`${sheet}:gesto-acenar-${side}`,frameRate:7,frames:[1,2,3,2,3,2,1].map(i=>({key:sheet,frame:`${side}-acenar-${i}`}))});
        const expressions={rir:[3,2,3,2,3],bravo:[8,8,8,8],susto:[7,7,1],amei:[2,2,1],pensar:[1,6,1]};
        for(const [gesture,poses] of Object.entries(expressions))if(texture.has(`${side}-expressao-${poses[0]}`))
          this.anims.create({key:`${sheet}:gesto-${gesture}-${side}`,frameRate:3,frames:poses.map(i=>({key:sheet,frame:`${side}-expressao-${i}`}))});
      }
      // Root-registered body frames share one canvas, scale and feet anchor.
      const bodyActions:Record<string,string[]>={brindar:['beber'],aplaudir:['comemorar'],combate:['combate'],dano:['dano'],nocaute:['nocaute'],especial:['tocar-musica','manipular-bonecos','transformar','conjurar']};
      for(const side of Object.values(SIDES))for(const [gesture,groups] of Object.entries(bodyActions)){
        const group=groups.find(g=>texture.has(`${side}-${g}-1`));if(!group)continue;
        const frames=[];for(let i=1;texture.has(`${side}-${group}-${i}`);i++)frames.push({key:sheet,frame:`${side}-${group}-${i}`});
        const loop=frames.length>1?[...frames,...frames.slice(1,-1).reverse()]:frames;
        this.anims.create({key:`${sheet}:gesto-${gesture}-${side}`,frameRate:Math.max(2,loop.length/1.5),frames:loop});
        if(gesture==='nocaute')this.anims.create({key:`${sheet}:queda-${side}`,frameRate:5,frames});
      }
      // The pets sit and lie down.
      for(const side of Object.values(SIDES))for(const action of ['sentar','deitar'])if(texture.has(`${side}-${action}-2`))
        this.anims.create({key:`${sheet}:${action}-${side}`,frameRate:4,frames:[1,2].map(i=>({key:sheet,frame:`${side}-${action}-${i}`}))});
      if (this.textures.get(sheet).has('acenar-1')) {
        this.anims.create({ key: `${sheet}:acenar`, repeat: 3, frameRate: 6, frames: [{ key: sheet, frame: 'acenar-1' }, { key: sheet, frame: 'acenar-2' }] });
      }
    }
  }

  private loadedSheets=new Set<string>();
  private pendingSheets=new Set<string>();
  private sheets(){return new Set([PROVISIONAL_SHEET,...(this.hooks.v2?[]:SHEETS),...this.loadedSheets]);}
  private requestedSheet(traveler:TravelerState,_mine:boolean){
    return (isLabCharacter(traveler.previewSheet)?traveler.previewSheet:null)||traveler.characterSheet||PROVISIONAL_SHEET;
  }
  private sheetOf(traveler:TravelerState,mine:boolean){
    const sheet=this.requestedSheet(traveler,mine);
    if(this.textures.exists(sheet))return sheet;
    this.ensureSheet(sheet);return PROVISIONAL_SHEET;
  }
  // Mobile devices load only the cast actually present, rather than every HD texture in the menu.
  private ensureSheet(sheet:string){
    if(this.pendingSheets.has(sheet)||this.textures.exists(sheet))return;
    this.pendingSheets.add(sheet);
    this.load.atlas(sheet,...atlas(sheet));
    this.load.once(Phaser.Loader.Events.COMPLETE,()=>{
      for(const name of this.pendingSheets)if(this.textures.exists(name)){this.loadedSheets.add(name);this.pendingSheets.delete(name);}
      this.makeWalks();
      for(const [id,t] of this.travelers){const wanted=this.requestedSheet(t,id===this.room.sessionId);if(this.textures.exists(wanted)){this.avatars.get(id)?.changeSheet(wanted);if(id===this.room.sessionId)this.hooks.onPreview?.(wanted);}}
      this.trimUnusedSheets();
    });
    if(!this.load.isLoading())this.load.start();
  }

  private trimUnusedSheets(){
    const used=new Set([...this.travelers].flatMap(([id,t])=>{const sheet=this.requestedSheet(t,id===this.room.sessionId);return [sheet,COMPANIONS[sheet]??sheet];}));
    // Keep a short comparison cache. Every additional 256×256-frame atlas occupies about20MB on the GPU.
    for(const sheet of [...this.loadedSheets]){
      if(this.loadedSheets.size<=3)break;
      if(used.has(sheet)||!/-r(?:12|18)$/.test(sheet))continue;
      for(const side of Object.values(SIDES))for(const action of ['andar','parado','sentar','deitar','queda','gesto-acenar','gesto-rir','gesto-bravo','gesto-susto','gesto-amei','gesto-pensar','gesto-brindar','gesto-aplaudir','gesto-especial','gesto-combate','gesto-dano','gesto-nocaute'])this.anims.remove(`${sheet}:${action}-${side}`);
      this.anims.remove(`${sheet}:acenar`);this.textures.remove(sheet);this.loadedSheets.delete(sheet);
    }
  }

  // The painting fills the view; around 1000 × 700 px of it shows on a desktop, a bit closer on phones.
  private fitZoom() {
    const dpr = DPR(), width = this.scale.width / dpr, height = this.scale.height / dpr, map = this.maps[this.here] ?? this.maps[FIRST_MAP];
    const bounds = map.painting ?? { w: map.width, h: map.height };
    if(map.painting) {
      // Every room is drawn at one zoom, from a square room of the map's height (the Hall): it fits the
      // screen's height, and may be up to 1.5 times wider than the screen (a phone held upright), the
      // camera following the character across. The characters keep one size everywhere; a room shown
      // closer (map.view, the Garden) has them drawn smaller by as much.
      const reference = bounds.h * TILE;
      const camera = this.cameras.main.setZoom(Math.min(1.5*width/reference,height/reference)*.94*dpr*(map.view ?? 1));
      // A room narrower (or shorter) than the screen sits in the middle of it, not against one side.
      const art = map.painting, viewW = this.scale.width / camera.zoom, viewH = this.scale.height / camera.zoom;
      const padX = Math.max(0, viewW - art.w * TILE) / 2, padY = Math.max(0, viewH - art.h * TILE) / 2;
      camera.setBounds(art.x * TILE - padX, art.y * TILE - padY, art.w * TILE + padX * 2, art.h * TILE + padY * 2);
      this.resizeText();return;
    }
    const cover = Math.max(width / (bounds.w * TILE), height / (bounds.h * TILE));
    this.cameras.main.setZoom(Math.max(cover, Phaser.Math.Clamp(Math.min(width / 1000, height / 700), 0.8, 1.6)) * dpr);
    this.resizeText();
  }

  private resizeText() {
    for(const {text,px} of this.screenText)text.setFontSize(Math.round(px*DPR()/this.cameras.main.zoom));
  }

  // Golden rings mark the door cells without destination labels obscuring the room.
  private drawDoors(map: TavernMap) {
    this.tweens.killTweensOf(this.doors);
    for (const item of this.doors) item.destroy();
    this.doors = [];this.screenText=[];
    // Doorways transition by proximity; no floor markers cover the painting.
    // A twinkle over each thing that can be used; its name shows when the player is next to it.
    this.marks.clear();
    for (const thing of map.things ?? []) {

      const x = (thing.area.x + thing.area.w / 2) * TILE, y = thing.area.y * TILE + 4;
      const star = this.add.text(x, y, '✦', { fontSize: '16px', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(-4);
      if(thing.kind==='ambiente')star.setVisible(false);
      this.tweens.add({ targets: star, alpha: 0.25, scale: 0.7, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const label = this.add.text(x, y - 12, thing.name, {
        fontFamily: 'Cinzel, serif', fontSize: '11px', fontStyle: '700', color: '#ffe3a6', stroke: '#1a0f07', strokeThickness: 3, resolution: 2,
      }).setOrigin(0.5, 1).setDepth(OVERLAY_DEPTH - 1).setVisible(false);
      this.marks.set(thing.id, label);
      this.doors.push(star, label);this.screenText.push({text:label,px:12.75},{text:star,px:12});
    }
  }

  // Resolves once the map's painting and furniture are in (or failed to load: the map then shows
  // without them).
  private loadMap(id: string) {
    return Promise.all(this.filesOf(id).filter(([key]) => !this.textures.exists(key)).map(([key, src]) => new Promise<void>(resolve => {
      const done = () => { this.load.off(`filecomplete-image-${key}`, done).off(Phaser.Loader.Events.FILE_LOAD_ERROR, failed); resolve(); };
      const failed = (file: Phaser.Loader.File) => { if (file.key === key) done(); };
      this.load.on(`filecomplete-image-${key}`, done).on(Phaser.Loader.Events.FILE_LOAD_ERROR, failed);
      this.load.image(key, src);
      if (!this.load.isLoading()) this.load.start();
    }))).then(() => undefined);
  }

  // The rooms behind the doors (and the portal's destinations) start loading as soon as the player is
  // on a map, so walking through one rarely waits.
  private prefetch(map: TavernMap) {
    const next = new Set(map.portals.map(p => p.to.map));
    for (const id of next) for (const [key, src] of this.filesOf(id)) if (!this.textures.exists(key)) this.load.image(key, src);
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
    const map = this.maps[id], key = mapKey(id);
    this.here = id;
    this.background.setVisible(this.textures.exists(key));
    const bounds = map.painting ?? { x: 0, y: 0, w: map.width, h: map.height };
    if (this.textures.exists(key)) this.background.setTexture(key, '__BASE')
      .setPosition(bounds.x * TILE, bounds.y * TILE).setDisplaySize(bounds.w * TILE, bounds.h * TILE);
    this.cameras.main.setBounds(bounds.x * TILE, bounds.y * TILE, bounds.w * TILE, bounds.h * TILE);
    for (const piece of this.furniture) piece.destroy();
    this.furniture = []; this.animated = []; this.backgroundAnimated = [];
    this.plaqueBubble?.destroy(); this.plaqueBubble = undefined;
    // Reuse source pixels as individual object layers; no destructive cropping of the source art.
    if (this.textures.exists(key) && map.painting) {
      const texture = this.textures.get(key), source = texture.getSourceImage() as HTMLImageElement;
      const art = map.painting;
      for (const [i, piece] of (map.foreground ?? []).entries()) {
        const frame = `object-${id}-${i}`;
        if (!texture.has(frame)) texture.add(frame, 0,
          Math.round((piece.x-art.x)/art.w*source.width), Math.round((piece.y-art.y)/art.h*source.height),
          Math.round(piece.w/art.w*source.width), Math.round(piece.h/art.h*source.height));
        this.furniture.push(this.add.image(piece.x*TILE,piece.y*TILE,key,frame).setOrigin(0)
          .setDisplaySize(piece.w*TILE,piece.h*TILE).setDepth(piece.depth));
      }
    }
    for (const item of map.decoration ?? []) {
      if (this.textures.exists(`decoration:${item.src}`)) this.furniture.push(this.add.image(item.x*TILE,item.y*TILE,`decoration:${item.src}`)
        .setOrigin(.5,1).setDisplaySize(item.w*TILE,item.h*TILE).setDepth(item.y*TILE));
    }
    this.outline?.destroy();this.outline=undefined;this.outlineKey='';this.intent=new InteractionIntent();this.focusedObject=null;this.focusedSeat=null;this.approaching=null;
    for(const item of map.furniture??[]) {
      const key=`decoration:${item.src}`,frame=`furniture-${item.id}`;
      if(!this.textures.exists(key))continue;
      // A strip's frames sit side by side, each as wide as the image over `frames`.
      const texture=this.textures.get(key),frames=item.frames??1,cell=(texture.getSourceImage() as HTMLImageElement).width/frames;
      for(let i=0;i<frames;i++){const name=i?`${frame}-${i}`:frame;if(!texture.has(name))texture.add(name,0,item.bounds.x+i*cell,item.bounds.y,item.bounds.w,item.bounds.h);}
      const image=()=>this.add.image(item.x*TILE,item.y*TILE,key,frame).setOrigin(.5,1).setDisplaySize(item.w*TILE,item.h*TILE);
      if(item.split!==undefined){
        const cut=Math.round(item.bounds.h*item.split);
        this.furniture.push(image().setCrop(0,0,item.bounds.w,cut).setDepth(item.depth+.2));
        this.furniture.push(image().setCrop(0,cut,item.bounds.w,item.bounds.h-cut).setDepth(item.depth-.2));
      } else this.furniture.push(image().setDepth(item.depth));
      if(frames>1)this.animated.push({image:this.furniture.at(-1)!,item,frame:0});
      // Sprites drawn without a contact shadow (the portal, the mission objects) get a soft one on the floor.
      if(item.shadow || item.thingId?.startsWith('teleporte-')) {
        const shadow=this.add.graphics().fillStyle(0x1a0f07,.35).fillEllipse(item.x*TILE,item.y*TILE-item.h*TILE*.03,item.w*TILE*.85,item.w*TILE*.22).setDepth(item.depth-1);
        this.furniture.push(shadow as unknown as Phaser.GameObjects.Image);
      }
      if(item.frontCut!==undefined)this.furniture.push(this.add.image(item.x*TILE,item.y*TILE,key,frame).setOrigin(.5,1).setDisplaySize(item.w*TILE,item.h*TILE).setCrop(0,Math.round(item.bounds.h*item.frontCut),item.bounds.w,item.bounds.h-Math.round(item.bounds.h*item.frontCut)).setDepth(item.depth+.2));
    }
    for(const layer of map.backgroundAnimations??[]){
      // Remove the old painted water before the transparent flow; identical registration and cleanup.
      if(layer.underlaySrc&&this.textures.exists('decoration:'+layer.underlaySrc))this.furniture.push(this.add.image(layer.x*TILE,layer.y*TILE,'decoration:'+layer.underlaySrc).setOrigin(0).setDisplaySize(layer.w*TILE,layer.h*TILE).setDepth(-9.6));
      const key='decoration:'+layer.src;if(!this.textures.exists(key))continue;const texture=this.textures.get(key),prefix='background-'+id+'-'+layer.id;
      for(let frame=0;frame<layer.frames;frame++){const name=prefix+'-'+frame;if(!texture.has(name))texture.add(name,0,(frame%layer.columns)*layer.frameWidth,Math.floor(frame/layer.columns)*layer.frameHeight,layer.frameWidth,layer.frameHeight);}
      const image=this.add.image(layer.x*TILE,layer.y*TILE,key,prefix+'-0').setOrigin(0).setDisplaySize(layer.w*TILE,layer.h*TILE).setDepth(-9.5);
      this.furniture.push(image);this.backgroundAnimated.push({image,definition:layer,frame:0});
    }
    this.drawDoors(map);
    this.clearTarget();
    for (const [sessionId, avatar] of this.avatars) {
      const at = sessionId === this.room.sessionId ? this.pos : this.travelers.get(sessionId);
      avatar.resize((this.maps[id]?.scale ?? 1));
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
  private projectionOpening() {
    for(const panel of this.projectionPanels)panel.destroy();this.projectionPanels=[];
    const map=this.maps[this.here];if(!map)return;
    const hole=this.screening ? map.things?.find(t=>t.picture)?.picture??null : null;
    const bounds=map.painting??{x:0,y:0,w:map.width,h:map.height};
    const panels=screenPanels(bounds,hole),key=mapKey(this.here);
    this.dim.clear().fillStyle(0x05030a,1);
    for(const p of panels)this.dim.fillRect(p.x*TILE,p.y*TILE,p.w*TILE,p.h*TILE);
    this.background.setVisible(!hole && this.textures.exists(key));
    if(!hole || !this.textures.exists(key))return;
    const texture=this.textures.get(key),source=texture.getSourceImage() as HTMLImageElement;
    for(const [i,p] of panels.entries()) {
      const frame=`projection-${this.here}-${i}`;
      const sx=Math.round((p.x-bounds.x)/bounds.w*source.width),sy=Math.round((p.y-bounds.y)/bounds.h*source.height);
      const ex=Math.round((p.x+p.w-bounds.x)/bounds.w*source.width),ey=Math.round((p.y+p.h-bounds.y)/bounds.h*source.height);
      if(!texture.has(frame))texture.add(frame,0,sx,sy,ex-sx,ey-sy);
      this.projectionPanels.push(this.add.image(p.x*TILE,p.y*TILE,key,frame).setOrigin(0)
        .setDisplaySize(p.w*TILE,p.h*TILE).setDepth(-10));
    }
  }

  private dimLights() {
    this.projectionOpening();
    const screen = this.maps[this.here]?.things?.some(thing => thing.picture);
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
    const picture = this.going ? undefined : this.maps[this.here]?.things?.find(thing => thing.picture)?.picture;
    const camera = this.cameras.main, view = camera.worldView, k = camera.zoom / DPR();
    const box = picture && {
      left: (picture.x * TILE - view.x) * k, top: (picture.y * TILE - view.y) * k,
      width: picture.w * TILE * k, height: picture.h * TILE * k,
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
      const avatar = new Avatar(this, this.sheetOf(traveler, mine), traveler, mine, this.hooks.tints, (this.maps[this.here || traveler.map]?.scale ?? 1));
      this.avatars.get(sessionId)?.destroy();
      this.avatars.set(sessionId, avatar);
      this.travelers.set(sessionId, traveler);
      if (traveler.map !== this.here) avatar.hide();
      else avatar.place(traveler.x, traveler.y, isDir(traveler.dir) ? traveler.dir : 'down', seatAt(traveler));
      if (mine) {
        this.seated=traveler.seatId??'';
        this.pos = { map: traveler.map, x: traveler.x, y: traveler.y, dir: isDir(traveler.dir) ? traveler.dir : 'up' };
        this.cameras.main.startFollow(avatar.root, false, 0.12, 0.12);
        this.goTo(traveler.map);
      }
      if(mine)this.hooks.onPreview?.(avatar.spriteSheet);
      avatar.setMedia(traveler.name, traveler.mic, traveler.cam);
      $.onChange(traveler, () => {
        avatar.changeSheet(this.sheetOf(traveler,mine));
        if(mine)this.hooks.onPreview?.(avatar.spriteSheet);
        avatar.setMedia(traveler.name, traveler.mic, traveler.cam);
        if (mine) this.reconcile(traveler);
        else this.follow(avatar, traveler);
        this.roster();
      });
      this.hooks.onCount(this.avatars.size);this.roster();
    });
    $.onRemove('travelers', (_value, key) => {
      this.avatars.get(String(key))?.destroy();
      this.avatars.delete(String(key));
      this.travelers.delete(String(key));
      this.hooks.onCount(this.avatars.size);this.roster();
    });
  }

  private roster(){
    const people=[...this.travelers].map(([sessionId,t])=>({sessionId,name:t.name,map:t.map}));
    const key=JSON.stringify(people);if(key===this.rosterKey)return;this.rosterKey=key;this.hooks.onRoster?.(people);
  }

  // Another member walks around this map, out through one of its doors or in through one.
  private follow(avatar: Avatar, traveler: TravelerState) {
    const dir = isDir(traveler.dir) ? traveler.dir : 'down';
    if (traveler.map !== this.here) avatar.vanish(stepDuration(this.maps[this.here]));
    else if (!avatar.shown) avatar.jump(traveler.x, traveler.y, dir, seatAt(traveler));
    else avatar.moveTo(traveler.x, traveler.y, dir, seatAt(traveler), traveler.run,stepDuration(this.maps[traveler.map],traveler.run));
  }

  // Replays the steps the server has not confirmed yet on top of its confirmed position. Usually that
  // lands where the avatar already is; when it doesn't (a step refused), the avatar is put right.
  private reconcile(server: TravelerState) {
    this.seated=server.seatId??'';
    if(this.seated) {this.pos={map:server.map,x:server.x,y:server.y,dir:isDir(server.dir)?server.dir:'down'};this.path=[];this.pending=[];this.showArea();return;}
    this.pending = this.pending.filter(item => item.seq > server.seq);
    let at: Located = { map: server.map, x: server.x, y: server.y, dir: isDir(server.dir) ? server.dir : 'down' };
    for (const item of this.pending) if (this.maps[at.map]) at = step(this.maps[at.map], at, item.dir, item.side);
    if (this.pos && at.map === this.pos.map && at.x === this.pos.x && at.y === this.pos.y) return;
    this.pos = at;
    this.path = [];
    if (at.map !== this.here || this.going) this.goTo(at.map);
    else this.avatars.get(this.room.sessionId)?.moveTo(at.x,at.y,at.dir,seatAt(at),server.run,stepDuration(this.maps[at.map],server.run));
    this.showArea();
  }

  // A statue's plaque, read by whoever is by it (only on their screen): its line over the statue.
  plaque(thing:Thing) {
    const statue=this.maps[this.here]?.furniture?.find(o=>o.thingId===thing.id);
    if(!statue||!thing.text)return;
    this.plaqueBubble?.destroy();
    const bubble=this.plaqueBubble=balloon(this,thing.text,0xf6e2b0,0).setPosition(statue.x*TILE,(statue.y-statue.h)*TILE-4).setDepth(OVERLAY_DEPTH-1);
    this.plaqueAnchor={x:bubble.x,y:bubble.y};
    popBalloon(this,bubble,thing.text,()=>{if(this.plaqueBubble===bubble)this.plaqueBubble=undefined;});
  }

  // Someone cuddled a bebeholder and it liked it: it closes its eye happily, then beams with hearts (frames
  // 3 and 4). How it took the cuddle otherwise is only told, in the chat.
  objectSpeech(thing:Thing,text:string){
    const object=this.maps[this.here]?.furniture?.find(o=>o.thingId===thing.id);
    this.plaqueBubble?.destroy();
    const x=object?object.x*TILE:(thing.area.x+thing.area.w/2)*TILE;
    const y=object?(object.y-object.h)*TILE:(thing.area.y+.5)*TILE;
    const bubble=this.plaqueBubble=balloon(this,text,0xfff6e0,0).setPosition(x,y).setDepth(OVERLAY_DEPTH);
    this.plaqueAnchor={x,y};
    popBalloon(this,bubble,text,()=>{if(this.plaqueBubble===bubble)this.plaqueBubble=undefined;});
  }
  curiosity(thing:Thing){
    if(this.time.now<this.curiosityAt)return;
    this.curiosityAt=this.time.now+1200;
    const text=curiosityLine(thing.id);if(text)this.objectSpeech(thing,text);
  }

  cuddle(thingId:string) { this.cuddled.set(thingId,this.time.now); }

  // The frame a strip shows now: the portal's light turns (still with reduced motion); a bebeholder blinks
  // now and then, or is still happy from a cuddle.
  private stripFrame(item:Furniture,now:number) {
    const frames=item.frames??1;
    if(item.thingId?.startsWith('teleporte-'))return window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.floor(now/90)%frames;
    const since=now-(this.cuddled.get(item.thingId??'')??-1e9);
    return since<1200?2:since<3400?3:now%4200<160?1:0;
  }

  teleport(destination:string) {
    if(this.travelling)return;
    this.travelling=true;this.path=[];this.pending=[];this.tapped=null;this.clearTarget();
    this.room.send('teleport',{destination});
    this.travelTimeout=this.time.delayedCall(5000,()=>{this.travelling=false;});
  }

  // Two keys across each other walk diagonally, facing the one pressed last.
  private held(): Move | null {
    const k = this.keys;
    if (typing() || document.querySelector('.taverna-dialog,dialog[open]')) return null;
    if (this.stick) return this.stick;
    const pressed = (...keys: Phaser.Input.Keyboard.Key[]) => keys.filter(key => key.isDown).reduce((at, key) => Math.max(at, key.timeDown), -1);
    const axis = (a: Dir, aAt: number, b: Dir, bAt: number) => aAt < 0 && bAt < 0 ? null : { dir: aAt >= bAt ? a : b, at: Math.max(aAt, bAt) };
    const vertical = axis('up', pressed(k.up, k.w), 'down', pressed(k.down, k.s));
    const horizontal = axis('left', pressed(k.left, k.a), 'right', pressed(k.right, k.d));
    if (vertical && horizontal) return vertical.at >= horizontal.at ? { dir: vertical.dir, side: horizontal.dir } : { dir: horizontal.dir, side: vertical.dir };
    const only = vertical ?? horizontal;
    return only ? { dir: only.dir, side: null } : null;
  }

  update(time: number) {
    const reduced=this.backgroundAnimated.length>0&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const layer of this.backgroundAnimated){const frame=backgroundFrameAt(layer.definition,this.time.now,reduced);if(frame!==layer.frame){layer.frame=frame;layer.image.setFrame('background-'+this.here+'-'+layer.definition.id+'-'+frame);}}

    for(const strip of this.animated){
      const frame=this.stripFrame(strip.item,this.time.now);
      if(frame!==strip.frame){strip.frame=frame;strip.image.setFrame(frame?`furniture-${strip.item.id}-${frame}`:`furniture-${strip.item.id}`);}
    }
    for (const [id,avatar] of this.avatars) {
      const t=this.travelers.get(id),seat=t?.seatId?this.maps[t.map]?.seats?.find(s=>s.id===t.seatId):null;
      if(t && seat && t.map===this.here)avatar.poseSeat(seat,seat.rotatable && isDir(t.dir)?t.dir:seat.dir);
      else if(t && t.map===this.here)avatar.leaveSeat(t.x,t.y,isDir(t.dir)?t.dir:'down');
      const pet=COMPANIONS[avatar.spriteSheet];
      if(pet && !this.textures.exists(pet))this.ensureSheet(pet);
      avatar.companion(pet && this.textures.exists(pet)?pet:null);
      avatar.sync();
    }
    if(this.plaqueBubble&&this.plaqueAnchor){this.plaqueBubble.setPosition(this.plaqueAnchor.x,this.plaqueAnchor.y);fitFloating(this,this.plaqueBubble);}
    this.placeScreen();
    this.findNearby(time);
    this.updateFocus();
    if (!this.pos || this.controlsPaused || document.querySelector('dialog[open]') || this.travelling || this.going || time < this.nextStepAt) return;
    if(this.approaching) {
      const object=this.maps[this.pos.map].furniture?.find(o=>o.id===this.approaching);
      if(object && boundary(object,{x:this.pos.x+.5,y:this.pos.y+.7}).distance<=2){
        this.path=[];this.approaching=null;this.clearTarget();
        if(this.intent.queued===object.id)this.activate(object);
        else this.hooks.onHint('Clique ou toque novamente para usar. Pelo teclado, aperte Espaço.');
        this.showArea();return;
      }
    }
    if(this.seated && !this.held() && !this.tapped)return;
    // A quick tap can start and end between two frames, so it counts even when the key is already up.
    let move = this.held() ?? (this.tapped ? { dir: this.tapped, side: null } : null);
    this.tapped = null;
    if (move) this.cancelPointer();
    else move = this.path.shift() ?? null;
    if (!move) { this.settleFacing(); return this.clearTarget(); }
    const { dir, side } = move;
    if(this.seated){const seat=this.maps[this.pos.map].seats.find(s=>s.id===this.seated);if(seat?.rotatable)this.room.send('step',{dir,seq:++this.seq});this.nextStepAt=time+120;return;}
    const from = this.pos, next = step(this.maps[from.map], from, dir, side), run = this.running || this.keys.shift.isDown || (!!this.stick && this.stickRun);
    if (next.moved && next.map === from.map && !next.portal) this.recent = [...this.recent.slice(-5), { x: next.x - from.x, y: next.y - from.y }];
    this.pending.push({ seq: ++this.seq, dir, side });
    this.room.send('step', side ? { dir, side, seq: this.seq, run } : { dir, seq: this.seq, run });
    const diagonal = next.map === from.map && next.x !== from.x && next.y !== from.y;
    const pace=stepDuration(this.maps[from.map],run)*(diagonal?Math.SQRT2:1);
    this.nextStepAt = time + pace;
    this.pos = next;
    const me = this.avatars.get(this.room.sessionId);
    if (next.map !== from.map) {
      // Into the doorway while the screen fades to the next map.
      me?.moveTo(from.x + DIRS[dir].x,from.y + DIRS[dir].y,dir,null,run,pace);
      this.path = [];
      this.goTo(next.map);
    } else if (next.portal) {
      me?.jump(next.x, next.y, next.dir, seatAt(next));
      this.path = [];
    } else me?.moveTo(next.x,next.y,next.dir,seatAt(next),run,pace);
    this.showArea();
  }

  // A walk stops facing the way it went most: mostly down faces the viewer, mostly sideways shows the
  // profile, whatever the last step was.
  private settleFacing() {
    const steps = this.recent; this.recent = [];
    if (!this.pos || this.seated || !steps.length) return;
    const dx = steps.reduce((s, d) => s + d.x, 0), dy = steps.reduce((s, d) => s + d.y, 0);
    if (!dx && !dy) return;
    const dir: Dir = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
    if (dir === this.pos.dir) return;
    this.pos = { ...this.pos, dir };
    this.avatars.get(this.room.sessionId)?.face(dir);
    this.room.send('face', { dir });
  }

  setActionsOpen(open:boolean){this.controlsPaused=open;if(open){this.cancelPointer();this.tapped=null;this.stick=null;this.stickRun=false;}}
  previewCharacter(sheet:string){if(isLabCharacter(sheet))this.room.send('preview-character',{sheet});}
  gesture(gesture: Gesture) { this.room.send('gesture', { gesture }); }
  setStick(move: Move | null, run: boolean) { this.stick = move; this.stickRun = run; if (move) this.cancelPointer(); }

  // A click or tap walks there along the paths (a tap on a roof walks to the nearest reachable spot).
  private walkTowards(pointer: Phaser.Input.Pointer) {
    if (!this.pos || this.controlsPaused || this.travelling || this.going || pointer.getDistance() > 12 * DPR()) return;
    const map=this.maps[this.pos.map], cell={x:Math.floor(pointer.worldX/TILE),y:Math.floor(pointer.worldY/TILE)};
    const mural=map.things?.find(t=>t.kind==='mural'&&(inThing(t,pointer.worldX/TILE,pointer.worldY/TILE)||(this.here==='hall'&&pointer.worldX/TILE>=12&&pointer.worldX/TILE<=17&&pointer.worldY/TILE>=1.6&&pointer.worldY/TILE<=5.4)));
    if(mural){this.cancelPointer();this.hooks.onUse(mural);return;}
    const curiosity=map.things?.filter(t=>t.kind==='ambiente'&&inThing(t,pointer.worldX/TILE,pointer.worldY/TILE,1)).sort((a,b)=>Math.hypot(a.area.x-cell.x,a.area.y-cell.y)-Math.hypot(b.area.x-cell.x,b.area.y-cell.y))[0];
    if(curiosity&&inThing(curiosity,this.pos.x,this.pos.y,2)){this.cancelPointer();this.curiosity(curiosity);return;}
    const hit=this.objectAt(pointer.worldX/TILE,pointer.worldY/TILE);
    if(hit && usable(map,hit)) {
      const second=this.intent.click(hit.id);
      this.focusedObject=hit.id;this.updateFocus();
      if(second && boundary(hit,{x:this.pos.x+.5,y:this.pos.y+.7}).distance<=2){this.activate(hit);return;}
      if(this.seated)this.room.send('seat',{id:null});
      this.approaching=hit.id;
      const seat=map.seats?.filter(s=>s.objectId===hit.id).sort((a,b)=>Math.abs(a.anchor.x-pointer.worldX/TILE)-Math.abs(b.anchor.x-pointer.worldX/TILE))[0];
      this.focusedSeat=seat?.id??null;
      const target=seat ?? (hit.thingId?.startsWith('teleporte-') ? map.teleport! : {x:Math.floor(hit.x),y:Math.floor(hit.y-hit.h/2)});
      this.path=diagonalPath(map,this.pos,findPath(map,this.pos,target));
      this.hooks.onHint(second ? 'Aproximando para usar…' : 'Selecionado. Clique ou toque novamente para usar; Espaço também funciona.');
    } else {
      this.intent.cancel();this.approaching=null;
      if(this.seated)this.room.send('seat',{id:null});
      this.path=diagonalPath(map,this.pos,findPath(map,this.pos,cell));
    }
    this.clearTarget();this.showArea();
    if(!this.path.length)return;
    let end:Place=this.pos;for(const {dir,side} of this.path)end=step(map,end,dir,side);
    const target=map.portalAt(end.x,end.y)?cell:end;
    this.target=this.add.graphics().setDepth(-3).lineStyle(2,0xffe3a6,.9).strokeCircle(center(target.x),center(target.y),7);
    this.tweens.add({targets:this.target,alpha:.3,duration:500,yoyo:true,repeat:-1});
  }

  private objectAt(x:number,y:number):Furniture|undefined {
    return [...(this.maps[this.here]?.furniture??[])].sort((a,b)=>b.depth-a.depth).find(o=>{
      const u=(x-o.x+o.w/2)/o.w,v=(y-o.y+o.h)/o.h;
      return u>=0&&u<1&&v>=0&&v<1&&o.mask[Math.floor(v*o.mask.length)]?.[Math.floor(u*o.mask[0].length)]==='1';
    });
  }

  private objectThing(object:Furniture):Thing|null {
    const map=this.maps[this.here], seats=map.seats?.filter(s=>s.objectId===object.id);
    const available=seats?.filter(s=>![...this.travelers.values()].some(t=>t.map===this.here && t.seatId===s.id));
    const options=available?.length?available:seats;
    const seat=options?.find(s=>s.id===this.focusedSeat) ?? options?.sort((a,b)=>Math.hypot(a.anchor.x-this.pos!.x-.5,a.anchor.y-this.pos!.y-.7)-Math.hypot(b.anchor.x-this.pos!.x-.5,b.anchor.y-this.pos!.y-.7))[0];
    if(seat){this.focusedSeat=seat.id;return {id:seat.id,kind:'assento',name:'Assento',area:seat.area};}
    return map.things?.find(t=>t.id===object.thingId)??null;
  }

  private activate(object:Furniture) {
    const thing=this.objectThing(object);if(!thing)return;
    this.clearSelection();this.hooks.onUse(thing);
  }

  clearSelection() {
    this.intent.used(this.focusedObject??this.intent.selected??this.intent.suppressed);this.focusedObject=null;this.focusedSeat=null;
    this.approaching=null;this.path=[];this.clearTarget();
    this.outline?.destroy();this.outline=undefined;this.outlineKey='';this.showThing(null);
  }

  private cancelPointer() {
    this.path=[];this.approaching=null;this.intent.cancel();this.clearTarget();
  }

  private updateFocus() {
    if(!this.pos || this.going)return;
    const map=this.maps[this.here];if(!map)return;
    const at={x:this.pos.x+.5,y:this.pos.y+.7,dir:this.pos.dir};
    const suppressed=map.furniture?.find(o=>o.id===this.intent.suppressed);
    if(suppressed && boundary(suppressed,at).distance>2.5)this.intent.suppressed=null;
    const candidates=map.furniture?.filter(o=>usable(map,o) && o.id!==this.intent.suppressed)??[];
    const object=this.seated ? undefined : candidates.find(o=>o.id===this.intent.selected)
      ?? candidates.filter(o=>facing(o,at)).sort((a,b)=>boundary(a,at).distance-boundary(b,at).distance)[0];
    if(this.focusedObject!==object?.id)this.focusedSeat=null;
    this.focusedObject=object?.id??null;
    if(object)this.objectThing(object);this.showArea();
    const key=object?`${object.id}:${this.cameras.main.zoom}`:'';
    if(key===this.outlineKey)return;this.outlineKey=key;this.outline?.destroy();this.outline=undefined;
    if(!object)return;
    const g=this.outline=this.add.graphics().setDepth(OVERLAY_DEPTH-3).lineStyle(3*DPR()/this.cameras.main.zoom,0xffff00,1);
    for(const points of object.contours){if(points.length<3)continue;g.beginPath();g.moveTo((object.x-object.w/2+points[0].x*object.w)*TILE,(object.y-object.h+points[0].y*object.h)*TILE);for(const p of points.slice(1))g.lineTo((object.x-object.w/2+p.x*object.w)*TILE,(object.y-object.h+p.y*object.h)*TILE);g.closePath();g.strokePath();}
  }

  private clearTarget() { this.target?.destroy(); this.target = undefined; }

  // The area (or the room) the player stands in, once its map is on screen.
  private showArea() {
    if (!this.pos || this.pos.map !== this.here) return this.showThing(null);
    const name = this.maps[this.pos.map].areaName(this.pos.x, this.pos.y) || this.maps[this.pos.map].name;
    if (name !== this.area) { this.area = name; this.hooks.onArea(name); }
    const map=this.maps[this.pos.map],object=map.furniture?.find(o=>o.id===this.focusedObject);
    const close=object && boundary(object,{x:this.pos.x+.5,y:this.pos.y+.7}).distance<=2;
    const legacy=map.thingAt(this.pos.x,this.pos.y),ambient=nearbyCuriosity(map,this.pos.x,this.pos.y);
    // Functional painted objects (the Hall board) stay usable where an ambient curiosity overlaps.
    const functional=legacy && legacy.kind!=='ambiente' && !map.furniture?.some(o=>o.thingId===legacy.id) ? legacy : null;
    this.showThing(this.seated ? null : close ? this.objectThing(object) : functional ?? ambient ?? (legacy && !map.furniture?.some(o=>o.thingId===legacy.id) ? legacy : null));
  }

  // The thing the player is next to: its name lights up and the page offers to use it.
  private showThing(thing: Thing | null) {
    if (thing?.id === this.near?.id) return;
    if (this.near) this.marks.get(this.near.id)?.setVisible(false);
    this.near = thing;
    if (thing&&thing.kind!=='ambiente') this.marks.get(thing.id)?.setVisible(true);
    this.hooks.onThing(thing);
  }

  // A dart flies from the thrower to the board.
  private dart(sessionId: string) {
    const board = this.maps[this.here]?.things?.find(thing => thing.kind === 'dardos'), from = this.avatars.get(sessionId)?.root;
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
export type Tavern = { setStick(move: Move | null, run: boolean): void; setActionsOpen(open:boolean):void; previewCharacter(sheet:string):void; clearSelection():void; teleport(destination:string):void; curiosity(thing:Thing):void; plaque(thing:Thing):void; destroy(): void; setRunning(on: boolean): void; gesture(gesture: Gesture): void; setScreening(value: Screening | null): void };

export function startTavern(parent: HTMLElement, room: Room, hooks: TavernHooks): Tavern {
  const scene = new TavernScene(room, hooks);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: true,
    // Mipmaps keep the HD sprites and paintings clean when drawn smaller than their pixels.
    render: { antialias:true, pixelArt:false, mipmapFilter:'LINEAR_MIPMAP_LINEAR' },
    scale: { mode: Phaser.Scale.NONE, width: parent.clientWidth * DPR(), height: parent.clientHeight * DPR(), zoom: 1 / DPR() },
    scene,
    banner: false,
    audio: { noAudio: true },
  });
  // The canvas follows the page in CSS pixels and keeps the screen's real pixel density.
  const fit = () => { const dpr = DPR(); game.scale.setZoom(1 / dpr); game.scale.resize(Math.max(1, parent.clientWidth) * dpr, Math.max(1, parent.clientHeight) * dpr); };
  const observer = new ResizeObserver(fit);
  observer.observe(parent);
  return {
    setStick: (move, run) => scene.setStick(move, run),
    setActionsOpen:open=>scene.setActionsOpen(open),
    previewCharacter:sheet=>scene.previewCharacter(sheet),
    clearSelection: () => scene.clearSelection(),
    teleport: destination => scene.teleport(destination),
    plaque: thing => scene.plaque(thing),
    curiosity:thing=>scene.curiosity(thing),
    destroy: () => { observer.disconnect(); game.destroy(true); },
    setRunning: on => { scene.running = on; },
    gesture: gesture => scene.gesture(gesture),
    setScreening: value => scene.setScreening(value),
  };
}
