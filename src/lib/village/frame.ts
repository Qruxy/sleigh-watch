/**
 * Where the painted plate actually sits on this screen, and where every
 * picture button, label and keepsake goes on it.
 *
 * The plate is not plain object-fit: cover. Cover alone crops the moon at 4:3
 * and pushes the moon under the header on wide screens, so the frame is the
 * largest size that still shows the plate's essential box (moon, post office,
 * tree and presents, stable) whole and below the header; any space left over
 * is sky above the painting (the stage paints a matching sky there), never a
 * gap at the sides or at the bottom.
 *
 * Buttons are then laid out in screen pixels against that frame: each one
 * wants a spot on the painting, is kept inside the visible frame and out of
 * the header, and moves to the nearest free spot when something already
 * stands there (Santa, the tree, a door, the moon, the countdown, another
 * button). Nothing is clamped off screen and nothing overlaps.
 */
import { ASPECT, type PlateId, type Pt } from './layers';

export interface Rect { x: number; y: number; w: number; h: number }

export interface Frame {
  /** Stage size (CSS px). */
  W: number;
  H: number;
  plate: PlateId;
  /** The plate's box on the stage (CSS px); `top` above 0 leaves sky above the painting. */
  pw: number;
  ph: number;
  left: number;
  top: number;
  /** A short landscape screen (a phone on its side): one compact row of everything. */
  short: boolean;
  /** Space kept clear at the top for the header. */
  hdr: number;
}

/** The part of each plate that must always show whole (plate %): moon, buildings, tree, presents. */
export const ESSENTIAL: Record<PlateId, { x0: number; x1: number; y0: number; y1: number }> = {
  wide: { x0: 5, x1: 92, y0: 4, y1: 83 },
  phone: { x0: 9, x1: 91, y0: 7, y1: 67 },
};

export function isShort(W: number, H: number): boolean {
  return W > H && H < 520;
}

/**
 * The tall plate is used only on clearly portrait stages (W/H <= 5/6: phones, tablets upright even with browser toolbars, where the
 * essential box still fits whole). On a
 * near-square window the tall plate crops the village's doors and labels at the bottom, so the wide plate
 * is kept there (its sky band above the painting is the lesser cost). village.css chooses with the same
 * ratio before the first measurement. Short phone windows can scroll to the snow,
 * so their taller minimum stage also uses the phone art. store.ts uses the viewport query.
 */
export const PHONE_MAX_ASPECT = 5 / 6;
export const PHONE_QUERY = '(max-aspect-ratio: 5/6), (max-width: 549px) and (orientation: portrait)';

export function plateFor(W: number, H: number): PlateId {
  return W <= H * PHONE_MAX_ASPECT ? 'phone' : 'wide';
}

/** `plate`, when given, is the plate the CSS shows (the PHONE_QUERY media query): layout then always matches the
 *  painted art, even where a scrollbar makes the stage and the viewport fall on different sides of the line. */
export function frameFor(W: number, H: number, plate: PlateId = plateFor(W, H)): Frame {
  const short = isShort(W, H);
  // Header: 56 px on phones, 64 px from 640 px wide. On a short landscape screen its buttons sit
  // on the left beside the wordmark (site-chrome), so the moon on the right may rise to the top.
  const hdr = short ? 6 : (W >= 640 ? 64 : 56) + 4;
  const a = ASPECT[plate];
  const E = ESSENTIAL[plate];
  const cover = Math.max(W, H * a);
  let pw = Math.min(cover, W / ((E.x1 - E.x0) / 100), ((H - hdr) * a) / ((E.y1 - E.y0) / 100));
  pw = Math.max(pw, W); // the sides are always covered
  const ph = pw / a;
  const left = Math.min(0, Math.max(W - pw, W / 2 - ((E.x0 + E.x1) / 200) * pw));
  // As low as the bottom allows (more snow for Santa), but the essential box starts below the header.
  const top = Math.max(H - ph, hdr - (E.y0 / 100) * ph);
  return { W, H, plate, pw, ph, left, top, short, hdr };
}

