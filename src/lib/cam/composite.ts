/**
 * North Pole Cam: puts a child's real letter into a photo of Santa's workshop.
 *
 * Each photo was painted with one blank chroma-green sheet. _tools/prep_cam.mjs
 * measured that sheet: its four corners, how the room's light falls across it
 * (the key image's red channel) and how much of each pixel is paper (its
 * alpha), so fingers and thumbs stay in front of the letter. Here the letter
 * is warped onto the sheet, lit by the same light, softened to the camera's
 * focus and given the camera's grain. All of it runs on this device.
 */
import { asset } from '@/lib/asset';
import shots from './cam.json';
import { apply, invert, sample, squareToQuad, type Pt } from './warp';

export interface CamShot {
  id: string;
  title: string;
  label: string;
  time: string;
  w: number;
  h: number;
  quad: Pt[];
  box: [number, number, number, number];
  tint: [number, number, number];
}

export const CAM_SHOTS = shots as CamShot[];

const images = new Map<string, Promise<HTMLImageElement>>();
function load(src: string): Promise<HTMLImageElement> {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => { images.delete(src); reject(new Error(`Could not load ${src}`)); };
      img.src = src;
    }));
  }
  return images.get(src)!;
}

/** Start downloading the photos before the family needs them. */
export function preloadCam() {
  for (const s of CAM_SHOTS) { void load(asset(`/cam/${s.id}.webp`)).catch(() => {}); void load(asset(`/cam/${s.id}-key.png`)).catch(() => {}); }
}

/** Deterministic grain, so the same letter always gives the same picture. */
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

function ctx2d(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser cannot draw pictures (no 2D canvas).');
  return ctx;
}

/** The letter, scaled to about the size it appears on camera and softly focused. */
function letterAtCameraSize(letter: CanvasImageSource & { width: number; height: number }, shot: CamShot): ImageData {
  const [tl, tr, br, bl] = shot.quad;
  const wide = Math.max(Math.hypot(tr[0] - tl[0], tr[1] - tl[1]), Math.hypot(br[0] - bl[0], br[1] - bl[1]));
  const tall = Math.max(Math.hypot(bl[0] - tl[0], bl[1] - tl[1]), Math.hypot(br[0] - tr[0], br[1] - tr[1]));
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(wide * 1.6));
  c.height = Math.max(8, Math.round(tall * 1.6));
  const ctx = ctx2d(c);
  ctx.imageSmoothingQuality = 'high';
  if ('filter' in ctx) ctx.filter = 'blur(0.9px) contrast(0.9)';
  ctx.drawImage(letter, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  // Hand the memory back now: iOS Safari caps the total size of live canvases.
  c.width = c.height = 0;
  return data;
}

export interface RenderOptions {
  /** Draw a PREVIEW stamp (when full pictures are a paid extra). */
  preview?: boolean;
  seed?: number;
  /** Leave off the camera's writing (the clip player draws its own, live). */
  bare?: boolean;
}

/** A frame of a clip: like a camera photo, but `quad` is null when no letter is in shot. */
export interface FrameShot { id: string; w: number; h: number; quad: Pt[] | null; box: [number, number, number, number] | null; tint: [number, number, number] | null }

export async function renderCam(
  shot: CamShot | FrameShot,
  letter: CanvasImageSource & { width: number; height: number },
  opts: RenderOptions = {},
): Promise<HTMLCanvasElement> {
  const hasLetter = !!(shot.quad && shot.box && shot.tint);
  const [base, key] = await Promise.all([load(asset(`/cam/${shot.id}.webp`)), hasLetter ? load(asset(`/cam/${shot.id}-key.png`)) : Promise.resolve(null)]);
  const c = document.createElement('canvas');
  c.width = shot.w;
  c.height = shot.h;
  const ctx = ctx2d(c);
  ctx.drawImage(base, 0, 0, shot.w, shot.h);

  if (hasLetter && key) placeLetter(ctx, shot as CamShot, key, letter);
  finishCamera(ctx, shot, opts);
  return c;
}

/** 1. The letter on the sheet. */
function placeLetter(ctx: CanvasRenderingContext2D, shot: CamShot, key: HTMLImageElement, letter: CanvasImageSource & { width: number; height: number }) {
  const [bx, by, bw, bh] = shot.box;
  const k = document.createElement('canvas');
  k.width = bw; k.height = bh;
  const kctx = ctx2d(k);
  kctx.drawImage(key, 0, 0);
  const keyPx = kctx.getImageData(0, 0, bw, bh).data;
  k.width = k.height = 0;
  const region = ctx.getImageData(bx, by, bw, bh);
  const L = letterAtCameraSize(letter, shot);
  const toLetter = invert(squareToQuad(shot.quad));
  const [tr, tg, tb] = shot.tint;
  const px = [0, 0, 0];
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const ki = (y * bw + x) * 4;
      const a = keyPx[ki + 3] / 255;
      if (a <= 0) continue;
      const [u, v] = apply(toLetter, bx + x + 0.5, by + y + 0.5);
      // Paper in a lamp-lit room: a little under-exposed, and darker where the
      // sheet bends away from the light at its edges.
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const curl = 0.8 + 0.2 * Math.min(1, Math.max(0, edge / 0.09));
      const shade = (keyPx[ki] / 255) * 1.25 * 0.88 * curl;
      sample(L.data, L.width, L.height, u * L.width, v * L.height, px);
      const o = ki;
      const d = region.data;
      d[o] += (Math.min(255, px[0] * shade * tr) - d[o]) * a;
      d[o + 1] += (Math.min(255, px[1] * shade * tg) - d[o + 1]) * a;
      d[o + 2] += (Math.min(255, px[2] * shade * tb) - d[o + 2]) * a;
    }
  }
  ctx.putImageData(region, bx, by);
}

