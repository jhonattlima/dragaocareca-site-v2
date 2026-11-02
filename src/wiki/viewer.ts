// One way to move around every atlas map: drag, pinch, wheel, double tap, buttons and keyboard.
// The art and the markers are two layers that share a transform; markers keep their size on screen.
// The mist lives in screen space between them, so it stays light on phones however large the map is.
import {fogMask,type FogClearing} from './fog';
export type {FogClearing} from './fog';

type Viewer = HTMLElement & { focusMap?: (xPercent: number, yPercent: number, zoom?: number) => void };

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initMapViewers(root: ParentNode = document) {
  root.querySelectorAll<Viewer>('[data-map-viewer]').forEach(setup);
}

function setup(el: Viewer) {
  if (el.dataset.ready) return;
  const viewport = el.querySelector<HTMLElement>('[data-map-viewport]');
  if (!viewport) return;
  el.dataset.ready = 'true';
  const layers = [...el.querySelectorAll<HTMLElement>('[data-map-layer]')];
  const markers = [...el.querySelectorAll<HTMLElement>('[data-map-marker]')];
  const fog = el.querySelector<HTMLElement>('[data-map-fog]');
  const clearings: FogClearing[] = fog ? JSON.parse(fog.dataset.clear ?? '[]') : [];
  const W = Number(el.dataset.width), H = Number(el.dataset.height);
  const start = el.dataset.start === 'fit' ? 'fit' : 'cover';
  const startZoom = Number(el.dataset.zoom ?? 1);
  // On tall phones "cover" can mean a tiny slice of a wide map; this caps the opening zoom, relative to the whole map.
  const startCap = Number(el.dataset.startCap ?? Infinity);
  const zoomLimit = Number(el.dataset.maxZoom ?? Infinity);
  // The same cap measured against "cover", for maps that open from "fit" and must not fill a wide screen.
  const coverCap = Number(el.dataset.coverCap ?? Infinity);
  const focusX = Number(el.dataset.focusX ?? 50), focusY = Number(el.dataset.focusY ?? 50);
  // How far past the art the map may travel, as a share of the screen. Misty maps can drift into the unknown.
  const slack = Number(el.dataset.slack ?? 0);
  let scale = 1, x = 0, y = 0, fit = 1, cover = 1, minScale = 1, maxScale = 2;
  let frame = 0, tween = 0;

  const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
  const measure = () => {
    fit = Math.min(viewport.clientWidth / W, viewport.clientHeight / H);
    cover = Math.max(viewport.clientWidth / W, viewport.clientHeight / H);
    minScale = fit * (slack ? .8 : 1);
    maxScale = Math.min(Math.max(2, cover * 4), fit * zoomLimit);
  };
  // A map smaller than the screen stays centred; a larger one stops at its edges, plus any slack.
  const range = (view: number, shown: number) => {
    const margin = view * slack + (shown > view ? 12 : 0);
    return shown <= view ? [(view - shown) / 2 - margin, (view - shown) / 2 + margin] : [view - shown - margin, margin];
  };
  const bound = () => {
    const [left, right] = range(viewport.clientWidth, W * scale);
    const [top, bottom] = range(viewport.clientHeight, H * scale);
    x = clamp(x, left, right);
    y = clamp(y, top, bottom);
  };
  const paint = () => {
    frame = 0;
    bound();
    const transform = `translate(${x}px, ${y}px) scale(${scale})`;
    layers.forEach(layer => { layer.style.transform = transform; });
    const inverse = String(1 / scale);
    markers.forEach(marker => { marker.style.scale = inverse; });
    if (fog) {
      fog.style.setProperty('--fog-mask',fogMask(clearings,W,H,scale,x,y));
      fog.style.setProperty('--fog-fringe-mask',fogMask(clearings,W,H,scale,x,y,true));
      // The mist travels with the ground while you drag, so it reads as part of the world.
      fog.style.setProperty('--fog-x', `${x % 1024}px`);
      fog.style.setProperty('--fog-y', `${y % 1024}px`);
    }
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const center = (px: number, py: number, nextScale: number) => {
    scale = clamp(nextScale, minScale, maxScale);
    x = viewport.clientWidth / 2 - px / 100 * W * scale;
    y = viewport.clientHeight / 2 - py / 100 * H * scale;
  };
  const animate = (target: { scale: number; x: number; y: number }) => {
    cancelAnimationFrame(tween);
    if (reducedMotion()) { ({ scale, x, y } = target); schedule(); return; }
    const from = { scale, x, y }, began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / 420), ease = 1 - (1 - t) ** 3;
      scale = from.scale + (target.scale - from.scale) * ease;
      x = from.x + (target.x - from.x) * ease;
      y = from.y + (target.y - from.y) * ease;
      paint();
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  };
  const zoomAt = (next: number, clientX: number, clientY: number, smooth = false) => {
    const rect = viewport.getBoundingClientRect();
    const localX = clientX - rect.left, localY = clientY - rect.top;
    const imageX = (localX - x) / scale, imageY = (localY - y) / scale;
    const target = clamp(next, minScale, maxScale);
    const goal = { scale: target, x: localX - imageX * target, y: localY - imageY * target };
    if (smooth) animate(goal); else { ({ scale, x, y } = goal); schedule(); }
  };
  const zoomCenter = (factor: number) => {
    const rect = viewport.getBoundingClientRect();
    zoomAt(scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2, true);
  };
  const frameAll = () => {
    const goal = { scale: fit, x: (viewport.clientWidth - W * fit) / 2, y: (viewport.clientHeight - H * fit) / 2 };
    animate(goal);
  };
  el.focusMap = (px, py, zoom = 1.5) => {
    const saved = { scale, x, y };
    center(px, py, cover * zoom);
    const goal = { scale, x, y };
    ({ scale, x, y } = saved);
    animate(goal);
  };

  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { distance: number; scale: number; imageX: number; imageY: number } | null = null;
  let lastTap = { time: 0, x: 0, y: 0 };
  const pair = () => [...pointers.values()];
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const beginPinch = () => {
    const [a, b] = pair(); if (!a || !b) return;
    const rect = viewport.getBoundingClientRect();
    const midX = (a.x + b.x) / 2 - rect.left, midY = (a.y + b.y) / 2 - rect.top;
    pinch = { distance: Math.max(1, distance(a, b)), scale, imageX: (midX - x) / scale, imageY: (midY - y) / scale };
  };
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if ((event.target as Element).closest('[data-map-marker], a, button')) return;
    cancelAnimationFrame(tween);
    event.preventDefault();
    viewport.focus({ preventScroll: true });
    if (event.pointerType !== 'mouse' && pointers.size === 0) {
      const now = performance.now();
      if (now - lastTap.time < 300 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) {
        zoomAt(scale * 1.8, event.clientX, event.clientY, true);
        lastTap = { time: 0, x: 0, y: 0 };
        return;
      }
      lastTap = { time: now, x: event.clientX, y: event.clientY };
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-dragging');
    if (pointers.size === 2) beginPinch();
  });
  viewport.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId); if (!previous) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2) {
      if (!pinch) beginPinch();
      const [a, b] = pair(); if (!a || !b || !pinch) return;
      const rect = viewport.getBoundingClientRect();
      const midX = (a.x + b.x) / 2 - rect.left, midY = (a.y + b.y) / 2 - rect.top;
      scale = clamp(pinch.scale * distance(a, b) / pinch.distance, minScale, maxScale);
      x = midX - pinch.imageX * scale; y = midY - pinch.imageY * scale;
    } else { x += event.clientX - previous.x; y += event.clientY - previous.y; }
    schedule();
  });
  const endPointer = (event: PointerEvent) => {
    pointers.delete(event.pointerId); pinch = null;
    viewport.classList.toggle('is-dragging', pointers.size === 1);
  };
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('lostpointercapture', endPointer);
  viewport.addEventListener('dblclick', event => {
    if ((event.target as Element).closest('[data-map-marker], a, button')) return;
    zoomAt(scale * 1.8, event.clientX, event.clientY, true);
  });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    cancelAnimationFrame(tween);
    // Trackpads send small, frequent deltas; mouse wheels send large steps. Both zoom by the same feel.
    zoomAt(scale * Math.exp(-clamp(event.deltaY, -60, 60) / 300), event.clientX, event.clientY);
  }, { passive: false });
  viewport.addEventListener('keydown', event => {
    const delta = 60;
    if (event.key === 'ArrowLeft') x += delta;
    else if (event.key === 'ArrowRight') x -= delta;
    else if (event.key === 'ArrowUp') y += delta;
    else if (event.key === 'ArrowDown') y -= delta;
    else if (event.key === '+' || event.key === '=') { zoomCenter(1.3); event.preventDefault(); return; }
    else if (event.key === '-') { zoomCenter(1 / 1.3); event.preventDefault(); return; }
    else if (event.key === '0') { frameAll(); event.preventDefault(); return; }
    else return;
    event.preventDefault(); schedule();
  });
  el.querySelectorAll<HTMLButtonElement>('[data-map-zoom]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.mapZoom === 'fit') frameAll();
    else zoomCenter(button.dataset.mapZoom === 'in' ? 1.4 : 1 / 1.4);
  }));

  let sized = false, previousWidth=0, previousHeight=0;
  new ResizeObserver(() => {
    const ratio = scale / (cover || 1);
    const cx = ((previousWidth || viewport.clientWidth) / 2 - x) / scale / W * 100, cy = ((previousHeight || viewport.clientHeight) / 2 - y) / scale / H * 100;
    previousWidth=viewport.clientWidth; previousHeight=viewport.clientHeight;
    measure();
    if (!sized) {
      sized = true;
      center(focusX, focusY, Math.min((start === 'fit' ? fit : cover) * startZoom, fit * startCap, cover * coverCap));
      // ?local=Name centres on a point and opens it; ?foco=Name only centres on it.
      const params = new URLSearchParams(location.search);
      const open = params.get('local'), wanted = open ?? params.get('foco');
      const marker = wanted ? markers.find(item => item.dataset.name === wanted) : null;
      if (marker) {
        center(parseFloat(marker.style.getPropertyValue('--x')), parseFloat(marker.style.getPropertyValue('--y')), cover * 1.4);
        paint();
        el.classList.add('is-ready');
        if (open) setTimeout(() => marker.click(), 60);
        return;
      }
    } else center(cx, cy, cover * ratio);
    paint();
    el.classList.add('is-ready');
  }).observe(viewport);
}
