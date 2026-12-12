'use client';

/**
 * The workshop painting, alive: smoke from its real chimneys, flickering
 * windows, the aurora sweeping, snow falling at three depths, and sparkles
 * hidden in the picture for a child to find. Points are given in the
 * painting's own pixels and mapped through object-fit: cover, so they stay on
 * the chimney or the star at any screen size. Sparkles that land under the
 * words (or off screen) are left out, so every one shown can be tapped.
 * Animations pause when the scene is off screen; reduced motion keeps the
 * picture still (the sparkles still work, without the bursts).
 */
import { SparkleIcon } from '@/components/icons';
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { award } from '@/lib/postmarks';
import { play } from '@/lib/sound';

const IMG_W = 1600;
const IMG_H = 1067;

interface Spot { id: string; x: number; y: number; line: (name: string) => string; note: number }

const SPOTS: Spot[] = [
  { id: 'pole', x: 172, y: 305, line: () => 'The North Star on the candy pole twinkled!', note: 784 },
  { id: 'roof', x: 810, y: 378, line: () => 'The workshop star lit up!', note: 880 },
  { id: 'soldier', x: 698, y: 556, line: (n) => `The toy soldier saluted${n ? ` ${n}` : ' you'}!`, note: 988 },
  { id: 'teddy', x: 1170, y: 708, line: () => 'A teddy bear waved from the window!', note: 1046.5 },
  { id: 'sleigh', x: 178, y: 812, line: () => 'The sleigh star shines: the sleigh is ready!', note: 1174.7 },
  { id: 'nose', x: 1162, y: 806, line: (n) => `Rudolph's nose blinked hello${n ? `, ${n}` : ''}!`, note: 1318.5 },
  { id: 'lantern', x: 988, y: 672, line: () => 'The lantern glowed a little brighter.', note: 659.3 },
];
const SMOKE = [{ x: 383, y: 402 }, { x: 541, y: 368 }];
const WINDOWS = [
  { x: 792, y: 520, r: 120, d: 0 }, { x: 445, y: 665, r: 80, d: 1.3 }, { x: 1128, y: 690, r: 80, d: 2.1 },
  { x: 430, y: 525, r: 46, d: 0.7 }, { x: 1048, y: 478, r: 34, d: 1.7 }, { x: 790, y: 712, r: 90, d: 2.6 },
];
const FOUND_KEY = 'sleighwatch-sparkles-v1';
/** Ask the scene to make its hidden sparkles shine for a moment (the hero's Find sparkles button). */
export const SPARKLE_HINT = 'sleighwatch-sparkle-hint';

interface Props {
  /** object-position of the painting, as fractions (0.5, 0.7 = "50% 70%"). */
  pos: [number, number];
  className?: string;
  /** Elements the sparkles must not sit under (the words and buttons). */
  avoid?: () => HTMLElement[];
  name: string;
  reducedMotion: boolean;
  /** Show the hidden-sparkles game here. */
  game: boolean;
  /** Called when every sparkle in view has been found. */
  onFoundAll?: () => void;
  priority?: boolean;
  alt?: string;
}

interface Placed { id: string; left: number; top: number }

