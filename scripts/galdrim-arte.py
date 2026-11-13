#!/usr/bin/env python3
"""Galdrim na Neve: turns the raw art from docs/galdrim-na-neve/arte/entregas into what the game loads.

    python3 scripts/galdrim-arte.py            # process everything delivered so far
    python3 scripts/galdrim-arte.py --preview=DIR   # also write the atlas pages on a dark backdrop to DIR

Needs Pillow (with WebP) and numpy. The raw images are 1-3 MB each and stay out of git; the game commits only
the output in src/arcade/galdrim/assets/final:

    sprites-<n>.webp + sprites.json   every sprite and animation frame, packed in 2048 px pages
    bg-<biome>-<layer>.webp           the parallax layers, sky cut out, edges made to tile
    bg-clouds.webp                    the cloud band
    ui-icons.webp                     the 12 interface icons on a 4x3 grid of 96 px cells
    ui-portraits.webp                 Galdrim's six faces on a 3x2 grid of 160 px cells
    capa-paisagem.webp, capa-retrato.webp   the key art behind the loading menu

A sheet the generator saved under another name is found through SOURCES below (the manifest name wins when
both exist). Anything not delivered yet keeps its procedural stand-in in the game.
"""
from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'docs/galdrim-na-neve/arte/entregas'
OUT = ROOT / 'src/arcade/galdrim/assets/final'

# Codex saved the sheets as exec-<id>.png; this is which is which (checked by eye, 2026-11-12).
SOURCES = {
    'galdrim-esqui-poses.png': 'exec-d6ea4d26', 'galdrim-tombos-e-itens.png': 'exec-366fe7e0',
    'magia-gelo.png': 'exec-6bbecd60', 'efeitos-neve.png': 'exec-92c8ba06', 'coletaveis.png': 'exec-af693da0',
    'obstaculos-comuns.png': 'exec-1ea24524', 'floresta-objetos.png': 'exec-7d78dff1',
    'fundo-encosta-longe.png': 'exec-0352e116', 'fundo-encosta-meio.png': 'exec-79c50006', 'fundo-encosta-perto.png': 'exec-b1623504',
    'fundo-floresta-longe.png': 'exec-20d976be', 'fundo-floresta-meio.png': 'exec-8fcc7e68', 'fundo-floresta-perto.png': 'exec-a62436b6',
    'fundo-lago-longe.png': 'exec-dd40ba10', 'fundo-lago-meio.png': 'exec-7bcde89b', 'fundo-lago-perto.png': 'exec-2f22fa62',
    'texturas-terreno.png': 'exec-0c9ff571', 'bordas-terreno.png': 'exec-31bd6849', 'icones.png': 'exec-380be6b6',
    'lago-objetos.png': 'exec-4d75e85b', 'ruinas-objetos.png': 'exec-ac370f9a', 'vila-objetos.png': 'exec-aadb1151',
    'vale-ursos-objetos.png': 'exec-44e57a65', 'baia-objetos.png': 'exec-57eae7e2', 'cordilheira-objetos.png': 'exec-6472aa1f',
    'fundo-ruinas-longe.png': 'exec-07aaabe0', 'fundo-ruinas-meio.png': 'exec-945ffae0', 'fundo-ruinas-perto.png': 'exec-8dfa7440',
    'fundo-vila-longe.png': 'exec-bb46d478', 'fundo-vila-meio.png': 'exec-49524a0c', 'fundo-vila-perto.png': 'exec-8014ef6a',
    'fundo-vale-ursos-longe.png': 'exec-d59b7dfb', 'fundo-vale-ursos-meio.png': 'exec-af12d9c2', 'fundo-vale-ursos-perto.png': 'exec-f92ed26e',
    'fundo-baia-longe.png': 'exec-eacaa78e', 'fundo-baia-meio.png': 'exec-8c9b93ea', 'fundo-baia-perto.png': 'exec-2230ea82',
    'fundo-cordilheira-longe.png': 'exec-bfab41c4', 'fundo-cordilheira-meio.png': 'exec-772117f8', 'fundo-cordilheira-perto.png': 'exec-ca43aa88',
    'nuvens.png': 'exec-eff5ab89',
    'marcos-e-portais.png': 'exec-ce136fcd', 'galdrim-retratos.png': 'exec-61881c2b',
    'capa-paisagem.png': 'exec-0ce85b2d', 'capa-retrato.png': 'exec-f101bddd',
}

TPU = 2.5          # texture pixels per world unit for sprites (crisp up to a 1440p screen)
TPU_FX = 2.0       # effects and small things
TPU_BIG = 1.6      # big scenery and wide effects (soft enough to scale up)
PAGE = 2048
PAD = 2