function finishCamera(ctx: CanvasRenderingContext2D, shot: CamShot | FrameShot, opts: RenderOptions) {
  // 2. The camera: grain everywhere, a darker edge, a faint scan line.
  const all = ctx.getImageData(0, 0, shot.w, shot.h);
  const d = all.data;
  const rand = rng(opts.seed ?? 7);
  const cx = shot.w / 2, cy = shot.h / 2, rmax = Math.hypot(cx, cy);
  for (let y = 0; y < shot.h; y++) {
    const scan = y % 3 === 0 ? 0.965 : 1;
    for (let x = 0; x < shot.w; x++) {
      const i = (y * shot.w + x) * 4;
      const r = Math.hypot(x - cx, y - cy) / rmax;
      const vig = 1 - 0.38 * r * r * r;
      const n = (rand() - 0.5) * 16;
      d[i] = (d[i] * vig + n) * scan;
      d[i + 1] = (d[i + 1] * vig + n) * scan;
      d[i + 2] = (d[i + 2] * vig + n * 1.1) * scan;
    }
  }
  ctx.putImageData(all, 0, 0);
  if (opts.bare) return;
  const cam = shot as CamShot;

  // 3. The camera's own writing.
  const mono = '"DejaVu Sans Mono", "Menlo", "Consolas", monospace';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 4;
  ctx.font = `600 30px ${mono}`;
  ctx.fillStyle = '#ff3b3b';
  ctx.beginPath(); ctx.arc(46, 52, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillText('REC', 66, 37);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(`NORTH POLE ${cam.label}`, 150, 37);
  ctx.textAlign = 'right';
  ctx.fillText(`24-12-2026  ${cam.time}`, shot.w - 36, shot.h - 66);
  ctx.textAlign = 'left';
  ctx.font = `600 24px ${mono}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('ELF SECURITY  ·  90°N', 36, shot.h - 60);
  ctx.shadowBlur = 0;

  if (opts.preview) {
    ctx.save();
    ctx.translate(shot.w / 2, shot.h / 2);
    ctx.rotate(-0.32);
    ctx.font = `800 120px ${mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3;
    ctx.strokeText('PREVIEW', 0, 0);
    ctx.fillText('PREVIEW', 0, 0);
    ctx.restore();
  }
}

export interface TypedLetter { name: string; deed: string; wishes: string[]; note: string }

/** A letter written on this site, drawn as a handwritten page for the camera. */
export async function drawTypedLetter(l: TypedLetter): Promise<HTMLCanvasElement> {
  const paper = await load(asset('/img/letter-paper.webp'));
  const c = document.createElement('canvas');
  c.width = 850; c.height = 1100;
  const ctx = ctx2d(c);
  ctx.drawImage(paper, 0, 0, c.width, c.height);
  const hand = getComputedStyle(document.documentElement).getPropertyValue('--font-hand').trim() || 'cursive';
  try { await document.fonts.load(`48px ${hand}`); } catch { /* font not ready: the fallback cursive still reads fine */ }
  ctx.fillStyle = '#23324f';
  ctx.textBaseline = 'alphabetic';
  let y = 230;
  const line = (t: string, size: number, x = 130, gap = 1.45) => {
    ctx.font = `${size}px ${hand}, cursive`;
    const words = t.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > c.width - x - 120 && cur) { ctx.fillText(cur, x, y); y += size * gap; cur = w; } else cur = test;
    }
    if (cur) { ctx.fillText(cur, x, y); y += size * gap; }
  };
  line('Dear Santa,', 66);
  y += 14;
  if (l.name) line(`My name is ${l.name}.`, 52);
  const deed = l.deed.trim().replace(/^i\s+/i, '');
  if (deed) line(`This year I was kind when I ${deed}`, 46);
  const wishes = l.wishes.map((w) => w.trim()).filter(Boolean);
  if (wishes.length) {
    y += 8;
    line('For Christmas I would love:', 48);
    for (const w of wishes) line(`★ ${w}`, 50, 160, 1.35);
  }
  if (l.note.trim()) { y += 8; line(l.note.trim(), 44); }
  y += 20;
  if (y < c.height - 140) line(`Love, ${l.name || 'me'}`, 60, 420);
  return c;
}
