/**
 * North Pole Cam clips: a few moments from one fixed camera, played as a short
 * security tape. Santa opens the letter, reads it, and shows it to the camera,
 * which zooms in until the child's own words fill the screen. Every frame has
 * the child's letter placed in it on this device; the player adds the camera's
 * live writing, its slow push-in and the little skips between moments.
 */
import { CAM_SHOTS, renderCam, type FrameShot } from './composite';
import frames from './clip-frames.json';

export interface ClipBeat { id: string; secs: number; zoom?: 'gentle' | 'letter' }
export interface ClipDef { id: string; title: string; label: string; start: number; beats: ClipBeat[] }

const hms = (h: number, m: number, s: number) => h * 3600 + m * 60 + s;

export const CLIPS: ClipDef[] = [
  {
    id: 'desk', title: 'Santa’s office', label: 'CAM 01 · SANTA’S OFFICE', start: hms(21, 13, 52),
    beats: [
      { id: 'clip-desk-1', secs: 2.6, zoom: 'gentle' },
      { id: 'cam-desk', secs: 3.4, zoom: 'gentle' },
      { id: 'clip-desk-3', secs: 2.8, zoom: 'gentle' },
      { id: 'clip-desk-4', secs: 4.6, zoom: 'letter' },
    ],
  },
  {
    id: 'stable', title: 'Rudolph’s stable', label: 'CAM 07 · REINDEER STABLE', start: hms(22, 5, 21),
    beats: [
      { id: 'clip-stable-1', secs: 2.6, zoom: 'gentle' },
      { id: 'cam-stable', secs: 3.2, zoom: 'gentle' },
      { id: 'clip-stable-3', secs: 3, zoom: 'gentle' },
      { id: 'clip-stable-4', secs: 4.2, zoom: 'letter' },
    ],
  },
];

/** The closing card after the last moment. */
export const END_SECS = 2.4;
/** The camera's skip between moments. */
const CUT_SECS = 0.22;

export function clipLength(def: ClipDef): number {
  return def.beats.reduce((s, b) => s + b.secs, 0) + END_SECS;
}

function shotFor(id: string): FrameShot {
  const s = CAM_SHOTS.find((x) => x.id === id) ?? (frames as FrameShot[]).find((x) => x.id === id);
  if (!s) throw new Error(`No camera frame ${id}`);
  return s as FrameShot;
}

export interface ReadyClip { def: ClipDef; images: (ImageBitmap | HTMLCanvasElement)[]; shots: FrameShot[] }

/** Make every frame of a clip with this letter in it. Slow part; do it once. */
export async function prepareClip(def: ClipDef, letter: CanvasImageSource & { width: number; height: number }, seed = 3): Promise<ReadyClip> {
  const images: (ImageBitmap | HTMLCanvasElement)[] = [];
  const shots: FrameShot[] = [];
  for (const [i, b] of def.beats.entries()) {
    const shot = shotFor(b.id);
    const c = await renderCam(shot, letter, { bare: true, seed: seed + i });
    let img: ImageBitmap | HTMLCanvasElement = c;
    if (typeof createImageBitmap === 'function') {
      try { img = await createImageBitmap(c); c.width = c.height = 0; } catch { /* keep the canvas */ }
    }
    images.push(img);
    shots.push(shot);
  }
  return { def, images, shots };
}

export function releaseClip(c: ReadyClip) {
  for (const img of c.images) {
    if ('close' in img) img.close();
    else { img.width = 0; img.height = 0; }
  }
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

function clock(secs: number): string {
  const s = Math.floor(secs) % 86400;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** Tiny repeatable noise for the camera's skips. */
function noise(seed: number) {
  let x = seed * 2654435761 >>> 0;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1000) / 1000; };
}

export interface DrawOptions { name?: string; preview?: boolean }