def source(name: str) -> Path | None:
    p = RAW / name
    if p.exists():
        return p
    pre = SOURCES.get(name)
    if pre:
        hits = sorted(RAW.glob(pre + '*.png'))
        if hits:
            return hits[0]
    return None


# ---------- Cutting the magenta out ----------
def key_out(img: Image.Image) -> np.ndarray:
    """RGBA array with the flat magenta made transparent and its fringe un-mixed from the edge pixels."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                      # how magenta a pixel is: 255 for the backdrop, <= 0 for art
    alpha = (m < 150).astype(np.float32)          # pixel art: hard edges
    f = np.clip(m / 255.0, 0, 0.85)[..., None]    # share of magenta mixed into an edge pixel
    fix = (m > 24)[..., None] & (alpha[..., None] > 0)
    M = np.array([255, 0, 255], np.float32)
    rgb = np.where(fix, (a - f * M) / (1 - f), a)
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    out[alpha == 0, :3] = 0
    return out


def drop_specks(rgba: np.ndarray, min_area: int) -> np.ndarray:
    """Removes stray opaque specks smaller than min_area pixels (noise in the backdrop)."""
    lab, n, areas = label(rgba[..., 3] > 0)
    small = np.zeros(n + 1, bool)
    small[1:] = np.array(areas[1:]) < min_area
    rgba = rgba.copy()
    rgba[small[lab]] = 0
    return rgba


def label(mask: np.ndarray):
    """Connected components (8-way) of a boolean mask: (labels, count, areas). Pure Python BFS on runs."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    n = 0
    areas = [0]
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if lab[y0, x0]:
            continue
        n += 1
        area = 0
        q = deque([(y0, x0)])
        lab[y0, x0] = n
        while q:
            y, x = q.popleft()
            area += 1
            for dy in (-1, 0, 1):
                yy = y + dy
                if yy < 0 or yy >= h:
                    continue
                for dx in (-1, 0, 1):
                    xx = x + dx
                    if 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        q.append((yy, xx))
        areas.append(area)
    return lab, n, areas


def blobs(rgba: np.ndarray, grow: int = 3, step: int = 2):
    """Groups of opaque pixels (fragments closer than `grow` coarse pixels join): list of (cx, cy, mask)."""
    h, w = rgba.shape[:2]
    op = rgba[..., 3] > 0
    hh, ww = (h + step - 1) // step, (w + step - 1) // step
    pad = np.zeros((hh * step, ww * step), bool)
    pad[:h, :w] = op
    coarse = pad.reshape(hh, step, ww, step).any(axis=(1, 3))
    grown = coarse.copy()
    for _ in range(grow):
        g2 = grown.copy()
        g2[1:, :] |= grown[:-1, :]; g2[:-1, :] |= grown[1:, :]
        g2[:, 1:] |= grown[:, :-1]; g2[:, :-1] |= grown[:, 1:]
        grown = g2
    lab, n, _ = label(grown)
    full = np.repeat(np.repeat(lab, step, 0), step, 1)[:h, :w]
    full[~op] = 0
    out = []
    for i in range(1, n + 1):
        m = full == i
        cnt = int(m.sum())
        if cnt < 12:
            continue
        ys, xs = np.nonzero(m)
        out.append((float(xs.mean()), float(ys.mean()), m, cnt))
    return out


def cells(rgba: np.ndarray, cols: int, rows: int, min_area: int = 30):
    """Each grid cell's own pixels (fragments go to the cell holding their centre): list of RGBA arrays, full size."""
    h, w = rgba.shape[:2]
    acc = [np.zeros((h, w), bool) for _ in range(cols * rows)]
    for cx, cy, m, cnt in blobs(rgba):
        if cnt < min_area:
            continue
        c = min(cols - 1, int(cx / (w / cols)))
        r = min(rows - 1, int(cy / (h / rows)))
        acc[r * cols + c] |= m
    out = []
    for m in acc:
        part = rgba.copy()
        part[~m] = 0
        out.append(part)
    return out


def bbox(rgba: np.ndarray):
    ys, xs = np.nonzero(rgba[..., 3] > 0)
    if not len(xs):
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def shrink(rgba: np.ndarray, size: tuple[int, int]) -> Image.Image:
    """Resizes with premultiplied alpha (no dark halos) and hardens the alpha again."""
    im = Image.fromarray(rgba, 'RGBA').convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
    a = np.asarray(im).copy()
    a[..., 3] = np.where(a[..., 3] > 110, 255, np.where(a[..., 3] > 40, a[..., 3], 0))
    return Image.fromarray(a, 'RGBA')


# ---------- Frames ----------
FRAMES: dict[str, dict] = {}     # key -> {img, ox, oy, s}   (ox, oy: origin as fractions; s: world units per texture px)
EXTRA: dict[str, dict] = {}      # data the scene reads besides the frames (orb points of the poses, ...)


