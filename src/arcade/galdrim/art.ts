// Stand-in art drawn by code. Every texture has the key the real pixel art will use, so when an image from the art kit
// (docs/galdrim-na-neve/arte) is processed and loaded under the same key, it simply takes the place of these.
import type { ObstacleKind, DecorKind } from './biomes.ts';

export const ART_SCALE = 2;          // stand-ins are drawn at twice the world size and shown at half
const INK = '#142030';

type Ctx = CanvasRenderingContext2D;
export type Painter = (ctx: Ctx, w: number, h: number) => void;
export type Sprite = { w: number; h: number; ox: number; oy: number; draw: Painter };   // ox, oy: the base point (feet)

function poly(c: Ctx, pts: number[], fill: string, stroke: string | null = INK, lw = 2) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.lineJoin = 'round'; c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function circle(c: Ctx, x: number, y: number, r: number, fill: string, stroke: string | null = INK, lw = 2) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string, stroke: string | null = INK, lw = 2) {
  c.fillStyle = fill; c.fillRect(x, y, w, h);
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.strokeRect(x, y, w, h); }
}
function snowCap(c: Ctx, x0: number, x1: number, y: number, thick = 6) {
  c.fillStyle = '#f4f9ff';
  c.beginPath();
  c.moveTo(x0, y + thick * 0.4);
  c.quadraticCurveTo((x0 + x1) / 2, y - thick, x1, y + thick * 0.4);
  c.lineTo(x1 - 2, y + thick * 0.9); c.lineTo(x0 + 2, y + thick * 0.9);
  c.closePath(); c.fill();
}
function pine(c: Ctx, x: number, base: number, h: number, col: string, snow = true) {
  c.fillStyle = '#4a3020';
  c.fillRect(x - h * 0.04, base - h * 0.16, h * 0.08, h * 0.16);
  for (let i = 0; i < 4; i++) {
    const ty = base - h + i * h * 0.2, ww = h * 0.36 * (0.45 + i * 0.22);
    poly(c, [x, ty, x + ww, ty + h * 0.34, x - ww, ty + h * 0.34], col, INK, 1.5);
    if (snow) { c.fillStyle = 'rgba(244,249,255,0.95)'; c.beginPath(); c.moveTo(x, ty + 2); c.lineTo(x + ww * 0.55, ty + h * 0.18); c.lineTo(x - ww * 0.7, ty + h * 0.2); c.closePath(); c.fill(); }
  }
}

// ---------- Galdrim's gear ----------
export const SKI: Sprite = {
  w: 90, h: 14, ox: 42, oy: 12,
  draw(c) {
    c.fillStyle = '#2f6a96'; c.strokeStyle = INK; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(2, 9); c.lineTo(78, 9); c.quadraticCurveTo(88, 9, 88, 1); c.quadraticCurveTo(84, 5.5, 78, 5); c.lineTo(2, 5); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#bfeeff'; c.fillRect(4, 6, 72, 1.3);
  },
};
export const STAFF: Sprite = {
  w: 22, h: 80, ox: 11, oy: 78,
  draw(c) {
    c.strokeStyle = '#5a3820'; c.lineWidth = 3.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(11, 78); c.lineTo(11, 14); c.stroke();
    const g = c.createRadialGradient(11, 10, 1, 11, 10, 10);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#9fe4ff'); g.addColorStop(1, '#2a7fb0');
    circle(c, 11, 10, 7.5, g as unknown as string, INK, 1.4);
  },
};