/** Draw the clip at time `t` (seconds) onto a canvas of any size with a 3:2 shape. */
export function drawClip(ctx: CanvasRenderingContext2D, clip: ReadyClip, t: number, opts: DrawOptions = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const k = W / 1536; // writing scales with the picture
  const { beats } = clip.def;
  let at = 0, i = 0;
  while (i < beats.length && t >= at + beats[i].secs) { at += beats[i].secs; i++; }
  const ending = i >= beats.length;
  const bi = Math.min(i, beats.length - 1);
  const beat = beats[bi];
  const local = ending ? beat.secs : t - at;
  const p = ease(Math.min(1, local / beat.secs));

  // The camera's view: a slow push-in, or a zoom right onto the letter.
  const shot = clip.shots[bi];
  const img = clip.images[bi];
  let scale = 1 + 0.05 * p, cx = shot.w / 2, cy = shot.h / 2;
  if (shot.box) {
    const [bx, by, bw, bh] = shot.box;
    const sx = bx + bw / 2, sy = by + bh / 2;
    if (beat.zoom === 'letter') {
      // Close enough to read every word, with Santa's smile still in shot above it.
      const fill = Math.min(2, Math.min((shot.h * 0.74) / bh, (shot.w * 0.74) / bw));
      // Hold wide for a moment, then the camera zooms in.
      const z = ease(Math.min(1, Math.max(0, (local - 0.6) / 2.2)));
      scale = 1 + (fill - 1) * z;
      cx = shot.w / 2 + (sx - shot.w / 2) * z;
      cy = shot.h / 2 + (sy - bh * 0.18 - shot.h / 2) * z;
    } else {
      cx = shot.w / 2 + (sx - shot.w / 2) * 0.12 * p;
      cy = shot.h / 2 + (sy - shot.h / 2) * 0.12 * p;
    }
  }
  // Keep the picture covering the frame.
  const vw = shot.w / scale, vh = shot.h / scale;
  const left = Math.min(shot.w - vw, Math.max(0, cx - vw / 2));
  const top = Math.min(shot.h - vh, Math.max(0, cy - vh / 2));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, left, top, vw, vh, 0, 0, W, H);

  // A little flicker, like a real camera's auto-exposure.
  const flick = 0.03 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
  if (flick > 0) { ctx.fillStyle = `rgba(0,0,0,${flick})`; ctx.fillRect(0, 0, W, H); }

  // The skip between moments: a burst of static and a rolling line.
  if (!ending && bi > 0 && local < CUT_SECS) {
    const a = 1 - local / CUT_SECS;
    const r = noise(Math.floor(t * 60) + bi * 97);
    const cell = Math.max(3, Math.round(6 * k));
    for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell * 2) {
        const g = Math.round(r() * 255);
        ctx.fillStyle = `rgba(${g},${g},${g},${0.55 * a})`;
        ctx.fillRect(x, y, cell * 2, cell);
      }
    }
    ctx.fillStyle = `rgba(255,255,255,${0.25 * a})`;
    ctx.fillRect(0, (local / CUT_SECS) * H, W, 10 * k);
  }

  // The camera's own writing, live.
  const mono = '"DejaVu Sans Mono", "Menlo", "Consolas", monospace';
  const skip = bi * 7; // a few seconds pass between moments
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 4 * k;
  ctx.font = `600 ${Math.round(30 * k)}px ${mono}`;
  if (Math.floor(t * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath(); ctx.arc(46 * k, 52 * k, 11 * k, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff3b3b';
  ctx.fillText('REC', 66 * k, 37 * k);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(`NORTH POLE ${clip.def.label}`, 150 * k, 37 * k);
  ctx.textAlign = 'right';
  ctx.fillText(`24-12-2026  ${clock(clip.def.start + t + skip)}`, W - 36 * k, H - 66 * k);
  if (beat.zoom === 'letter' && !ending && local > 0.6) {
    ctx.fillStyle = 'rgba(255,220,120,0.95)';
    ctx.fillText(`ZOOM ${(scale).toFixed(1)}×`, W - 36 * k, 37 * k);
  }
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(24 * k)}px ${mono}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('ELF SECURITY  ·  90°N', 36 * k, H - 60 * k);
  ctx.restore();

  if (opts.preview) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.32);
    ctx.font = `800 ${Math.round(120 * k)}px ${mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillText('PREVIEW', 0, 0);
    ctx.restore();
  }

  // The closing card.
  if (ending) {
    const e = Math.min(1, (t - (clipLength(clip.def) - END_SECS)) / 0.5);
    ctx.fillStyle = `rgba(4,8,18,${0.78 * e})`;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = e;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7CFFB2';
    ctx.font = `700 ${Math.round(46 * k)}px ${mono}`;
    ctx.fillText('✓ LETTER READ BY SANTA', W / 2, H / 2 - 34 * k);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `600 ${Math.round(30 * k)}px ${mono}`;
    const who = opts.name ? `${opts.name.toUpperCase()}’S LETTER` : 'YOUR LETTER';
    ctx.fillText(`${who}  ·  ${clip.def.title.toUpperCase()}`, W / 2, H / 2 + 34 * k);
    ctx.restore();
  }
}