def add(key: str, part: np.ndarray, world: float, fit: str = 'h', anchor=('c', 'b'), tpu: float = TPU, box=None):
    """Crops one drawing and stores it scaled so its height (fit='h') or width (fit='w') is `world` units."""
    bb = box or bbox(part)
    if bb is None:
        print(f'  ! {key}: empty cell')
        return None
    x0, y0, x1, y1 = bb
    crop = part[y0:y1, x0:x1]
    span = (y1 - y0) if fit == 'h' else (x1 - x0)
    k = world / span                                  # world units per source pixel
    tw, th = max(1, round((x1 - x0) * k * tpu)), max(1, round((y1 - y0) * k * tpu))
    img = shrink(crop, (tw, th))
    ax, ay = anchor
    ox = {'c': 0.5, 'l': 0.0, 'r': 1.0}.get(ax, ax) if isinstance(ax, str) else ax
    oy = {'c': 0.5, 't': 0.0, 'b': 1.0}.get(ay, ay) if isinstance(ay, str) else ay
    FRAMES[key] = {'img': img, 'ox': round(float(ox), 4), 'oy': round(float(oy), 4), 's': round(1 / tpu, 5)}
    return {'k': k, 'bb': bb}


def alias(key: str, of: str, scale: float = 1):
    f = FRAMES.get(of)
    if f:
        FRAMES[key] = {**f, 's': round(f['s'] * scale, 5), 'alias': of}


def sheet(name: str, cols: int, rows: int):
    p = source(name)
    if not p:
        print(f'- {name}: not delivered yet')
        return None
    print(f'+ {name}  ({p.name})')
    rgba = drop_specks(key_out(Image.open(p)), 6)
    return cells(rgba, cols, rows)


def row_box(parts: list[np.ndarray], cols: int, w: int):
    """One box for a whole animation row, relative to each cell, so every frame shares size and anchor."""
    cw = w / cols
    boxes = []
    for i, p in enumerate(parts):
        bb = bbox(p)
        if bb:
            off = round(i * cw)
            boxes.append((bb[0] - off, bb[1], bb[2] - off, bb[3]))
    if not boxes:
        return None
    return min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)


def anim(prefix: str, parts: list[np.ndarray], cols: int, world: float, fit='h', anchor=('c', 'c'), tpu=TPU_FX):
    w = parts[0].shape[1]
    rb = row_box(parts, cols, w)
    if rb is None:
        return
    cw = w / cols
    # Same scale for all frames: measured on the shared box.
    span = (rb[3] - rb[1]) if fit == 'h' else (rb[2] - rb[0])
    for i, p in enumerate(parts):
        off = round(i * cw)
        box = (max(0, rb[0] + off), rb[1], min(w, rb[2] + off), rb[3])
        sub = p.copy()
        k = world / span
        x0, y0, x1, y1 = box
        crop = sub[y0:y1, x0:x1]
        img = shrink(crop, (max(1, round((x1 - x0) * k * tpu)), max(1, round((y1 - y0) * k * tpu))))
        FRAMES[f'{prefix}-{i}'] = {'img': img, 'ox': 0.5 if anchor[0] == 'c' else anchor[0], 'oy': 0.5 if anchor[1] == 'c' else (1.0 if anchor[1] == 'b' else anchor[1]), 's': round(1 / tpu, 5)}