/** A plate point (%) to stage pixels. */
export function toPx(f: Frame, p: Pt): Pt {
  return { x: f.left + (p.x / 100) * f.pw, y: f.top + (p.y / 100) * f.ph };
}
/** Stage pixels to a plate point (%). */
export function toPlate(f: Frame, p: Pt): Pt {
  return { x: ((p.x - f.left) / f.pw) * 100, y: ((p.y - f.top) / f.ph) * 100 };
}
/** A plate box (left, top, right, bottom in %) to a stage rect. */
export function boxPx(f: Frame, x0: number, y0: number, x1: number, y1: number): Rect {
  const a = toPx(f, { x: x0, y: y0 });
  const b = toPx(f, { x: x1, y: y1 });
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}
/** The visible part of the stage that buttons may use. */
export function visible(f: Frame, margin = 6): Rect {
  const x0 = Math.max(margin, f.left + margin);
  const y0 = margin;
  const x1 = Math.min(f.W - margin, f.left + f.pw - margin);
  const y1 = Math.min(f.H - margin, f.top + f.ph - margin);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}
function inside(r: Rect, s: Rect): boolean {
  return r.x >= s.x && r.y >= s.y && r.x + r.w <= s.x + s.w && r.y + r.h <= s.y + s.h;
}

export interface Want {
  id: string;
  w: number;
  h: number;
  /** Where its centre would like to be (stage px). */
  at: Pt;
  /** How much a sideways move costs against a move up or down (ground things prefer sideways). */
  xCost?: number;
  yCost?: number;
  /** Gap kept to everything else. */
  gap?: number;
  /** Area it must stay in (defaults to the visible stage). */
  area?: Rect;
  /** How far it may move looking for space (px). */
  reach?: number;
}

/**
 * Place each wanted rect in turn at the nearest free spot (rings of candidates around
 * its wish, cheapest move first). Placed rects become obstacles for the next ones.
 */
export function placeAll(wants: Want[], obstacles: Rect[], area: Rect): Record<string, Rect> {
  const out: Record<string, Rect> = {};
  const taken = [...obstacles];
  for (const w of wants) {
    const zone = w.area ?? area;
    const gap = w.gap ?? 6;
    const xc = w.xCost ?? 1;
    const yc = w.yCost ?? 1;
    const reach = w.reach ?? Math.max(zone.w, zone.h);
    const clampR = (cx: number, cy: number): Rect => {
      const x = Math.min(Math.max(cx - w.w / 2, zone.x), zone.x + zone.w - w.w);
      const y = Math.min(Math.max(cy - w.h / 2, zone.y), zone.y + zone.h - w.h);
      return { x, y, w: w.w, h: w.h };
    };
    let g = gap;
    const free = (r: Rect) => inside(r, { x: zone.x - 0.5, y: zone.y - 0.5, w: zone.w + 1, h: zone.h + 1 }) && !taken.some((o) => overlaps(r, o, g));
    let best: Rect | null = null;
    const start = clampR(w.at.x, w.at.y);
    if (free(start)) best = start;
    const step = 6;
    // First within reach at the wished gap; then anywhere in the zone; then anywhere touching nothing.
    const passes: [number, number][] = [[reach, gap], [Math.max(zone.w, zone.h) * 1.5, gap], [Math.max(zone.w, zone.h) * 1.5, 0]];
    for (const [rch, gp] of passes) {
    g = gp;
    for (let k = 1; !best && k * step <= rch; k++) {
      const d = k * step;
      const n = Math.max(16, Math.round((2 * Math.PI * d) / step));
      let cost = Infinity;
      for (let i = 0; i < n; i++) {
        const t = (2 * Math.PI * i) / n;
        const dx = Math.cos(t) * d;
        const dy = Math.sin(t) * d;
        const r = { x: start.x + dx, y: start.y + dy, w: w.w, h: w.h };
        if (!free(r)) continue;
        const c = Math.abs(dx) * xc + Math.abs(dy) * yc;
        if (c < cost) { cost = c; best = r; }
      }
    }
    if (best) break;
    }
    const r = best ?? start;
    out[w.id] = r;
    taken.push(r);
  }
  return out;
}

/** Balanced rows for a run of little moons: 13 on a line of 8 is 7 + 6, never 12 + 1. */
export function rowsOf(n: number, maxPerRow: number): number[] {
  if (n <= 0) return [];
  const rows = Math.ceil(n / Math.max(1, maxPerRow));
  const base = Math.floor(n / rows);
  const extra = n % rows;
  return Array.from({ length: rows }, (_, i) => base + (i < extra ? 1 : 0));
}