/** Re-rendered only when its own props change, never on the page's clock ticks. */
export const WorkshopScene = memo(function WorkshopScene({ pos, className = '', avoid, name, reducedMotion, game, onFoundAll, priority, alt = '' }: Props) {
  const [px, py] = pos;
  const box = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<{ s: number; ox: number; oy: number; w: number; h: number } | null>(null);
  const [spots, setSpots] = useState<Placed[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [said, setSaid] = useState<{ id: string; text: string; n: number } | null>(null);
  const [visible, setVisible] = useState(true);
  const [hinting, setHinting] = useState(false);
  useEffect(() => {
    if (!game) return;
    let t = 0;
    const on = () => { setHinting(true); play('sparkle', 1046.5); window.clearTimeout(t); t = window.setTimeout(() => setHinting(false), 2600); };
    window.addEventListener(SPARKLE_HINT, on);
    return () => { window.removeEventListener(SPARKLE_HINT, on); window.clearTimeout(t); };
  }, [game]);

  // Where the painting sits inside the box (object-fit: cover).
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    const s = Math.max(w / IMG_W, h / IMG_H);
    const g = { s, ox: (w - IMG_W * s) * px, oy: (h - IMG_H * s) * py, w, h };
    setGeo((old) => (old && old.s === g.s && old.ox === g.ox && old.oy === g.oy && old.w === w && old.h === h ? old : g));
    if (!game) return;
    const me = el.getBoundingClientRect();
    const blocks = (avoid?.() ?? []).map((b) => b.getBoundingClientRect()).filter((r) => r.width && r.height);
    const pad = 18;
    const placed: Placed[] = [];
    for (const sp of SPOTS) {
      const left = g.ox + sp.x * g.s, top = g.oy + sp.y * g.s;
      if (left < 26 || left > w - 26 || top < 70 || top > h - 30) continue;
      const ax = me.left + left, ay = me.top + top;
      if (blocks.some((r) => ax > r.left - pad && ax < r.right + pad && ay > r.top - pad && ay < r.bottom + pad)) continue;
      placed.push({ id: sp.id, left, top });
    }
    const next = placed.slice(0, 5);
    setSpots((old) => (old.length === next.length && old.every((o, i) => o.id === next[i].id && Math.abs(o.left - next[i].left) < 0.5 && Math.abs(o.top - next[i].top) < 0.5) ? old : next));
  }, [px, py, avoid, game]);

  useLayoutEffect(() => {
    measure();
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    // Words above the scene settle after fonts load; measure once more.
    const t = window.setTimeout(measure, 900);
    return () => { ro.disconnect(); window.clearTimeout(t); };
  }, [measure]);

  // Pause every loop while the scene is off screen.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!game) return;
    try {
      const v = JSON.parse(sessionStorage.getItem(FOUND_KEY) ?? '[]') as unknown;
      if (Array.isArray(v)) setFound(v.filter((x): x is string => typeof x === 'string'));
    } catch { /* nothing found yet */ }
  }, [game]);

  const total = spots.length;
  const foundHere = spots.filter((s) => found.includes(s.id)).length;
  const done = total > 0 && foundHere === total;

  const tap = (id: string) => {
    const sp = SPOTS.find((s) => s.id === id)!;
    setSaid((p) => ({ id, text: sp.line(name), n: (p?.n ?? 0) + 1 }));
    play('sparkle', sp.note);
    if (found.includes(id)) return;
    const next = [...found, id];
    setFound(next);
    try { sessionStorage.setItem(FOUND_KEY, JSON.stringify(next)); } catch { /* found for this view only */ }
    if (spots.every((s) => next.includes(s.id))) {
      window.setTimeout(() => { play('jingle'); award('stars'); onFoundAll?.(); }, 700);
    }
  };

  const again = () => {
    setFound([]);
    setSaid(null);
    try { sessionStorage.removeItem(FOUND_KEY); } catch { /* fine */ }
  };

  const at = (x: number, y: number) => (geo ? { left: geo.ox + x * geo.s, top: geo.oy + y * geo.s } : { left: -999, top: -999 });

  return (
    <div ref={box} className={`workshop-scene ${hinting ? 'ws-hinting' : ''} ${className}`} data-paused={visible && !reducedMotion ? undefined : '1'}>
      <NextImage
        src={asset('/img/hero-workshop.webp')}
        alt={alt}
        fill
        priority={priority}
        sizes="100vw"
        className="object-cover"
        style={{ objectPosition: `${px * 100}% ${py * 100}%` }}
      />
      {geo && !reducedMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* The aurora breathes and a light sweeps along it. */}
          <div className="ws-aurora" style={{ top: geo.oy + 250 * geo.s, height: 260 * geo.s }} />
          {WINDOWS.map((w, i) => (
            <span key={i} className="ws-window" style={{ ...at(w.x, w.y), width: w.r * 2 * geo.s, height: w.r * 2 * geo.s, animationDelay: `${w.d}s` }} />
          ))}
          {SMOKE.map((c, i) => (
            <span key={i} className="ws-chimney" style={{ ...at(c.x, c.y), ['--u' as string]: `${Math.max(10, 26 * geo.s)}px` }}>
              <i /><i /><i /><i />
            </span>
          ))}
          <div className="ws-snow ws-snow-far" />
          <div className="ws-snow ws-snow-mid" />
          <div className="ws-snow ws-snow-near" />
        </div>
      )}

      {game && geo && spots.map((s, i) => {
        const got = found.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => tap(s.id)}
            aria-label={got ? `Sparkle ${i + 1}, found` : `Hidden sparkle ${i + 1}`}
            className={`ws-spot ${got ? 'ws-spot-found' : ''}`}
            style={{ left: s.left, top: s.top, animationDelay: `${(i * 0.9) % 3}s` }}
          >
            <span aria-hidden="true" className="ws-glint" />
            {said?.id === s.id && !reducedMotion && <span key={said.n} aria-hidden="true" className="ws-burst" />}
          </button>
        );
      })}

      {game && geo && total > 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-[2] flex flex-col items-start gap-2 sm:bottom-5 sm:left-6">
          <AnimatePresence>
            {said && (
              <motion.p
                key={said.n}
                role="status"
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="max-w-[20rem] rounded-2xl bg-[#fff8e1] px-4 py-2 font-display text-base font-bold text-[#8b1426] shadow-lg"
              >
                {said.text}
              </motion.p>
            )}
          </AnimatePresence>
          <p className="pointer-events-auto flex items-center gap-2 rounded-full bg-[#081329]/85 py-1.5 pl-3 pr-1.5 text-sm font-semibold text-amber-100 backdrop-blur">
            <SparkleIcon className="h-4 w-4 text-amber-300" />
            {done ? 'You found every sparkle!' : `${foundHere} of ${total} hidden sparkles found`}
            {done ? (
              <button type="button" onClick={again} className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-[#1b1300]">Hide them again</button>
            ) : (
              <span className="px-1.5 text-xs text-slate-300">Tap the twinkles</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
});