# ---------- Galdrim ----------
def galdrim():
    parts = sheet('galdrim-esqui-poses.png', 5, 3)
    if parts:
        names = ['glide-0', 'glide-1', 'tuck', 'push', 'windup', 'takeoff', 'air', 'flip', 'land', 'grind', 'cast-0', 'cast-1', 'wobble', 'cheer', 'look']
        # One scale for every pose, from the glide pose (head to ski = 74 units, a bit taller than the old sprite).
        g = bbox(parts[0])
        k = 74 / (g[3] - g[1])
        for name, p in zip(names, parts):
            bb = bbox(p)
            if not bb:
                continue
            x0, y0, x1, y1 = bb
            # Feet point: centre of the skis (the lowest 7% of the drawing), bottom edge.
            band = p[max(y0, y1 - max(6, int((y1 - y0) * 0.07))):y1, x0:x1, 3] > 0
            xs = np.nonzero(band.any(axis=0))[0]
            fx = (xs.min() + xs.max()) / 2 if len(xs) else (x1 - x0) / 2
            if name in ('flip',):
                fx = (x1 - x0) / 2
            tw, th = round((x1 - x0) * k * TPU), round((y1 - y0) * k * TPU)
            FRAMES[f'gal-{name}'] = {'img': shrink(p[y0:y1, x0:x1], (tw, th)), 'ox': round(fx / (x1 - x0), 4), 'oy': 1.0, 's': round(1 / TPU, 5)}
            # The orb: the roundest big blob of bright pale-cyan pixels, in units from the feet point.
            rgb = p[y0:y1, x0:x1, :3].astype(int)
            bright = (rgb[..., 2] > 215) & (rgb[..., 1] > 195) & (rgb.sum(axis=2) > 600) & (p[y0:y1, x0:x1, 3] > 0)
            lab, n, areas = label(bright)
            best, score = None, 0.0
            for i in range(1, n + 1):
                if areas[i] < 25:
                    continue
                ys_, xs_ = np.nonzero(lab == i)
                bw, bh = xs_.max() - xs_.min() + 1, ys_.max() - ys_.min() + 1
                sc = areas[i] * (min(bw, bh) / max(bw, bh)) ** 2 * (areas[i] / (bw * bh))
                if sc > score:
                    best, score = (float(xs_.mean()), float(ys_.mean())), sc
            if best:
                EXTRA.setdefault('orb', {})[f'gal-{name}'] = [round((best[0] - fx) * k, 1), round((best[1] - (y1 - y0)) * k, 1)]
        EXTRA['galScale'] = round(k, 5)
    parts = sheet('galdrim-tombos-e-itens.png', 4, 2)
    if parts:
        sizes = [('tumble-0', 66), ('tumble-1', 56), ('tumble-2', 58), ('faceplant', 68), ('dazed-0', 62), ('dazed-1', 70)]
        for (name, hgt), p in zip(sizes, parts[:6]):
            add(f'gal-{name}', p, hgt, 'h', ('c', 'b' if name.startswith(('dazed', 'faceplant')) else 'c'))
        add('ski', parts[6], 88, 'w', ('c', 'c'))
        add('staff', parts[7], 76, 'h', ('c', 'c'))


# ---------- Magic, snow and pickups ----------
def effects():
    parts = sheet('magia-gelo.png', 6, 5)
    if parts:
        anim('fx-bolt', parts[0:6], 6, 64, 'w', ('c', 'c'))
        anim('fx-hit', parts[6:12], 6, 96, 'h', ('c', 'c'), TPU_BIG)
        for name, p in zip(['start', 'mid-0', 'mid-1', 'end', 'crack', 'break'], parts[12:18]):
            add(f'br-{name}', p, 18, 'h', ('c', 0.35), TPU_FX)
        anim('fx-trail', parts[18:24], 6, 28, 'h', ('c', 'c'))
        anim('fx-aura', parts[24:30], 6, 120, 'h', ('c', 'c'), TPU_BIG)
    parts = sheet('efeitos-neve.png', 6, 6)
    if parts:
        anim('fx-spray', parts[0:6], 6, 40, 'w', (0.85, 'b'))
        anim('fx-dust', parts[6:12], 6, 90, 'w', ('c', 'b'), TPU_BIG)
        anim('fx-boom', parts[12:18], 6, 130, 'w', ('c', 'c'), TPU_BIG)
        for i, p in enumerate(parts[18:24]):
            add(f'fx-puff-{i}', p, 14, 'h', ('c', 'c'), TPU_FX)
        for i, p in enumerate(parts[24:30]):
            add(f'fx-icespark-{i}', p, 14, 'h', ('c', 'c'), TPU_FX)
        for i, p in enumerate(parts[30:36]):
            add(f'fx-chunk-{i}', p, 10, 'h', ('c', 'c'), TPU_FX)
    parts = sheet('coletaveis.png', 6, 4)
    if parts:
        anim('pk-cristal', parts[0:6], 6, 26, 'h', ('c', 'c'), TPU)
        anim('pk-raro', parts[6:12], 6, 34, 'h', ('c', 'c'), TPU)
        anim('pk-runa', parts[12:18], 6, 32, 'h', ('c', 'c'), TPU)
        anim('fx-collect', parts[18:24], 6, 60, 'h', ('c', 'c'))


