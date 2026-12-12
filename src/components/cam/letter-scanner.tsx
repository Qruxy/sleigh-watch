'use client';

/**
 * Line up a photographed letter: four dots the grown-up drags onto the
 * paper's corners (we guess them first), then the page is flattened like a
 * scan. The photo never leaves this device.
 */
import { useEffect, useRef, useState } from 'react';
import { unwarp, type Pt } from '@/lib/cam/warp';

const MAX_SIDE = 1400;

/** Read a photo (any size, any orientation) into pixels at most MAX_SIDE wide. */
export async function readPhoto(file: File): Promise<ImageData> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('That file is not a picture this browser can open.')); img.src = url; });
    const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('This browser cannot read pictures.');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return ctx.getImageData(0, 0, c.width, c.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Guess the paper: the biggest bright patch on a small copy of the photo. */
export function guessCorners(img: ImageData): Pt[] {
  const s = 160 / Math.max(img.width, img.height);
  const w = Math.max(2, Math.round(img.width * s)), h = Math.max(2, Math.round(img.height * s));
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.floor(y / s) * img.width + Math.floor(x / s)) * 4;
    lum[y * w + x] = 0.3 * img.data[i] + 0.59 * img.data[i + 1] + 0.11 * img.data[i + 2];
  }
  // Otsu threshold.
  const hist = new Array(256).fill(0);
  lum.forEach((v) => hist[Math.min(255, v | 0)]++);
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 160;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = w * h - wB; if (!wF) break;
    sB += t * hist[t];
    const between = wB * wF * (sB / wB - (sum - sB) / wF) ** 2;
    if (between > best) { best = between; thr = t; }
  }
  const lab = new Int32Array(w * h);
  let bestId = 0, bestSize = 0, id = 0;
  const q: number[] = [];
  for (let p = 0; p < w * h; p++) {
    if (lum[p] <= thr || lab[p]) continue;
    id++; let size = 0; q.length = 0; q.push(p); lab[p] = id;
    while (q.length) {
      const c = q.pop()!; size++;
      const cx = c % w, cy = (c / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!lab[n] && lum[n] > thr) { lab[n] = id; q.push(n); }
      }
    }
    if (size > bestSize) { bestSize = size; bestId = id; }
  }
  const inset = (): Pt[] => [[0.08, 0.06], [0.92, 0.06], [0.92, 0.94], [0.08, 0.94]].map(([u, v]) => [u * img.width, v * img.height] as Pt);
  if (bestSize < w * h * 0.12) return inset();
  let tl: Pt = [0, 0], tr: Pt = [0, 0], br: Pt = [0, 0], bl: Pt = [0, 0];
  let a = Infinity, b = -Infinity, c = -Infinity, d = Infinity;
  for (let p = 0; p < w * h; p++) {
    if (lab[p] !== bestId) continue;
    const x = p % w, y = (p / w) | 0;
    if (x + y < a) { a = x + y; tl = [x, y]; }
    if (x + y > b) { b = x + y; br = [x, y]; }
    if (x - y > c) { c = x - y; tr = [x, y]; }
    if (x - y < d) { d = x - y; bl = [x, y]; }
  }
  return [tl, tr, br, bl].map(([x, y]) => [(x + 0.5) / s, (y + 0.5) / s] as Pt);
}

export function LetterScanner({ photo, onDone, onCancel }: { photo: ImageData; onDone: (page: HTMLCanvasElement) => void; onCancel: () => void }) {
  const [corners, setCorners] = useState<Pt[]>(() => guessCorners(photo));
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = photo.width; c.height = photo.height;
    c.getContext('2d')?.putImageData(photo, 0, 0);
  }, [photo]);

  const toImage = (e: React.PointerEvent): Pt => {
    const r = frame.current!.getBoundingClientRect();
    return [
      Math.max(0, Math.min(photo.width, ((e.clientX - r.left) / r.width) * photo.width)),
      Math.max(0, Math.min(photo.height, ((e.clientY - r.top) / r.height) * photo.height)),
    ];
  };

  const finish = () => {
    const [tl, tr, br, bl] = corners;
    const wide = (Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) + Math.hypot(br[0] - bl[0], br[1] - bl[1])) / 2;
    const tall = (Math.hypot(bl[0] - tl[0], bl[1] - tl[1]) + Math.hypot(br[0] - tr[0], br[1] - tr[1])) / 2;
    const [w, h] = wide > tall * 1.05 ? [1100, 850] : [850, 1100];
    const page = unwarp(photo, corners, w, h);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')?.putImageData(page, 0, 0);
    onDone(c);
  };

  const pct = ([x, y]: Pt) => ({ left: `${(x / photo.width) * 100}%`, top: `${(y / photo.height) * 100}%` });
  const poly = corners.map(([x, y]) => `${(x / photo.width) * 100},${(y / photo.height) * 100}`).join(' ');
  const names = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];

  return (
    <div>
      <p className="text-center text-base text-slate-200">Drag the four dots onto the corners of the letter.</p>
      <div
        ref={frame}
        className="relative mx-auto mt-4 w-fit max-w-full touch-none select-none overflow-hidden rounded-xl border border-white/15"
        onPointerMove={(e) => {
          if (drag.current == null) return;
          const p = toImage(e);
          setCorners((cs) => cs.map((c, i) => (i === drag.current ? p : c)));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <canvas ref={canvas} className="block max-h-[60vh] w-auto max-w-full" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <mask id="scan-hole"><rect width="100" height="100" fill="white" /><polygon points={poly} fill="black" /></mask>
          </defs>
          <rect width="100" height="100" fill="rgba(6,11,22,0.55)" mask="url(#scan-hole)" />
          <polygon points={poly} fill="none" stroke="#FFD65C" strokeWidth="0.5" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2.5 }} />
        </svg>
        {corners.map((c, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Move the ${names[i]} corner (arrow keys)`}
            onPointerDown={(e) => { drag.current = i; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 30 : 8;
              const d: Record<string, Pt> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
              if (!d[e.key]) return;
              e.preventDefault();
              setCorners((cs) => cs.map((p, j) => (j === i ? [Math.max(0, Math.min(photo.width, p[0] + d[e.key][0])), Math.max(0, Math.min(photo.height, p[1] + d[e.key][1]))] : p)));
            }}
            className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
            style={pct(c)}
          >
            <span className="absolute inset-2.5 rounded-full border-[3px] border-white bg-amber-400 shadow-[0_0_0_3px_rgba(0,0,0,0.35),0_0_14px_rgba(255,214,92,0.9)]" />
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={finish} className="press min-h-[52px] rounded-full bg-[#D7263D] px-7 text-lg font-bold text-white shadow-lg hover:bg-[#c01f34]">
          Send it to the North Pole Cam
        </button>
        <button type="button" onClick={onCancel} className="press min-h-[52px] rounded-full border border-white/20 px-6 font-semibold text-slate-200 hover:bg-white/5">
          Choose another photo
        </button>
      </div>
    </div>
  );
}