// ---------- Obstacles ----------
export const OBSTACLE_ART: Record<ObstacleKind | 'urso-gelo', Sprite> = {
  'pedra-p': { w: 40, h: 28, ox: 20, oy: 27, draw: c => { poly(c, [3, 27, 6, 13, 15, 4, 27, 3, 35, 12, 38, 27], '#5d6c82'); poly(c, [6, 13, 15, 4, 18, 18, 9, 25], '#7a8ba3', null); snowCap(c, 9, 33, 6, 6); } },
  'pedra-g': { w: 56, h: 44, ox: 28, oy: 43, draw: c => { poly(c, [3, 43, 7, 20, 20, 6, 36, 4, 50, 16, 53, 43], '#56657a'); poly(c, [7, 20, 20, 6, 24, 28, 12, 38], '#71839c', null); snowCap(c, 12, 46, 9, 9); c.fillStyle = '#f4f9ff'; c.fillRect(30, 24, 8, 3); } },
  boneco: {
    w: 46, h: 54, ox: 23, oy: 53,
    draw: c => {
      circle(c, 23, 41, 12, '#f6faff', '#8fa8c4'); circle(c, 23, 24, 9.5, '#f6faff', '#8fa8c4'); circle(c, 23, 11, 7.5, '#f6faff', '#8fa8c4');
      c.strokeStyle = '#5a3a1f'; c.lineWidth = 2; c.beginPath(); c.moveTo(18, 6); c.quadraticCurveTo(14, 1, 16, -2); c.moveTo(28, 6); c.quadraticCurveTo(32, 1, 30, -2);
      c.moveTo(14, 24); c.lineTo(3, 14); c.moveTo(32, 24); c.lineTo(43, 15); c.stroke();
      c.fillStyle = '#efe0bf'; c.strokeStyle = '#8a6f48'; c.lineWidth = 1; c.beginPath(); c.ellipse(23, 17.5, 8.5, 3, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillRect(25, 17, 4, 9);
      c.fillStyle = '#1b1b22'; c.beginPath(); c.arc(20, 9, 1.3, 0, 7); c.arc(26, 9, 1.3, 0, 7); c.fill();
      c.fillStyle = '#ef8a2c'; c.beginPath(); c.moveTo(23, 11); c.lineTo(31, 12.5); c.lineTo(23, 13.5); c.closePath(); c.fill();
    },
  },
  espinhos: { w: 40, h: 32, ox: 20, oy: 31, draw: c => { for (const [x, h] of [[8, 16], [16, 28], [24, 20], [32, 26]]) poly(c, [x - 6, 31, x, 31 - h, x + 6, 31], '#8cd4f4', '#1b4f72', 1.5); c.fillStyle = '#e6fbff'; c.fillRect(15, 8, 2, 18); } },
  treno: { w: 52, h: 26, ox: 26, oy: 25, draw: c => { rect(c, 4, 10, 40, 8, '#8a5f3a'); c.strokeStyle = '#3b2717'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(2, 22); c.lineTo(36, 22); c.quadraticCurveTo(48, 22, 46, 12); c.stroke(); snowCap(c, 4, 44, 9, 5); } },
  toco: { w: 34, h: 28, ox: 17, oy: 27, draw: c => { rect(c, 5, 8, 24, 19, '#6b4428'); c.fillStyle = '#c79a62'; c.beginPath(); c.ellipse(17, 8, 12, 4, 0, 0, 7); c.fill(); c.stroke(); snowCap(c, 5, 29, 4, 6); } },
  tronco: {
    w: 112, h: 24, ox: 56, oy: 23,
    draw: c => { rect(c, 4, 4, 100, 18, '#6b4a2e'); c.strokeStyle = 'rgba(40,24,12,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(12, 10); c.lineTo(50, 10); c.moveTo(30, 16); c.lineTo(80, 16); c.stroke(); c.fillStyle = '#c79a62'; c.beginPath(); c.ellipse(104, 13, 5, 9, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); snowCap(c, 4, 102, 2, 6); },
  },
  galho: { w: 84, h: 26, ox: 42, oy: 22, draw: c => { c.strokeStyle = '#4a3020'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 14); c.lineTo(80, 12); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(40, 13); c.lineTo(52, 22); c.moveTo(62, 12); c.lineTo(74, 4); c.stroke(); snowCap(c, 0, 82, 6, 8); } },
  barril: { w: 34, h: 36, ox: 17, oy: 35, draw: c => { rect(c, 4, 4, 26, 31, '#8a5f3a'); c.fillStyle = '#3a4658'; c.fillRect(4, 10, 26, 3); c.fillRect(4, 25, 26, 3); snowCap(c, 4, 30, 3, 6); } },
  'placa-gelo': { w: 40, h: 36, ox: 20, oy: 35, draw: c => { poly(c, [6, 35, 12, 4, 32, 10, 34, 35], 'rgba(140,212,244,.92)', '#1b4f72', 1.6); c.fillStyle = '#e6fbff'; c.fillRect(14, 10, 3, 18); } },
  coluna: { w: 34, h: 52, ox: 17, oy: 51, draw: c => { rect(c, 6, 10, 22, 41, '#a9b6c6'); for (const x of [11, 17, 23]) { c.fillStyle = '#8c9aae'; c.fillRect(x, 12, 2, 37); } rect(c, 3, 4, 28, 7, '#c3cfdc'); snowCap(c, 3, 31, 2, 6); } },
  muro: { w: 128, h: 32, ox: 64, oy: 31, draw: c => { rect(c, 4, 6, 120, 25, '#8c9aae'); c.strokeStyle = '#56657a'; c.lineWidth = 1.5; for (let x = 4; x < 124; x += 20) { c.strokeRect(x, 6, 20, 12); c.strokeRect(x + 10, 18, 20, 13); } snowCap(c, 4, 124, 4, 7); } },
  carroca: { w: 66, h: 42, ox: 33, oy: 41, draw: c => { rect(c, 6, 14, 52, 16, '#8a5f3a'); circle(c, 16, 33, 8, '#6b4428'); circle(c, 48, 33, 8, '#6b4428'); poly(c, [4, 14, 32, 2, 60, 14], '#c94f3d'); snowCap(c, 6, 58, 4, 7); } },
  chamine: { w: 28, h: 40, ox: 14, oy: 39, draw: c => { rect(c, 4, 6, 20, 33, '#8f4f3a'); c.strokeStyle = '#5a2f22'; c.lineWidth = 1; for (let y = 12; y < 38; y += 7) { c.beginPath(); c.moveTo(4, y); c.lineTo(24, y); c.stroke(); } snowCap(c, 2, 26, 4, 6); } },
  urso: { w: 74, h: 42, ox: 37, oy: 41, draw: c => { c.fillStyle = '#7a5134'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(36, 28, 32, 13, 0, 0, 7); c.fill(); c.stroke(); circle(c, 62, 26, 9, '#7a5134'); circle(c, 58, 17, 3.5, '#7a5134'); c.fillStyle = '#1b1b22'; c.fillRect(64, 24, 4, 1.5); snowCap(c, 10, 56, 14, 8); } },
  'urso-gelo': { w: 80, h: 50, ox: 40, oy: 49, draw: c => { OBSTACLE_ART.urso.draw(c, 74, 42); rect(c, 2, 4, 76, 44, 'rgba(160,226,250,.55)', '#2a7fb0', 2); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(10, 8, 4, 30); } },
  foca: { w: 46, h: 28, ox: 23, oy: 27, draw: c => { c.fillStyle = '#8f9cad'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(22, 19, 18, 8, -0.15, 0, 7); c.fill(); c.stroke(); circle(c, 36, 11, 7, '#8f9cad'); c.fillStyle = '#1b1b22'; c.beginPath(); c.arc(38, 10, 1.3, 0, 7); c.fill(); } },
  rocha: { w: 50, h: 48, ox: 25, oy: 47, draw: c => { poly(c, [4, 47, 8, 18, 22, 3, 40, 10, 46, 47], '#4a5668'); poly(c, [8, 18, 22, 3, 25, 30, 12, 40], '#64758c', null); snowCap(c, 10, 40, 6, 9); } },
};

// ---------- Decor (never in the way) ----------
export const DECOR_ART: Record<DecorKind, Sprite> = {
  'pinheiro-a': { w: 90, h: 170, ox: 45, oy: 168, draw: c => pine(c, 45, 168, 166, '#2e5a5e') },
  'pinheiro-b': { w: 70, h: 112, ox: 35, oy: 110, draw: c => pine(c, 35, 110, 108, '#356a66') },
  'pedra-g': OBSTACLE_ART['pedra-g'] as Sprite,
  cabana: { w: 100, h: 92, ox: 50, oy: 90, draw: c => { rect(c, 14, 38, 72, 52, '#8a5f3a'); poly(c, [6, 40, 50, 6, 94, 40], '#6b4428'); snowCap(c, 6, 94, 26, 14); rect(c, 42, 56, 16, 14, '#f2c14e'); rect(c, 66, 0, 8, 22, '#3a4658'); } },
  pescador: { w: 44, h: 48, ox: 22, oy: 47, draw: c => { rect(c, 14, 36, 14, 10, '#6b4428'); circle(c, 21, 26, 10, '#7a5134'); circle(c, 21, 13, 7, '#e8b48a'); c.strokeStyle = '#3b2717'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(26, 24); c.lineTo(42, 8); c.lineTo(42, 46); c.stroke(); } },
  juncos: { w: 40, h: 56, ox: 20, oy: 55, draw: c => { c.strokeStyle = '#8fb2a8'; c.lineWidth = 2.5; for (const [x, h] of [[8, 40], [14, 54], [20, 44], [27, 50], [33, 36]]) { c.beginPath(); c.moveTo(x, 55); c.lineTo(x + 2, 55 - h); c.stroke(); } c.fillStyle = 'rgba(190,238,255,.5)'; c.fillRect(4, 36, 32, 19); } },
  arco: { w: 150, h: 150, ox: 75, oy: 148, draw: c => { rect(c, 12, 30, 24, 118, '#a9b6c6'); rect(c, 114, 30, 24, 118, '#a9b6c6'); c.fillStyle = '#a9b6c6'; c.beginPath(); c.moveTo(8, 34); c.lineTo(142, 34); c.lineTo(142, 18); c.quadraticCurveTo(75, -12, 8, 18); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); snowCap(c, 8, 142, 6, 12); c.fillStyle = '#5cc8f0'; c.fillRect(70, 18, 10, 8); } },
  'coluna-b': OBSTACLE_ART.coluna as Sprite,
  estatua: { w: 90, h: 80, ox: 45, oy: 78, draw: c => { circle(c, 45, 32, 24, '#a9b6c6'); poly(c, [10, 78, 22, 50, 68, 50, 80, 78], '#8c9aae'); c.fillStyle = '#56657a'; c.fillRect(34, 28, 8, 3); c.fillRect(50, 28, 8, 3); snowCap(c, 22, 68, 10, 12); } },
  'pedra-runica': { w: 40, h: 66, ox: 20, oy: 65, draw: c => { poly(c, [6, 65, 8, 10, 20, 2, 32, 10, 34, 65], '#8c9aae'); c.strokeStyle = '#5cc8f0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(20, 18); c.lineTo(20, 46); c.moveTo(13, 26); c.lineTo(27, 36); c.stroke(); snowCap(c, 8, 32, 6, 6); } },
  tocha: { w: 30, h: 60, ox: 15, oy: 59, draw: c => { rect(c, 11, 20, 8, 39, '#8c9aae'); rect(c, 4, 14, 22, 8, '#a9b6c6'); c.fillStyle = '#bfeeff'; c.beginPath(); c.moveTo(8, 14); c.quadraticCurveTo(15, -6, 22, 14); c.fill(); } },
  lampiao: { w: 30, h: 90, ox: 15, oy: 88, draw: c => { rect(c, 13, 20, 4, 68, '#273242', null); rect(c, 6, 6, 18, 18, '#f9dc86'); snowCap(c, 4, 26, 4, 6); } },
  poco: { w: 60, h: 66, ox: 30, oy: 64, draw: c => { rect(c, 8, 40, 44, 24, '#8c9aae'); rect(c, 10, 10, 4, 30, '#6b4428', null); rect(c, 46, 10, 4, 30, '#6b4428', null); poly(c, [2, 14, 30, 0, 58, 14], '#6b4428'); snowCap(c, 2, 58, 6, 8); } },
  caverna: { w: 170, h: 120, ox: 85, oy: 118, draw: c => { poly(c, [0, 118, 18, 40, 70, 8, 120, 14, 160, 50, 170, 118], '#56657a'); c.fillStyle = '#0a111b'; c.beginPath(); c.moveTo(50, 118); c.quadraticCurveTo(85, 30, 124, 118); c.fill(); snowCap(c, 20, 150, 18, 18); } },
  'arvore-retorcida': { w: 90, h: 120, ox: 45, oy: 118, draw: c => { c.strokeStyle = '#3b2717'; c.lineCap = 'round'; c.lineWidth = 9; c.beginPath(); c.moveTo(45, 118); c.quadraticCurveTo(30, 70, 50, 40); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(48, 50); c.quadraticCurveTo(70, 30, 82, 34); c.moveTo(44, 64); c.quadraticCurveTo(20, 50, 10, 30); c.moveTo(50, 40); c.lineTo(56, 8); c.stroke(); } },
  iceberg: { w: 160, h: 130, ox: 80, oy: 128, draw: c => { poly(c, [4, 128, 30, 40, 64, 6, 98, 30, 130, 22, 156, 128], '#cfeeff', '#2a7fb0'); poly(c, [64, 6, 98, 30, 82, 128, 54, 128], '#a6dcf4', null); } },
  'cristal-gigante': { w: 80, h: 120, ox: 40, oy: 118, draw: c => { for (const [x, h, w] of [[22, 70, 14], [40, 116, 18], [58, 84, 14]]) poly(c, [x - w, 118, x, 118 - h, x + w, 118], 'rgba(140,212,244,.9)', '#1b4f72', 2); c.fillStyle = '#e6fbff'; c.fillRect(38, 20, 3, 70); } },
  totem: { w: 50, h: 70, ox: 25, oy: 68, draw: c => { for (const [y, w] of [[56, 40], [42, 32], [30, 26], [19, 20]]) { c.fillStyle = '#8c9aae'; c.beginPath(); c.ellipse(25, y, w / 2, 7, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); } rect(c, 24, 0, 2, 14, '#3b2717', null); poly(c, [26, 1, 40, 5, 26, 9], '#f2c14e', null); } },
  cranio: { w: 220, h: 170, ox: 110, oy: 168, draw: c => { rect(c, 0, 20, 220, 148, 'rgba(160,214,240,.85)', '#2a7fb0'); c.fillStyle = '#efe6d2'; c.beginPath(); c.ellipse(110, 100, 62, 44, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = '#1b2433'; c.beginPath(); c.ellipse(86, 92, 12, 10, 0, 0, 7); c.ellipse(134, 92, 12, 10, 0, 0, 7); c.fill(); c.strokeStyle = '#efe6d2'; c.lineWidth = 9; c.beginPath(); c.moveTo(70, 66); c.quadraticCurveTo(46, 30, 62, 18); c.moveTo(150, 66); c.quadraticCurveTo(174, 30, 158, 18); c.stroke(); } },
  'rocha-esculpida': { w: 90, h: 130, ox: 45, oy: 128, draw: c => { poly(c, [10, 128, 6, 70, 30, 20, 70, 6, 84, 30, 60, 50, 52, 128], '#64758c'); snowCap(c, 30, 80, 10, 10); } },
  coruja: { w: 50, h: 50, ox: 25, oy: 48, draw: c => { c.strokeStyle = '#4a3020'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 46); c.lineTo(50, 44); c.stroke(); c.fillStyle = '#f4f6fa'; c.beginPath(); c.ellipse(25, 30, 11, 14, 0, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); circle(c, 21, 26, 3, '#f2c14e', INK, 1); circle(c, 29, 26, 3, '#f2c14e', INK, 1); } },
  // Kinds that only exist in the finished art: plain stand-ins until it is there.
  lenha: OBSTACLE_ART.toco as Sprite,
  'tronco-caido': OBSTACLE_ART.tronco as Sprite,
  buraco: OBSTACLE_ART['placa-gelo'] as Sprite,
  escadaria: OBSTACLE_ART.muro as Sprite,
  'casa-a': OBSTACLE_ART.carroca as Sprite,
  'casa-b': OBSTACLE_ART.carroca as Sprite,
  'casa-c': OBSTACLE_ART.carroca as Sprite,
  caixas: OBSTACLE_ART.barril as Sprite,
  colmeia: OBSTACLE_ART.barril as Sprite,
  raposa: { w: 56, h: 40, ox: 28, oy: 38, draw: c => { c.fillStyle = '#f4f6fa'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.ellipse(26, 28, 14, 9, 0, 0, 7); c.fill(); c.stroke(); circle(c, 40, 18, 7, '#f4f6fa', INK, 1.5); poly(c, [36, 12, 38, 4, 42, 12], '#f4f6fa', INK, 1); c.beginPath(); c.ellipse(8, 22, 10, 5, -0.6, 0, 7); c.fill(); c.stroke(); } },
};

// ---------- Pickups and effects ----------
export const PICKUP_ART: Record<'cristal' | 'raro' | 'runa', Sprite> = {
  cristal: { w: 20, h: 28, ox: 10, oy: 14, draw: c => { const g = c.createLinearGradient(3, 2, 17, 26); g.addColorStop(0, '#f2fcff'); g.addColorStop(1, '#5cc8f0'); poly(c, [10, 2, 18, 14, 10, 26, 2, 14], g as unknown as string, '#2a7fb0', 1.4); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1; c.beginPath(); c.moveTo(10, 2); c.lineTo(8, 15); c.lineTo(10, 26); c.stroke(); } },
  raro: { w: 28, h: 38, ox: 14, oy: 19, draw: c => { const g = c.createLinearGradient(4, 2, 24, 36); g.addColorStop(0, '#f4e8ff'); g.addColorStop(1, '#7a5cf0'); poly(c, [14, 2, 25, 19, 14, 36, 3, 19], g as unknown as string, '#3b2a8a', 1.6); c.fillStyle = '#f9dc86'; c.fillRect(13, 8, 2, 2); c.fillRect(18, 18, 2, 2); } },
  runa: { w: 28, h: 34, ox: 14, oy: 17, draw: c => { poly(c, [4, 30, 4, 8, 14, 2, 24, 8, 24, 30], '#8c9aae'); c.strokeStyle = '#7af0ff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(14, 8); c.lineTo(14, 26); c.moveTo(8, 13); c.lineTo(20, 21); c.stroke(); } },
};

export function softDot(c: Ctx, w: number) { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }
export const FX_ART: Record<string, Sprite> = {
  dot: { w: 12, h: 12, ox: 6, oy: 6, draw: (c, w) => softDot(c, w) },
  glow: { w: 64, h: 64, ox: 32, oy: 32, draw: (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(200,244,255,.9)'); g.addColorStop(0.4, 'rgba(140,210,255,.35)'); g.addColorStop(1, 'rgba(140,210,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); } },
  spark: { w: 10, h: 18, ox: 5, oy: 9, draw: c => poly(c, [5, 0, 9, 9, 5, 18, 1, 9], '#e6fbff', null) },
  shard: { w: 14, h: 10, ox: 7, oy: 5, draw: c => poly(c, [0, 6, 9, 0, 14, 4, 6, 10], '#bfeeff', '#2a7fb0', 1) },
  chunk: { w: 12, h: 10, ox: 6, oy: 5, draw: c => poly(c, [1, 5, 4, 1, 10, 2, 11, 7, 5, 9], '#f4f9ff', '#8fa8c4', 1) },
  bolt: { w: 46, h: 14, ox: 34, oy: 7, draw: c => { poly(c, [0, 7, 30, 2, 46, 7, 30, 12], '#e6fbff', '#2a7fb0', 1.5); c.fillStyle = 'rgba(160,230,255,.6)'; c.fillRect(0, 6, 24, 2); } },
  streak: { w: 64, h: 4, ox: 32, oy: 2, draw: c => { const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); c.fillStyle = g; c.fillRect(0, 1, 64, 2); } },
};

// ---------- Chasers ----------
export const BEAR_RUN: Sprite[] = [0, 1].map(f => ({
  w: 92, h: 60, ox: 46, oy: 58,
  draw: (c: Ctx) => {
    const leg = f ? 6 : -6;
    c.strokeStyle = '#4a3020'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(26, 40); c.lineTo(26 + leg, 56); c.moveTo(64, 40); c.lineTo(64 - leg, 56); c.stroke();
    c.fillStyle = '#7a5134'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(44, 32, 34, 18, -0.05, 0, 7); c.fill(); c.stroke();
    circle(c, 78, 22, 12, '#7a5134'); circle(c, 74, 10, 4, '#7a5134'); c.fillStyle = '#1b1b22'; c.fillRect(82, 18, 3, 3); c.fillRect(88, 24, 4, 3);
  },
}));
export const AVALANCHE: Sprite = {
  w: 260, h: 340, ox: 200, oy: 330,
  draw: c => {
    c.fillStyle = '#eef6ff';
    c.beginPath(); c.moveTo(0, 340); c.lineTo(0, 60);
    for (let i = 0; i <= 10; i++) { const y = 60 + i * 28; c.quadraticCurveTo(200 + (i % 2 ? 30 : -10), y - 14, 210 + (i % 2 ? 40 : 10), y + 14); }
    c.lineTo(250, 340); c.closePath(); c.fill();
    for (let i = 0; i < 26; i++) circle(c, 40 + ((i * 47) % 200), 40 + ((i * 89) % 280), 14 + (i % 5) * 5, i % 3 ? '#ffffff' : '#d6e8f7', null);
  },
};

// ---------- Background layers (tile horizontally, neutral daylight, tinted by the hour) ----------
export const BG_W = 1024;
export const BG_H = 540;
export type LayerName = 'longe' | 'meio' | 'perto';

const per = (x: number, k: number, ph = 0) => Math.sin((x / BG_W) * Math.PI * 2 * k + ph);
const tri = (x: number) => 1 - 2 * Math.abs(x - Math.floor(x) - 0.5);
function ridge(c: Ctx, base: number, f: (x: number) => number, fill: string | CanvasGradient, stroke?: string) {
  c.beginPath(); c.moveTo(0, BG_H);
  for (let x = 0; x <= BG_W; x += 4) c.lineTo(x, base - f(x));
  c.lineTo(BG_W, BG_H); c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
const wrap = (c: Ctx, x: number, w: number, draw: (x: number) => void) => { draw(x); if (x < w) draw(x + BG_W); if (x > BG_W - w) draw(x - BG_W); };
function seeded(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

function peaks(c: Ctx, base: number, scale: number, ph: number, light: string, dark: string, snow: string) {
  const f = (x: number) => scale * (0.55 * tri(x / 256 + ph) + 0.3 * tri(x / 128 + ph * 2) + 0.15 * tri(x / 64 + ph * 3)) * (0.75 + 0.25 * per(x, 1, ph));
  const g = c.createLinearGradient(0, base - scale, 0, base + 60); g.addColorStop(0, snow); g.addColorStop(0.45, light); g.addColorStop(1, dark);
  ridge(c, base, f, g);
}

const LAYERS: Record<string, Partial<Record<LayerName, Painter>>> = {
  encosta: {
    longe: c => { peaks(c, 300, 170, 0.1, '#b9cbe0', '#9fb6d0', '#f4f9ff'); },
    meio: c => { ridge(c, 380, x => 46 + 20 * per(x, 2) + 10 * per(x, 5, 1), '#d6e4f2'); const r = seeded(7); for (let i = 0; i < 14; i++) { const x = r() * BG_W; wrap(c, x, 40, xx => pine(c, xx, 380 - (46 + 20 * per(xx, 2) + 10 * per(xx, 5, 1)) + 8, 40 + r() * 30, '#3c6a72')); } },
    perto: c => { ridge(c, 470, x => 36 + 16 * per(x, 3, 2) + 8 * per(x, 7), '#e6eef8'); },
  },
  floresta: {
    longe: c => { peaks(c, 300, 130, 0.4, '#b2c4d8', '#93aac2', '#eef4fb'); ridge(c, 360, x => 30 + 10 * per(x, 6), '#7f9cae'); },
    meio: c => { const r = seeded(11); ridge(c, 400, x => 24 + 8 * per(x, 4), '#cfdbe8'); for (let i = 0; i < 36; i++) { const x = r() * BG_W; wrap(c, x, 50, xx => pine(c, xx, 410, 70 + r() * 70, '#2f5c64')); } },
    perto: c => { const r = seeded(5); for (let i = 0; i < 9; i++) { const x = r() * BG_W; wrap(c, x, 60, xx => { rect(c, xx - 10, 300, 20, 240, '#3b2a20', null); pine(c, xx, 360, 160 + r() * 60, '#244550'); }); } ridge(c, 500, x => 26 + 10 * per(x, 3), '#e2ebf5'); },
  },
  lago: {
    longe: c => { peaks(c, 330, 110, 0.7, '#bdd0e4', '#a2b9d2', '#f4f9ff'); c.fillStyle = '#d8ecf8'; c.fillRect(0, 330, BG_W, BG_H - 330); c.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 0; x < BG_W; x += 64) c.fillRect(x, 340 + (x % 3) * 6, 40, 2); },
    meio: c => { const r = seeded(21); ridge(c, 420, x => 18 + 6 * per(x, 3), '#c4d8ea'); for (let i = 0; i < 5; i++) { const x = r() * BG_W; wrap(c, x, 60, xx => { rect(c, xx - 22, 380, 44, 30, '#8a5f3a'); poly(c, [xx - 28, 382, xx, 362, xx + 28, 382], '#f4f9ff'); }); } for (let i = 0; i < 20; i++) { const x = r() * BG_W; c.strokeStyle = '#7e9e98'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 410); c.lineTo(x + 2, 380 + r() * 14); c.stroke(); } },
    perto: c => { ridge(c, 490, x => 20 + 18 * Math.abs(per(x, 6, 0.3)) + 6 * per(x, 13), '#cfe9f6', '#8cc4e8'); },
  },
  ruinas: {
    longe: c => { peaks(c, 320, 120, 0.2, '#b6c4d6', '#98a9bf', '#eef3fa'); const r = seeded(31); for (let i = 0; i < 4; i++) { const x = r() * BG_W; wrap(c, x, 40, xx => { rect(c, xx - 14, 200 + r() * 40, 28, 160, '#98a9bf', null); poly(c, [xx - 18, 210, xx, 180, xx + 18, 210], '#98a9bf', null); }); } },
    meio: c => { const r = seeded(37); ridge(c, 410, x => 30 + 10 * per(x, 3), '#d0dae6'); for (let i = 0; i < 10; i++) { const x = r() * BG_W, h = 60 + r() * 70; wrap(c, x, 20, xx => { rect(c, xx - 9, 400 - h, 18, h, '#a9b6c6'); rect(c, xx - 12, 400 - h - 6, 24, 6, '#c3cfdc'); }); } },
    perto: c => { ridge(c, 480, x => 30 + 12 * per(x, 4, 1), '#e4ebf3'); const r = seeded(41); for (let i = 0; i < 5; i++) { const x = r() * BG_W; wrap(c, x, 60, xx => { c.save(); c.translate(xx, 470); c.rotate(-0.2 + r() * 0.4); rect(c, -50, -14, 100, 22, '#8c9aae'); c.restore(); }); } },
  },
  vila: {
    longe: c => { ridge(c, 340, x => 60 + 30 * per(x, 2) + 14 * per(x, 5), '#b4c6da'); rect(c, 700, 220, 22, 90, '#98a9bf', null); poly(c, [692, 224, 711, 196, 730, 224], '#98a9bf', null); },
    meio: c => { const r = seeded(51); ridge(c, 430, () => 10, '#d4dee9'); for (let x = 20; x < BG_W; x += 90 + r() * 40) { const w = 60 + r() * 30, h = 50 + r() * 40, top = 420 - h; rect(c, x, top, w, h, r() > 0.5 ? '#8a5f3a' : '#a07a52'); poly(c, [x - 8, top + 2, x + w / 2, top - 30, x + w + 8, top + 2], '#f4f9ff'); rect(c, x + w / 2 - 7, top + 14, 14, 12, '#f2c14e'); } },
    perto: c => { ridge(c, 490, x => 20 + 8 * per(x, 5), '#e8eef6'); c.strokeStyle = '#6b4428'; c.lineWidth = 4; for (let x = 0; x < BG_W; x += 32) { c.beginPath(); c.moveTo(x, 470); c.lineTo(x, 440); c.stroke(); } c.beginPath(); c.moveTo(0, 448); c.lineTo(BG_W, 448); c.stroke(); },
  },
  'vale-ursos': {
    longe: c => { ridge(c, 330, x => 160 + 60 * tri(x / 512 + 0.25) + 20 * per(x, 7), '#a8b8cc'); c.fillStyle = '#e6fbff'; for (const x of [210, 640]) c.fillRect(x, 190, 10, 120); },
    meio: c => { const r = seeded(61); ridge(c, 400, x => 50 + 30 * per(x, 3, 0.5) + 12 * per(x, 8), '#c3cfdd'); for (let i = 0; i < 3; i++) { const x = r() * BG_W; wrap(c, x, 40, xx => { c.fillStyle = '#273242'; c.beginPath(); c.ellipse(xx, 390, 24, 18, 0, Math.PI, 0); c.fill(); }); } },
    perto: c => { ridge(c, 480, x => 40 + 24 * Math.abs(per(x, 5)) + 8 * per(x, 11), '#dfe7f1'); },
  },
  baia: {
    longe: c => { c.fillStyle = '#5ac6cc'; c.fillRect(0, 340, BG_W, BG_H - 340); const r = seeded(71); for (let i = 0; i < 5; i++) { const x = r() * BG_W; wrap(c, x, 50, xx => poly(c, [xx - 40, 342, xx - 10, 300 - r() * 30, xx + 20, 312, xx + 40, 342], '#e6f6fc', null)); } c.fillStyle = 'rgba(255,255,255,.5)'; for (let x = 0; x < BG_W; x += 48) c.fillRect(x, 352 + (x % 5) * 4, 24, 2); },
    meio: c => { c.fillStyle = '#3fb8be'; c.fillRect(0, 420, BG_W, BG_H - 420); ridge(c, 430, x => Math.max(0, 70 * per(x, 2, 0.7) + 20 * per(x, 9)), '#d6e2ec', '#8fa8c4'); },
    perto: c => { ridge(c, 500, x => 20 + 26 * Math.abs(per(x, 4, 1)), '#4a5668'); ridge(c, 500, x => 14 + 26 * Math.abs(per(x, 4, 1)) - 12, '#e8f0f8'); },
  },
  cordilheira: {
    longe: c => { peaks(c, 330, 260, 0.05, '#aebfd4', '#8ea4be', '#ffffff'); },
    meio: c => { peaks(c, 410, 150, 0.6, '#c8d6e6', '#a4b6cb', '#f8fbff'); c.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 0; x < BG_W; x += 128) c.fillRect(x + 30, 270, 70, 4); },
    perto: c => { ridge(c, 490, x => 50 + 40 * tri(x / 170 + 0.2), '#7f90a6'); ridge(c, 500, x => 30 + 20 * per(x, 6), '#e6eef8'); },
  },
};

export function paintLayer(biome: string, layer: LayerName): Painter {
  const set = LAYERS[biome] ?? LAYERS.encosta;
  return set[layer] ?? LAYERS.encosta[layer]!;
}

export function paintStars(c: Ctx, w: number, h: number) {
  const r = seeded(3);
  for (let i = 0; i < 160; i++) { const s = r() < 0.12 ? 2 : 1; c.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; c.fillRect(Math.floor(r() * w), Math.floor(r() * h), s, s); }
}
export function paintAurora(c: Ctx, w: number, h: number) {
  for (let band = 0; band < 3; band++) {
    for (let x = 0; x < w; x += 2) {
      const y = h * 0.25 + band * 18 + Math.sin((x / w) * Math.PI * 2 * (2 + band) + band) * 22 + Math.sin((x / w) * Math.PI * 2 * 5) * 8;
      const g = c.createLinearGradient(0, y, 0, y + 70);
      g.addColorStop(0, 'rgba(122,240,194,0)'); g.addColorStop(0.3, `rgba(122,240,194,${0.5 - band * 0.12})`); g.addColorStop(0.75, 'rgba(110,170,255,.25)'); g.addColorStop(1, 'rgba(110,170,255,0)');
      c.fillStyle = g; c.fillRect(x, y, 2, 70);
    }
  }
}
export function paintMoon(c: Ctx, w: number) {
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(240,236,220,.35)'); g.addColorStop(1, 'rgba(240,236,220,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
  c.fillStyle = '#f0ecdc'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.2, 0, Math.PI * 2); c.fill();
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(w / 2 + w * 0.1, w / 2 - w * 0.06, w * 0.18, 0, Math.PI * 2); c.fill(); c.globalCompositeOperation = 'source-over';
}
export function paintSun(c: Ctx, w: number) {
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.18, 'rgba(255,244,214,1)'); g.addColorStop(0.22, 'rgba(255,230,180,.5)'); g.addColorStop(1, 'rgba(255,220,170,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
}
export function paintClouds(c: Ctx, w: number, h: number) {
  const r = seeded(9);
  for (let i = 0; i < 7; i++) {
    const x = r() * w, y = 20 + r() * h * 0.5, s = 30 + r() * 40;
    wrap(c, x, s * 3, xx => { c.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(xx + k * s * 0.5, y - Math.sin(k) * s * 0.3, s * 0.6, s * 0.38, 0, 0, 7); c.fill(); } });
  }
}

// ---------- Markers on the way (F2: marcos-e-portais) ----------
export const MARKER_ART: Record<'portal' | 'placa' | 'recorde', Sprite> = {
  portal: {
    w: 190, h: 150, ox: 95, oy: 148,
    draw: c => {
      rect(c, 14, 30, 14, 118, '#6b4428'); rect(c, 162, 30, 14, 118, '#6b4428');
      rect(c, 4, 26, 182, 14, '#8a5f3a'); snowCap(c, 4, 186, 24, 9);
      c.fillStyle = '#efe0bf'; c.strokeStyle = INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(34, 42); c.lineTo(156, 42); c.lineTo(156, 86); c.lineTo(95, 98); c.lineTo(34, 86); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#5cc8f0'; c.beginPath(); c.moveTo(95, 4); c.lineTo(104, 22); c.lineTo(95, 30); c.lineTo(86, 22); c.closePath(); c.fill(); c.stroke();
    },
  },
  placa: { w: 60, h: 70, ox: 20, oy: 68, draw: c => { rect(c, 16, 22, 8, 46, '#6b4428'); poly(c, [2, 6, 50, 6, 58, 18, 50, 30, 2, 30], '#a07a52'); snowCap(c, 2, 52, 4, 6); } },
  recorde: { w: 40, h: 120, ox: 8, oy: 118, draw: c => { rect(c, 5, 6, 5, 112, '#3b2717', null); poly(c, [10, 8, 38, 16, 10, 30], '#f2c14e', '#b8862b', 1.5); c.fillStyle = '#fff6d6'; c.fillRect(14, 15, 10, 2); } },
};