# ---------- Obstacles and things along the way ----------
def things():
    P = sheet('obstaculos-comuns.png', 4, 2)
    if P:
        add('ob-pedra-p', P[0], 38, 'w')
        add('ob-pedra-g', P[1], 56, 'w')
        add('dc-tronco-caido', P[2], 96, 'w', ('c', 'b'), TPU_BIG)
        add('ob-boneco', P[3], 56, 'h')
        add('ob-boneco-quebrado', P[4], 52, 'w')
        add('ob-espinhos', P[5], 40, 'h')
        add('ob-treno', P[6], 54, 'w')
        add('mk-placa', P[7], 72, 'h', (0.42, 'b'))
        alias('dc-pedra-g', 'ob-pedra-g')
        alias('ob-rocha', 'ob-pedra-g', 0.92)
    P = sheet('floresta-objetos.png', 4, 2)
    if P:
        add('dc-pinheiro-a', P[0], 176, 'h', ('c', 'b'), TPU_BIG)
        add('dc-pinheiro-b', P[1], 116, 'h')
        add('ob-toco', P[2], 34, 'w')
        add('ob-tronco', P[3], 116, 'w')
        add('ob-galho', P[4], 88, 'w', (0.5, 0.75))
        add('dc-lenha', P[5], 64, 'w')
        add('dc-coruja', P[6], 52, 'h')
        add('dc-raposa', P[7], 44, 'h')
    P = sheet('lago-objetos.png', 4, 2)
    if P:
        add('dc-cabana', P[0], 104, 'h', ('c', 'b'), TPU_BIG)
        add('dc-buraco', P[1], 70, 'w', ('c', 0.7))
        add('dc-pescador', P[2], 56, 'h')
        add('ev-peixe', P[3], 40, 'h', ('c', 'c'))
        add('dc-juncos', P[4], 58, 'h')
        add('ob-placa-gelo', P[6], 40, 'h')
        add('ob-barril', P[7], 38, 'h')
    P = sheet('ruinas-objetos.png', 4, 2)
    if P:
        add('dc-arco', P[0], 156, 'h', ('c', 'b'), TPU_BIG)
        add('ob-coluna', P[1], 54, 'h')
        add('dc-coluna-b', P[2], 50, 'h')
        add('dc-pedra-runica', P[3], 70, 'h')
        add('dc-estatua', P[4], 84, 'h', ('c', 'b'), TPU_BIG)
        add('dc-escadaria', P[5], 110, 'w', ('c', 'b'), TPU_BIG)
        add('ob-muro', P[6], 132, 'w')
        add('dc-tocha', P[7], 62, 'h')
    P = sheet('vila-objetos.png', 4, 2)
    if P:
        add('dc-casa-a', P[0], 150, 'h', ('c', 'b'), TPU_BIG)
        add('dc-casa-b', P[1], 132, 'h', ('c', 'b'), TPU_BIG)
        add('dc-casa-c', P[2], 170, 'h', ('c', 'b'), TPU_BIG)
        add('dc-lampiao', P[4], 92, 'h')
        add('ob-carroca', P[5], 70, 'w')
        add('dc-poco', P[6], 70, 'h')
        add('dc-caixas', P[7], 56, 'h')
    P = sheet('vale-ursos-objetos.png', 4, 2)
    if P:
        add('ob-urso', P[0], 78, 'w')
        add('ob-urso-1', P[1], 78, 'w')
        add('bear-0', P[2], 92, 'w')
        add('bear-1', P[3], 92, 'w')
        add('ob-urso-gelo', P[4], 76, 'h')
        add('dc-caverna', P[5], 124, 'h', ('c', 'b'), TPU_BIG)
        add('dc-arvore-retorcida', P[6], 124, 'h', ('c', 'b'), TPU_BIG)
        add('dc-colmeia', P[7], 70, 'h')
    P = sheet('baia-objetos.png', 4, 2)
    if P:
        add('dc-iceberg', P[3], 136, 'h', ('c', 'b'), TPU_BIG)
        add('ob-foca', P[4], 48, 'w')
        add('ob-foca-1', P[5], 48, 'w')
        add('ev-baleia', P[6], 120, 'w', ('c', 0.8), TPU_BIG)
    P = sheet('cordilheira-objetos.png', 4, 2)
    if P:
        add('dc-rocha-esculpida', P[0], 136, 'h', ('c', 'b'), TPU_BIG)
        add('dc-cranio', P[2], 176, 'h', ('c', 'b'), TPU_BIG)
        for i, p in enumerate(P[3:6]):
            add(f'avalanche-{i}', p, 360, 'h', (0.78, 0.97), 1.25)
        add('dc-totem', P[6], 74, 'h')
        add('dc-cristal-gigante', P[7], 124, 'h', ('c', 'b'), TPU_BIG)


# ---------- Terrain: tiles for the body of the slope and the lip along its surface ----------
SEG = 16          # the slope is sampled every 16 units: strips are cut in whole samples


def strip(key: str, rgba: np.ndarray, world_h: float, world_w: float | None, fade: float, band: int):
    """A horizontally tiling strip, `world_h` units tall, its width a whole number of samples."""
    bb = bbox(rgba)
    x0, y0, x1, y1 = bb
    rgba = seamless(rgba[y0:y1, x0:x1].copy(), band)
    h, w = rgba.shape[:2]
    k = world_h / h
    ww = world_w or w * k
    ww = max(SEG, round(ww / SEG) * SEG)
    im = Image.fromarray(rgba, 'RGBA').convert('RGBa').resize((round(ww * TPU_FX), round(world_h * TPU_FX)), Image.LANCZOS).convert('RGBA')
    a = np.asarray(im).copy()
    if fade:
        hh = a.shape[0]
        ramp = np.clip((hh - np.arange(hh)) / (hh * fade), 0, 1)[:, None]
        a[..., 3] = (a[..., 3] * ramp).astype(np.uint8)
    op = a[..., 3] > 128
    first = np.where(op.any(axis=0), op.argmax(axis=0), a.shape[0])
    FRAMES[key] = {'img': Image.fromarray(a, 'RGBA'), 'ox': 0.5, 'oy': 0.5, 's': round(1 / TPU_FX, 5)}
    EXTRA.setdefault('strips', {})[key] = {'top': round(float(np.median(first)) / a.shape[0], 3), 'w': ww, 'h': world_h}


def terrain():
    p = source('texturas-terreno.png')
    if p:
        print(f'+ texturas-terreno.png  ({p.name})')
        full = key_out(Image.open(p))
        h, w = full.shape[:2]
        # The four tiles touch each other: cut the quadrants, a few pixels in from the shared edges.
        P = []
        for r in range(2):
            for c in range(2):
                part = np.zeros_like(full)
                ys, xs = slice(r * h // 2 + 6, (r + 1) * h // 2 - 6), slice(c * w // 2 + 6, (c + 1) * w // 2 - 6)
                part[ys, xs] = full[ys, xs]
                P.append(part)
        for name, p in zip(['snow', 'ice', 'rock', 'roof'], P):
            strip(f'tx-{name}', p, 160 if name != 'roof' else 40, 160 if name != 'roof' else 48, 0, 48)
    p = source('bordas-terreno.png')
    if p:
        print(f'+ bordas-terreno.png  ({p.name})')
        rows = cells(key_out(Image.open(p)), 1, 4)
        for (name, hgt, fade), part in zip([('snow', 24, 0.3), ('ice', 18, 0.35), ('rock', 30, 0.3), ('roof', 30, 0)], rows):
            strip(f'rim-{name}', part, hgt, None, fade, 120)


# ---------- Packing ----------
FX_FIRST = ('fx-', 'pk-', 'gal-', 'ski', 'staff', 'br-')


def pack():
    keys = [k for k, f in FRAMES.items() if 'alias' not in f]
    # Effects, pickups and Galdrim go first so they land on page 0 together (a particle emitter draws from one
    # texture); then the rest, tallest first, into the lowest shelf with room on any page.
    keys.sort(key=lambda k: (0 if k.startswith(FX_FIRST) else 1, -FRAMES[k]['img'].height))
    pages: list[dict] = []
    place = {}
    for k in keys:
        im = FRAMES[k]['img']
        w, h = im.width + PAD * 2, im.height + PAD * 2
        spot = None
        for pi, pg in enumerate(pages):
            best = None
            for sh in pg['shelves']:
                if sh['h'] >= h and sh['x'] + w <= PAGE and (best is None or sh['h'] < best['h']):
                    best = sh
            if best is None and pg['y'] + h <= PAGE:
                best = {'y': pg['y'], 'h': h, 'x': 0}
                pg['shelves'].append(best)
                pg['y'] += h
            if best is not None:
                spot = (pi, best)
                break
        if spot is None:
            pages.append({'img': Image.new('RGBA', (PAGE, PAGE), (0, 0, 0, 0)), 'shelves': [], 'y': 0})
            sh = {'y': 0, 'h': h, 'x': 0}
            pages[-1]['shelves'].append(sh)
            pages[-1]['y'] = h
            spot = (len(pages) - 1, sh)
        pi, sh = spot
        pages[pi]['img'].paste(im, (sh['x'] + PAD, sh['y'] + PAD))
        place[k] = (pi, sh['x'] + PAD, sh['y'] + PAD, im.width, im.height)
        sh['x'] += w
    frames = {}
    for k, f in FRAMES.items():
        pg, px, py, pw, ph = place[f.get('alias', k)]
        frames[k] = [pg, px, py, pw, ph, f['ox'], f['oy'], f['s']]
    names = []
    for i, pg in enumerate(pages):
        name = f'sprites-{i}.webp'
        pg['img'].crop((0, 0, PAGE, max(64, pg['y']))).save(OUT / name, 'WEBP', quality=92, alpha_quality=100, method=6)
        names.append(name)
    return names, frames


# ---------- Backgrounds ----------
LAYER_TOP = {'longe': 0.16, 'meio': 0.36, 'perto': 0.52}   # where each layer's highest points sit in the band
BG_OUT_H = 720


def seamless(rgba: np.ndarray, band: int) -> np.ndarray:
    """Makes the image tile: the last `band` columns overlap the first ones and a min-cost seam joins them."""
    h, w = rgba.shape[:2]
    A = rgba[:, w - band:].astype(np.int32)       # end of the image
    B = rgba[:, :band].astype(np.int32)           # its start
    cost = np.abs(A - B).sum(axis=2).astype(np.float64)
    cost[:, :4] += 1e6
    cost[:, -4:] += 1e6                           # the seam stays inside the band
    acc = cost.copy()
    for y in range(1, h):
        prev = acc[y - 1]
        left = np.r_[np.inf, prev[:-1]]
        right = np.r_[prev[1:], np.inf]
        acc[y] += np.minimum(np.minimum(left, prev), right)
    seam = np.zeros(h, int)
    seam[-1] = int(acc[-1].argmin())
    for y in range(h - 2, -1, -1):
        s = seam[y + 1]
        lo, hi = max(0, s - 1), min(band, s + 2)
        seam[y] = lo + int(acc[y, lo:hi].argmin())
    out = rgba[:, :w - band].copy()
    cols = np.arange(band)[None, :]
    use_a = cols < seam[:, None]
    out[:, :band] = np.where(use_a[..., None], A, B).astype(np.uint8)
    return out


def key_soft(img: Image.Image) -> np.ndarray:
    """Like key_out, but smoke, plumes and haze over the sky keep a partial alpha instead of turning pink."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    alpha = np.clip((215 - m) / 150, 0, 1)
    M = np.array([255, 0, 255], np.float32)
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.where(alpha[..., None] > 0, (a - (1 - alpha[..., None]) * M) / safe, 0)
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    # Lone opaque pixels in the sky (noise of the generator) go away.
    op = alpha > 0.5
    n = sum(np.roll(np.roll(op, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) - op
    out[op & (n < 3), 3] = 0
    return out


def background(biome: str, layer: str):
    p = source(f'fundo-{biome}-{layer}.png')
    if not p:
        return None
    rgba = key_soft(Image.open(p))
    h, w = rgba.shape[:2]
    op = rgba[..., 3] > 128
    first = np.where(op.any(axis=0), op.argmax(axis=0), h)
    top = float(np.percentile(first, 4))
    rgba[-6:, :, 3] = 255                          # the bottom edge is always solid
    rgba = seamless(rgba, 220)
    # Same height as the band, shifted so the highest points sit at LAYER_TOP of it (the bottom falls off).
    k = BG_OUT_H / h
    out_w = round(rgba.shape[1] * k)
    a = np.asarray(Image.fromarray(rgba, 'RGBA').convert('RGBa').resize((out_w, BG_OUT_H), Image.LANCZOS).convert('RGBA'))
    shift = round(LAYER_TOP[layer] * BG_OUT_H - top * k)
    canvas = np.zeros_like(a)
    if shift >= 0:
        canvas[shift:] = a[:BG_OUT_H - shift]
    else:
        canvas[:BG_OUT_H + shift] = a[-shift:]
        canvas[BG_OUT_H + shift:] = a[-1]            # stretch the last row down to the end of the band
    Image.fromarray(canvas, 'RGBA').save(OUT / f'bg-{biome}-{layer}.webp', 'WEBP', quality=86, alpha_quality=90, method=6)
    return {'w': out_w, 'h': BG_OUT_H}


def clouds():
    p = source('nuvens.png')
    if not p:
        return None
    rgba = drop_specks(key_out(Image.open(p)), 40)
    bb = bbox(rgba)
    rgba = rgba[:bb[3] + 8]
    rgba = seamless(rgba, 160)
    k = 360 / rgba.shape[0]
    im = shrink(rgba, (round(rgba.shape[1] * k), 360))
    im.save(OUT / 'bg-clouds.webp', 'WEBP', quality=88, method=6)
    return {'w': im.width, 'h': im.height}


# The blank plaque on each gateway, as a box in fractions of its drawing: centre x, centre y, width, height.
# Measured by eye on the F2 sheet (2026-11-12); the game writes the place's name inside it.
PORTALS = [
    ('placa', (0.50, 0.305, 0.64, 0.19)), ('floresta', (0.505, 0.48, 0.44, 0.15)), ('lago', (0.52, 0.29, 0.48, 0.14)),
    ('ruinas', (0.51, 0.32, 0.44, 0.15)), ('vila', (0.505, 0.46, 0.33, 0.14)), ('vale-ursos', (0.51, 0.383, 0.47, 0.15)),
    ('baia', (0.49, 0.387, 0.44, 0.16)), ('cordilheira', (0.50, 0.105, 0.42, 0.12)),
]


def portals():
    P = sheet('marcos-e-portais.png', 4, 2)
    if not P:
        return
    boards = EXTRA.setdefault('boards', {})
    for (name, board), part in zip(PORTALS, P):
        if add(f'mk-portal-{name}', part, 176, 'h', ('c', 'b'), TPU_BIG):
            boards[f'mk-portal-{name}'] = list(board)


def portraits():
    """A3: six faces of Galdrim on one strip of square cells, all at one scale, resting on the cell's bottom."""
    P = sheet('galdrim-retratos.png', 3, 2)
    if not P:
        return None
    C = 160
    boxes = [bbox(p) for p in P]
    k = (C - 6) / max(max(b[2] - b[0], b[3] - b[1]) for b in boxes if b)
    grid = Image.new('RGBA', (C * 3, C * 2), (0, 0, 0, 0))
    for i, (part, bb) in enumerate(zip(P, boxes)):
        if not bb:
            continue
        x0, y0, x1, y1 = bb
        im = shrink(part[y0:y1, x0:x1], (max(1, round((x1 - x0) * k)), max(1, round((y1 - y0) * k))))
        grid.paste(im, ((i % 3) * C + (C - im.width) // 2, (i // 3) * C + C - im.height - 2))
    grid.save(OUT / 'ui-portraits.webp', 'WEBP', quality=90, alpha_quality=100, method=6)
    return {'cell': C, 'cols': 3, 'rows': 2}


def covers():
    """F3/F4: the key art, shown while the game loads (landscape and portrait)."""
    made = []
    for name, out in (('capa-paisagem.png', 'capa-paisagem.webp'), ('capa-retrato.png', 'capa-retrato.webp')):
        p = source(name)
        if not p:
            print(f'- {name}: not delivered yet')
            continue
        print(f'+ {name}  ({p.name})')
        im = Image.open(p).convert('RGB')
        im.save(OUT / out, 'WEBP', quality=80, method=6)
        made.append(out)
        if out == 'capa-paisagem.webp':
            # The Guild's quest board shows the landscape cover on the Arcade card: a light copy is enough there.
            im.resize((720, round(720 * im.height / im.width)), Image.LANCZOS).save(OUT / 'capa-card.webp', 'WEBP', quality=74, method=6)
            made.append('capa-card.webp')
    return made


def icons():
    p = source('icones.png')
    if not p:
        return None
    rgba = drop_specks(key_out(Image.open(p)), 30)
    parts = cells(rgba, 4, 3)
    C = 96
    grid = Image.new('RGBA', (C * 4, C * 3), (0, 0, 0, 0))
    for i, part in enumerate(parts):
        bb = bbox(part)
        if not bb:
            continue
        x0, y0, x1, y1 = bb
        k = (C - 8) / max(x1 - x0, y1 - y0)
        im = shrink(part[y0:y1, x0:x1], (max(1, round((x1 - x0) * k)), max(1, round((y1 - y0) * k))))
        grid.paste(im, ((i % 4) * C + (C - im.width) // 2, (i // 4) * C + (C - im.height) // 2))
    grid.save(OUT / 'ui-icons.webp', 'WEBP', quality=90, alpha_quality=100, method=6)
    return {'cell': C, 'cols': 4, 'rows': 3}


BIOMES = ['encosta', 'floresta', 'lago', 'ruinas', 'vila', 'vale-ursos', 'baia', 'cordilheira']


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    before = {f.name for f in OUT.glob('*')}
    galdrim()
    effects()
    things()
    portals()
    terrain()
    pages, frames = pack()
    bgs = {}
    for b in BIOMES:
        for layer in ('longe', 'meio', 'perto'):
            info = background(b, layer)
            if info:
                bgs[f'bg-{b}-{layer}'] = info
                print(f'  bg-{b}-{layer} {info["w"]}x{info["h"]}')
    info = clouds()
    if info:
        bgs['bg-clouds'] = info
    ui = icons()
    faces = portraits()
    capas = covers()
    data = {'pages': pages, 'frames': frames, 'bg': bgs, 'ui': ui, 'faces': faces, **EXTRA}
    (OUT / 'sprites.json').write_text(json.dumps(data, separators=(',', ':')))
    # Files are overwritten in place (a dev server keeps seeing them); only leftovers of older runs go away.
    made = {'sprites.json', *pages, *(f'{k}.webp' for k in bgs), *(['ui-icons.webp'] if ui else []), *(['ui-portraits.webp'] if faces else []), *capas}
    for name in before - made:
        (OUT / name).unlink()
    total = sum(f.stat().st_size for f in OUT.glob('*'))
    print(f'{len(frames)} frames on {len(pages)} page(s), {len(bgs)} backgrounds, {total / 1024:.0f} KB in {OUT.relative_to(ROOT)}')
    preview = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--preview=')), None)
    if preview:
        for i, name in enumerate(pages):
            bg = Image.new('RGBA', Image.open(OUT / name).size, (40, 46, 60, 255))
            bg.alpha_composite(Image.open(OUT / name).convert('RGBA'))
            bg.convert('RGB').save(Path(preview) / f'galdrim-atlas-{i}.png')


if __name__ == '__main__':
    main()
