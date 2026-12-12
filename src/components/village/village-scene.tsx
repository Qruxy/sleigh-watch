'use client';

/**
 * The village: one living, painted North Pole village filling the screen.
 * Everything a child can do is a thing in the picture, and one tap on it
 * makes something happen right where they touched:
 *   tree star  -> a ripple of lights across the roofs, the windows wake,
 *                 and a tiny star flies from Santa's lantern into the star jar
 *                 (until the first touch the star pulses softly and Pip keeps
 *                 glancing at it, so the first tap is obvious without reading)
 *   Santa      -> his lantern blooms, he waves and greets the child by name
 *                 (this is also "Wave at Santa": count, postmark, jingle)
 *   Pip        -> takes off and flies to the place worth visiting next
 *   buildings  -> the door glows warm, then the view glides inside
 *   moon, or the enamel sleigh "Fly with Santa"
 *              -> a sleigh crosses the moon, then up into the Sky (practice flight)
 *   star jar   -> the hidden-sparkles hunt (each sparkle found is a star for the jar)
 *   snow       -> a puff and little footprints
 * Layers and hotspots are data (lib/village/layers.ts); where each one lands
 * on this particular screen is frame.ts (always visible, never overlapping).
 */
import './village.css';
import { motion, type MotionStyle } from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { goTo } from '@/lib/goto';
import { award } from '@/lib/postmarks';
import { play, soundOn } from '@/lib/sound';
import { speak } from '@/lib/voice';
import * as L from '@/lib/village/layers';
import { boxPx, frameFor, overlaps, placeAll, toPlate, toPx, visible, type Frame, type Rect, type Want } from '@/lib/village/frame';
import { Ambient, PALETTES, Snow, type Ripple } from './ambient';
import { HuntBoard, Sparkle, useHunt } from './hunt';
import { Pip, type Flight } from './pip';
import { SkyBoard } from './sleeps';
import { StarJar } from './star-jar';
import { addStar, currentPlate, lightTree, useStars, useTreeLit, visited } from './store';

export type Mood = 'december' | 'eve' | 'after';

interface Props {
  name: string;
  mood: Mood;
  /** Nights left; the sleeping moons show when this is above 0. */
  sleeps: number | null;
  bedtime: boolean;
  reducedMotion: boolean;
  grown: boolean;
  /** Place keys that exist right now (the calendar waits for the clock, grown-up places for grown-up mode). */
  places: string[];
  /** Today's advent door, when the calendar is open. */
  adventDay: number | null;
  /** A place is open over the village. */
  away: boolean;
  /** Wave at Santa (count, postmark, jingle); returns the wave number. */
  onWave: () => number;
  /** The moon (or the sky on Christmas Eve) was touched. */
  onSky: (origin: { x: number; y: number }) => void;
}

type Fx =
  | { id: number; kind: 'burst' | 'puff' | 'shock' | 'flare' | 'door' | 'nose' | 'bloom' | 'sleigh'; x: number; y: number }
  | { id: number; kind: 'prints'; x: number; y: number; flip: boolean }
  | { id: number; kind: 'flystar'; x: number; y: number; tx: number; ty: number; still?: boolean };

const PLACE_NAMES: Record<string, string> = {
  write: 'the Post Office', team: 'the Stable', track: 'the sky', advent: 'the tree ornament', cam: 'the camera', radio: 'the radio', tonight: 'the Christmas Eve plan', grown: 'the grown-ups corner',
};
const BADGE_LABELS: Record<string, string> = {
  cam: 'The North Pole Cam: see Santa reading letters',
  radio: 'The Reindeer Radio: hear the reindeer',
  tonight: 'Christmas Eve plan and Sleigh Spotter badge (grown-ups)',
  grown: 'The grown-ups corner: ideas and help',
  track: 'The globe: spin it and find your home',
};

/** Little sparks around a touch, in fixed directions so nothing random runs on render. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 8 + 0.3;
  return { dx: `${Math.round(Math.cos(a) * 46)}px`, dy: `${Math.round(Math.sin(a) * 46)}px` };
});
const PUFFS = Array.from({ length: 7 }, (_, i) => {
  const a = Math.PI + (Math.PI * i) / 6;
  return { dx: `${Math.round(Math.cos(a) * 34)}px`, dy: `${Math.round(Math.sin(a) * 26)}px` };
});

function FlyingStar({ fx, onDone }: { fx: Extract<Fx, { kind: 'flystar' }>; onDone: () => void }) {
  const midX = (fx.x + fx.tx) / 2;
  const midY = Math.min(fx.y, fx.ty) - 90;
  // Reduced motion and bedtime: no flight. The star simply appears at the jar and fades in place.
  const motionProps = fx.still
    ? { initial: { x: fx.tx, y: fx.ty, scale: 0.8, opacity: 0 }, animate: { x: fx.tx, y: fx.ty, scale: 0.8, opacity: [0, 1, 1, 0] }, transition: { duration: 0.9, ease: 'linear' as const } }
    : {
      initial: { x: fx.x, y: fx.y, scale: 0.4, opacity: 0 },
      animate: { x: [fx.x, midX, fx.tx], y: [fx.y, midY, fx.ty], scale: [0.4, 1.5, 0.6], opacity: [0, 1, 1], rotate: [0, 200, 400] },
      transition: { duration: 1.35, ease: 'easeInOut' as const },
    };
  return (
    <motion.span
      className={`v-flystar ${fx.still ? 'still' : ''}`}
      {...motionProps}
      onAnimationComplete={onDone}
    >
      <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
        <path d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.5 6.9L12 17l-6.1 3.5 1.5-6.9L2.1 8.9l7-.7z" fill="#ffd76a" stroke="#fff6cf" strokeWidth="1" />
      </svg>
    </motion.span>
  );
}

/* ---------------------------------------------------------------------------------------------- */
/* Layout: everything placed against the plate as it is actually drawn on this screen.              */
/* ---------------------------------------------------------------------------------------------- */

interface BadgeBox { b: L.Badge; r: Rect; icon: number; label: string; lines: number }
interface Layout {
  f: Frame;
  jar: Rect;
  board: { x: number; y: number; maxW: number; perRow: number; moonPx: number; scale: number; narrow: boolean };
  moon: Rect;
  santa: Rect;
  /** Christmas Eve: the lantern in Santa's spot. */
  lantern: Rect;
  pipW: number;
  perch: Record<L.PlaceKey | 'home', L.Pt>;
  orn: Rect;
  badges: BadgeBox[];
  tags: { id: 'write' | 'team'; text: string; r: Rect }[];
  sparkle: number;
  /** Where each hidden sparkle's centre is on this screen (stage px): on its painted detail, pulled
   *  inside the visible frame, and nudged off any label, picture button, the jar and the board. */
  spark: Record<string, L.Pt>;
  /** Sky twinkles hidden on this screen because a word, button or the moon is there ("plate:i,j"). */
  starsOff: string;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function badgeLabel(b: L.Badge, mood: Mood): string {
  if (b.place === 'fly') return mood === 'eve' ? 'Find Santa' : mood === 'after' ? 'Replay the night' : b.label;
  return b.label;
}

function computeLayout(f: Frame, board: { w: number; h: number } | null, head: Rect[], show: L.Badge[], mood: Mood, hasOrn: boolean, card = false, moons = 0): Layout {
  const { plate, W, H, pw, ph } = f;
  const wide = plate === 'wide';
  const vis = visible(f, 6);

  /* The star jar: top-left, under the wordmark. */
  const jarW = f.short ? 54 : wide ? clamp(0.052 * pw, 68, 104) : clamp(0.15 * pw, 58, 84);
  const jarH = jarW * (331 / 320) + 22;
  const jar: Rect = { x: 8, y: f.short ? 56 : f.hdr - 2, w: jarW, h: jarH };

  /* The moon: its painted place, at least 56 px to touch. */
  const mb = L.SPOTS.moon.box[plate];
  const mc = toPx(f, mb);
  const ms = Math.max(56, (mb.w / 100) * pw * 1.05);
  let moon: Rect = { x: mc.x - ms / 2, y: mc.y - ms / 2, w: ms, h: ms };
  // Under the header buttons or past the edge: the action moves to the nearest free spot in the sky.
  if (head.some((h) => overlaps(moon, h, 2)) || moon.x + moon.w > W - 2 || moon.y < 2) {
    moon = placeAll([{ id: 'moon', w: ms, h: ms, at: mc }], head, { x: vis.x, y: vis.y, w: vis.w, h: Math.max(ms + 4, f.top + 0.3 * ph - vis.y) }).moon;
  }

  /* The sky board: centred over the tree, between the jar and the moon, and never over the star. */
  const leftEdge = Math.max(jar.x + jar.w + 8, f.short ? Math.max(...head.map((h) => h.x + h.w), 0) + 10 : 0);
  // On a phone the column under the moon is kept for the sleigh (Fly with Santa).
  const rightEdge = Math.min(moon.x - 8, W, wide ? W : W - 104);
  const maxW = card && !f.short && rightEdge - leftEdge < 300 ? Math.min(W - 16, 340) : Math.max(150, Math.min(rightEdge - leftEdge, wide ? 560 : 340));
  const bw = Math.min(board?.w ?? maxW, maxW);
  const bx0 = clamp(W / 2 - bw / 2, leftEdge, Math.max(leftEdge, rightEdge - bw));
  // A board wider than the gap between the jar and the moon (the bedtime card on a phone) goes below them.
  const below = card && !f.short && rightEdge - leftEdge < 300;
  const by = f.short ? 6 : below ? Math.max(jar.y + jar.h, moon.y + moon.h) + 6 : f.hdr;
  let moonPx = wide ? (f.short ? 15 : clamp(pw * 0.016, 20, 30)) : clamp(pw * 0.05, 18, 24);
  let perRow = f.short ? 7 : Math.max(5, Math.floor((maxW - 8) / (moonPx + 4)));
  // Neat rows: a count that would need three uneven rows (13 as 5 / 4 / 4) goes on two (7 / 6) when the
  // moons can shrink a little (never under 18 px) to fit.
  // A narrow phone (320) lets them shrink to 15 px so two rows still fit beside the jar.
  if (!f.short && moons > perRow) {
    const minPx = wide ? 18 : 15;
    for (let rows = 2; rows <= 4; rows++) {
      const per = Math.ceil(moons / rows);
      const fit = Math.floor((maxW - 8) / per) - 4;
      if (fit >= minPx) { if (per > perRow) { perRow = per; moonPx = Math.min(moonPx, fit); } break; }
    }
  }
  const star = toPx(f, L.STAR[plate]);
  const starTop = star.y - (wide ? 0.03 : 0.07) * pw - 4;
  const bh = board?.h ?? 0;
  // A board that would reach the star is drawn a little smaller (never under 70 %).
  const boardScale = bh > 0 && by + bh > starTop ? clamp((starTop - by) / bh, 0.7, 1) : 1;
  const bx = below ? clamp(W / 2 - bw / 2, 4, W - bw - 4) : bx0;
  const boardRect: Rect = { x: bx + (bw * (1 - boardScale)) / 2, y: by, w: bw * boardScale, h: bh * boardScale };

  /* Santa (or his lantern on Christmas Eve): standing in the snowbank on the screen's bottom edge. */
  const sf = L.SANTA_FIT[plate];
  const bottom = Math.min(H, f.top + ph);
  const ratio = 1162 / 1341;
  let sw = (sf.w / 100) * pw;
  let sh = sw * ratio;
  const headLimit = f.top + (sf.maxTop / 100) * ph;
  if (bottom - sh * 0.93 < headLimit) { sh = (bottom - headLimit) / 0.93; sw = sh / ratio; }
  // A narrow phone with the grown-ups' two extra buttons: Santa stands a little smaller to make room.
  const crowded = !wide && W < 360 && show.length > 4;
  if (crowded) sw = Math.min(sw, 136);
  sw = Math.max(sw, crowded ? 136 : sf.minPx);
  sh = sw * ratio;
  const scx = clamp(f.left + (sf.cx / 100) * pw, sw / 2 + 2, W - sw / 2 - 2);
  const santa: Rect = { x: scx - sw / 2, y: bottom - sh * 0.93, w: sw, h: sh };
  const lw = Math.max(48, sw * 0.3);
  const lh = lw * (420 / 186);
  const lantern: Rect = { x: scx - lw / 2 - sw * 0.12, y: bottom - lh - Math.min(30, H * 0.04), w: lw, h: lh };

  /* Pip, at least a 52 px target. */
  const pipW = Math.max(L.PIP_W[plate], (52 / pw) * 100);
  const home = toPx(f, L.PERCH[plate].home);
  const pipPx = (pipW / 100) * pw;
  const pipRect: Rect = { x: home.x - pipPx / 2, y: home.y - pipPx, w: pipPx, h: pipPx };

  /* Today's ornament: a real bauble on the tree, at least 48 px, with its word. */
  const oa = L.ORNAMENT[plate];
  const ow = Math.max(48, (oa.w / 100) * pw);
  const oh = ow * (220 / 174);
  const ob = toPx(f, oa);
  const orn: Rect = { x: ob.x - ow / 2, y: ob.y - oh, w: ow, h: oh };
  /* Its "Calendar" word (below it on a phone, beside it on the wide plate) swings with it (v-sway,
     rotate +-4deg about the top of the bauble). Its box is grown by the farthest that swing can carry a
     corner, plus 6 px, so a word placed 2 px from it (the house words) always keeps 8 px clear. */
  const otFont = wide && pw > 1400 ? 15.5 : 14;
  const otW = 'Calendar'.length * otFont * 0.66 + 22;
  const otH = otFont + 12;
  const ot0: Rect = wide
    ? { x: orn.x + 0.92 * ow, y: orn.y + 0.62 * oh, w: otW, h: otH }
    : { x: ob.x - otW / 2, y: orn.y + oh + 6, w: otW, h: otH };
  const reachX = Math.max(Math.abs(ot0.x - ob.x), Math.abs(ot0.x + ot0.w - ob.x));
  const reachY = ot0.y + ot0.h - orn.y;
  const swing = Math.hypot(reachX, reachY) * Math.sin((4 * Math.PI) / 180) + 6;
  const ornTag: Rect = { x: ot0.x - swing, y: ot0.y - swing, w: ot0.w + 2 * swing, h: ot0.h + 2 * swing };

  /* What nothing may cover. */
  const keep: Rect[] = L.KEEP_CLEAR[plate].map((k) => boxPx(f, ...k.box));
  const obstacles = [...head, jar, moon, santa, pipRect, ...(hasOrn ? [orn, ornTag] : []), ...keep];
  if (board) obstacles.push(boardRect);

  /* The words on the buildings come first (they belong to their doors), then the picture buttons:
     each at the nearest free spot to its wish, inside the visible frame. */
  const tagFont = wide && pw > 1400 ? 15.5 : 14;
  const tagWants: Want[] = L.TAGS.map((t) => ({ id: `tag-${t.id}`, w: t.text.length * tagFont * 0.66 + 22, h: tagFont + 12, at: toPx(f, t.at[plate]), gap: 2, reach: 120, xCost: 1, yCost: 0.8 }));
  const tagsPlaced = placeAll(tagWants, obstacles, vis);
  const icon = wide ? clamp(0.042 * pw, 46, 84) : clamp(0.12 * pw, 46, 70);
  const font = wide && pw > 1400 ? 15.5 : 14;
  const boxes = show.map((b) => {
    const label = badgeLabel(b, mood);
    const fly = b.place === 'fly';
    // Tall pictures (the globe, the book) are kept to the same height as the wide ones.
    const aspect = b.size[1] / b.size[0];
    const iw = (fly ? icon * (wide ? 1.25 : 1.1) : icon) * (aspect > 1 ? 0.88 / aspect + 0.12 : 1);
    const ih = iw * aspect;
    const lw0 = label.length * font * 0.66 + 20;
    const roomy = wide && !f.short;
    const w = Math.max(iw + 10, Math.min(lw0, fly ? (roomy ? 150 : 86) : 104), 56);
    const lines = lw0 > w + 2 ? 2 : 1;
    const h = Math.max(56, ih + lines * (font + 3) + 10);
    return { b, iw, label, lines, w, h };
  });
  const wantOf = (b: L.Badge): L.Pt => (b.place === 'fly' && f.short ? { x: 94, y: 25 } : b.want[plate]);
  const wants: Want[] = boxes.map((x) => ({
    id: x.b.place, w: x.w, h: x.h, at: toPx(f, wantOf(x.b)),
    // Things on the snow move sideways first; the sleigh in the sky may drift anywhere.
    xCost: x.b.place === 'fly' ? 1 : 0.6, yCost: x.b.place === 'fly' ? 1 : 1.6, gap: 8,
  }));
  const placed = placeAll(wants, [...obstacles, ...Object.values(tagsPlaced)], vis);

  const badges: BadgeBox[] = boxes.map((x) => ({ b: x.b, r: placed[x.b.place], icon: x.iw, label: x.label, lines: x.lines }));
  const tags = L.TAGS.map((t) => ({ id: t.id, text: t.text, r: tagsPlaced[`tag-${t.id}`] }));

  /* Pip lands on top of the picture buttons wherever they ended up. */
  const perch = { ...L.PERCH[plate] };
  for (const x of badges) {
    const key = x.b.place === 'fly' ? 'track' : x.b.place;
    if (x.b.place === 'track' && badges.some((y) => y.b.place === 'fly')) continue;
    perch[key as L.PlaceKey] = toPlate(f, { x: x.r.x + x.r.w / 2, y: x.r.y + 4 });
  }
  /* The hidden sparkles: in frame (a tall phone crops the chimney at the left edge, so it moves into the
     smoke just inside the frame) and never on a word or a picture button. */
  const sparkle = Math.max(48, Math.min(64, pw * 0.032));
  const sv = visible(f, 4);
  const sparkObstacles: Rect[] = [jar, moon, ...badges.map((x) => x.r), ...tags.map((t) => t.r), ...(hasOrn ? [orn, ornTag] : []), ...(board ? [boardRect] : [])];
  const sparkWants: Want[] = L.HUNT.map((h) => {
    const p = toPx(f, h.at[plate]);
    const at = { x: clamp(p.x, sv.x + sparkle / 2, sv.x + sv.w - sparkle / 2), y: clamp(p.y, sv.y + sparkle / 2, sv.y + sv.h - sparkle / 2) };
    return { id: h.id, w: sparkle, h: sparkle, at, gap: 2, reach: 90 };
  });
  const sparkPlaced = placeAll(sparkWants, sparkObstacles, sv);
  const spark: Record<string, L.Pt> = {};
  for (const h of L.HUNT) { const r = sparkPlaced[h.id]; spark[h.id] = { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

  /* The decorative sky twinkles (ambient.tsx, fixed spots on the painting) sit out wherever this screen put
     a word, a button or the moon: a twinkle never crosses a label. Its drawn size follows village.css .v-star
     (4 % of the plate in portrait, 1.6 % otherwise), scaled 1.15 and turned 20deg at its brightest. */
  const starPx = (H > W ? 0.04 : 0.016) * pw;
  const starHalf = starPx * 0.58 + 3;
  const starObstacles: Rect[] = [
    ...head, jar, moon, santa, pipRect, ...badges.map((x) => x.r), ...tags.map((t) => t.r),
    ...(hasOrn ? [orn, ornTag] : []), ...(board ? [boardRect] : []),
    ...Object.values(sparkPlaced),
  ];
  const starsOff = L.SKY_STARS[plate].flatMap((p, i) => {
    const c = toPx(f, p);
    const r: Rect = { x: c.x - starHalf, y: c.y - starHalf, w: 2 * starHalf, h: 2 * starHalf };
    return starObstacles.some((o) => overlaps(r, o)) ? [i] : [];
  });
  return {
    f, jar, board: { x: bx, y: by, maxW, perRow, moonPx, scale: boardScale, narrow: maxW < 420 }, moon, santa, lantern, pipW, perch, orn, badges, tags,
    sparkle, spark, starsOff: `${plate}:${starsOff.join(',')}`,
  };
}

/** Plate-% style for a stage rect (so things ride the plate when the view glides into a place). */
function onPlate(f: Frame, r: Rect): React.CSSProperties {
  return { left: `${((r.x - f.left) / f.pw) * 100}%`, top: `${((r.y - f.top) / f.ph) * 100}%`, width: `${(r.w / f.pw) * 100}%`, height: `${(r.h / f.ph) * 100}%` };
}

/** Layout effects in the browser, plain effects on the server (no warning, same result). */
const useIsoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;


/** The snow spot's box, grown upward (at most 25 px) where the stage ends so close under the painting that
 *  less than 44 px of snow would show (upright windows near 5:6). */
function snowVars(f: { plate: L.PlateId; H: number; top: number; ph: number } | null): Record<string, string> {
  const v = L.boxVars(L.SPOTS.snow.box);
  if (!f) return v;
  const b = L.SPOTS.snow.box[f.plate];
  const shown = f.H - f.top - ((b.y - b.h / 2) / 100) * f.ph;
  const extra = Math.min(25, Math.max(0, 44 - shown));
  if (extra <= 0) return v;
  const k = f.plate === 'phone' ? ['--pt', '--ph'] : ['--wt', '--wh'];
  return { ...v, [k[0]]: `calc(${b.y - b.h / 2}% - ${extra}px)`, [k[1]]: `calc(${b.h}% + ${extra}px)` };
}

export function VillageScene({ name, mood, sleeps, bedtime, reducedMotion, grown, places, adventDay, away, onWave, onSky }: Props) {
  const storedLit = useTreeLit();
  const lit = storedLit || mood !== 'december';
  const stars = useStars();
  const stage = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const santaRef = useRef<HTMLButtonElement>(null);
  const jarRef = useRef<HTMLButtonElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // Bedtime is as calm as reduced motion: no flights, no loops, taps answer with soft fades.
  const still = reducedMotion || bedtime;
  const timers = useRef(new Set<number>());
  const later = useCallback((fn: () => void, ms: number) => {
    const t = window.setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => { all.forEach((t) => window.clearTimeout(t)); all.clear(); };
  }, []);

  // A hidden tab pauses every loop in the village (as an open place does: .v-away / .v-hidden in village.css).
  const [tabHidden, setTabHidden] = useState(false);
  useEffect(() => {
    const on = () => setTabHidden(document.visibilityState === 'hidden');
    on();
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  /* ---------- the frame: measured on mount and on every resize (one layout read each) ---------- */
  const [size, setSize] = useState<{ W: number; H: number; head: Rect[] } | null>(null);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number } | null>(null);
  useIsoLayout(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const s = el.getBoundingClientRect();
      const head: Rect[] = [];
      for (const sel of ['.site-wordmark', '.site-controls']) {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        if (r && r.width) head.push({ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
      }
      setSize((o) => (o && o.W === s.width && o.H === s.height && JSON.stringify(o.head) === JSON.stringify(head) ? o : { W: s.width, H: s.height, head }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const hd = document.querySelector('.site-head');
    if (hd) ro.observe(hd);
    window.addEventListener('orientationchange', measure);
    return () => { ro.disconnect(); window.removeEventListener('orientationchange', measure); };
  }, []);
  // The plate the CSS paints (same media query), so the layout never disagrees with the art.
  const frame = useMemo(() => (size ? frameFor(size.W, size.H, currentPlate()) : null), [size]);
  const plate: L.PlateId = frame?.plate ?? 'wide';

  /* ---------- the hunt ---------- */
  const hunt = useHunt();
  const [said, setSaid] = useState<string | null>(null);

  // The board (sleeps, countdown, mood, goodnight, or the hunt) is measured so nothing lands on it.
  useIsoLayout(() => {
    const el = boardRef.current;
    if (!el) { setBoardSize(null); return; }
    // Layout size, not the on-screen box: the board may be drawn scaled down (see boardScale).
    const m = () => { const r = { width: el.offsetWidth, height: el.offsetHeight }; setBoardSize((o) => (o && Math.abs(o.w - r.width) < 1 && Math.abs(o.h - r.height) < 1 ? o : { w: r.width, h: r.height })); };
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [frame, hunt.on, mood, bedtime, sleeps === null]);

  const has = (k: string) => places.includes(k);
  const showBadges = L.BADGES.filter((b) => (b.place === 'fly' ? has('track') && !bedtime : has(b.place) && (!b.grownOnly || grown)));
  const showKey = showBadges.map((b) => b.place).join(',');
  const hasOrn = has('advent') && adventDay !== null;
  const lay = useMemo(
    () => (frame && size ? computeLayout(frame, boardSize, size.head, showBadges, mood, hasOrn, bedtime, sleeps === null ? 0 : Math.min(sleeps, 25)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [frame, size, boardSize, showKey, mood, hasOrn, bedtime, sleeps],
  );

  /* ---------- effects at the touch point ---------- */
  const [fx, setFx] = useState<Fx[]>([]);
  const fxId = useRef(0);
  const addFx = useCallback((f: Omit<Fx, 'id'> & Partial<Fx>, ttl: number) => {
    const id = ++fxId.current;
    // Behind an open place the village plays no flourish (a flying star still lands: see the effect below).
    if (document.documentElement.dataset.place && f.kind !== 'flystar') return id;
    // Keep the newest 24 effects, but never a flying star: it adds its star to the jar only when it lands.
    setFx((all) => {
      const extra = all.filter((x) => x.kind !== 'flystar').length - 24;
      let n = 0;
      const kept = extra > 0 ? all.filter((x) => x.kind === 'flystar' || ++n > extra) : all;
      return [...kept, { ...f, id } as Fx];
    });
    if (ttl > 0) later(() => setFx((all) => all.filter((x) => x.id !== id)), ttl);
    return id;
  }, [later]);
  const dropFx = useCallback((id: number) => setFx((all) => all.filter((x) => x.id !== id)), []);
  // A place opening (the moon tap opens the Sky in the same tap that starts the sleigh flourish) ends every
  // effect at once instead of leaving it paused under the panel to finish on Home; a star still in flight is
  // put in the jar quietly.
  const fxNow = useRef(fx);
  fxNow.current = fx;
  useEffect(() => {
    if (!away || fxNow.current.length === 0) return;
    const flying = fxNow.current.filter((x) => x.kind === 'flystar').length;
    for (let i = 0; i < flying; i++) addStar();
    setFx([]);
  }, [away]);

  /** The touch point (stage pixels and plate %), or the element's centre for a keyboard press. One layout read per tap. */
  const pointOf = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const s = stage.current!.getBoundingClientRect();
    const pr = plateRef.current!.getBoundingClientRect();
    let cx = e.clientX;
    let cy = e.clientY;
    if (e.detail === 0 || (cx === 0 && cy === 0)) {
      const r = e.currentTarget.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    }
    const toLocal = (p: L.Pt) => ({ x: pr.left - s.left + (p.x / 100) * pr.width, y: pr.top - s.top + (p.y / 100) * pr.height });
    return {
      client: { x: cx, y: cy },
      local: { x: cx - s.left, y: cy - s.top },
      plate: { x: ((cx - pr.left) / pr.width) * 100, y: ((cy - pr.top) / pr.height) * 100 },
      toLocal,
      toClient: (p: L.Pt) => { const l = toLocal(p); return { x: l.x + s.left, y: l.y + s.top }; },
      stage: s,
    };
  }, []);

  const burst = useCallback((x: number, y: number) => addFx({ kind: 'burst', x, y }, 900), [addFx]);

  /** A star for the jar, flying from a point on the stage (or simply landing, when all is still). */
  const [jiggle, setJiggle] = useState(0);
  const starLanded = useCallback((id: number | null) => {
    if (id !== null) dropFx(id);
    addStar();
    setJiggle((j) => j + 1);
    play('chime', 1318.5);
  }, [dropFx]);
  const starToJar = useCallback((x: number, y: number, stageRect: DOMRect) => {
    const jar = jarRef.current?.getBoundingClientRect();
    if (!jar) { starLanded(null); return; }
    addFx({ kind: 'flystar', x, y, tx: jar.left - stageRect.left + jar.width * 0.5, ty: jar.top - stageRect.top + jar.height * 0.55, still }, 0);
  }, [addFx, still, starLanded]);

  /* ---------- tree star: ripple, windows, a star for the jar ---------- */
  const [ripple, setRipple] = useState<Ripple | null>(null);
  const tapTree = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    const p = currentPlate();
    burst(pt.local.x, pt.local.y);
    addFx({ kind: 'shock', x: pt.local.x, y: pt.local.y }, 1700);
    const star = pt.toLocal(L.STAR[p]);
    addFx({ kind: 'flare', x: star.x, y: star.y }, 1600);
    setRipple((r) => ({ n: (r?.n ?? 0) + 1, plate: p, origin: pt.plate, palette: ((r?.palette ?? -1) + 1) % PALETTES.length }));
    lightTree();
    play('sparkle', 1046.5);
    // A tiny star leaves Santa's lantern (or the lantern on the snow) and flies into the jar.
    const from = santaRef.current?.getBoundingClientRect();
    if (from) {
      const fx0 = from.left - pt.stage.left + from.width * (mood === 'eve' ? 0.5 : L.SANTA_LANTERN.x);
      const fy0 = from.top - pt.stage.top + from.height * (mood === 'eve' ? 0.55 : L.SANTA_LANTERN.y);
      later(() => {
        addFx({ kind: 'bloom', x: fx0, y: fy0 }, 1300);
        starToJar(fx0, fy0, pt.stage);
      }, 550);
    }
  };

  /* ---------- Santa ---------- */
  const [kick, setKick] = useState(0);
  const [bubble, setBubble] = useState<{ text: string; small?: string; id: number } | null>(null);
  const lines = useMemo(() => {
    const n = name || '';
    return [
      n ? `Hello, ${n}!` : 'Hello, little one!',
      'Ho ho ho!',
      n ? `I see you, ${n}!` : 'I see you waving!',
      'Merry Christmas!',
      n ? `Keep shining, ${n}!` : 'Keep shining bright!',
    ];
  }, [name]);
  const tapSanta = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    const r = santaRef.current!.getBoundingClientRect();
    addFx({ kind: 'bloom', x: r.left - pt.stage.left + r.width * L.SANTA_LANTERN.x, y: r.top - pt.stage.top + r.height * L.SANTA_LANTERN.y }, 1300);
    const n = onWave();
    const text = lines[kick % lines.length];
    setKick((k) => k + 1);
    setBubble({ text, small: n > 1 ? `Wave number ${n}` : undefined, id: Date.now() });
    if (soundOn()) void speak('village-santa', [{ who: 'santa', text }]);
  };
  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(null), 3600);
    return () => window.clearTimeout(t);
  }, [bubble]);

  // Christmas Eve: the lantern on the snow blooms and says where Santa is.
  const tapLantern = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    const r = santaRef.current!.getBoundingClientRect();
    addFx({ kind: 'bloom', x: r.left - pt.stage.left + r.width * 0.5, y: r.top - pt.stage.top + r.height * 0.55 }, 1300);
    setKick((k) => k + 1);
    setBubble(bedtime
      ? { text: name ? `Shh, ${name}. Santa only stops where everyone is asleep.` : 'Shh. Santa only stops where everyone is asleep.', small: 'Rudolph will keep watch.', id: Date.now() }
      : { text: 'Santa is out flying! Touch the sky to find him.', id: Date.now() });
    play('chime', 784);
  };

  /* ---------- Pip ---------- */
  const [pipAt, setPipAt] = useState<L.PlaceKey | 'home'>('home');
  const [flight, setFlight] = useState<Flight | null>(null);
  const flightN = useRef(0);
  const [glow, setGlow] = useState<string | null>(null);
  const next = useCallback((): L.PlaceKey => {
    const seen = visited();
    const open = L.PIP_ORDER.filter((k) => places.includes(k));
    return open.find((k) => !seen.includes(k)) ?? open[(open.indexOf(pipAt as L.PlaceKey) + 1) % open.length] ?? 'write';
  }, [places, pipAt]);
  const suggestion = next();
  const tapPip = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    if (flight) return;
    const to = next();
    play('whoosh');
    if (still) { setPipAt(to); landed(to); return; }
    flightN.current += 1;
    setFlight({ n: flightN.current, from: pipAt, to });
  };
  const landed = (to: L.PlaceKey) => {
    setGlow(to);
    // The place Pip found lights up where it stands in the picture.
    const door = to === 'write' ? L.POST_DOOR : to === 'team' ? L.STABLE_DOOR : to === 'track' ? L.MOON : null;
    const s = stage.current?.getBoundingClientRect();
    const pr = plateRef.current?.getBoundingClientRect();
    if (door && s && pr) {
      const d = door[currentPlate()];
      addFx({ kind: 'door', x: pr.left - s.left + (d.x / 100) * pr.width, y: pr.top - s.top + (d.y / 100) * pr.height }, 1400);
    }
    play('chime', 988);
    later(() => setGlow((g) => (g === to ? null : g)), 4600);
  };
  const onLanded = () => {
    if (!flight) return;
    const to = flight.to as L.PlaceKey;
    setPipAt(to);
    setFlight(null);
    landed(to);
  };

  /* ---------- places ---------- */
  // One place at a time: a tap on another building or the moon while a glide is already on its way is ignored.
  const navPending = useRef(false);
  const navLater = (fn: () => void, ms: number) => {
    navPending.current = true;
    later(() => { navPending.current = false; fn(); }, ms);
  };
  const enter = (key: string, e: React.MouseEvent<HTMLElement>, door?: L.PerPlate<L.Pt>, nose?: boolean) => {
    if (navPending.current) return;
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    let origin = pt.client;
    if (door) {
      const d = pt.toLocal(door[currentPlate()]);
      addFx({ kind: 'door', x: d.x, y: d.y }, 1400);
      if (nose) addFx({ kind: 'nose', x: d.x + 6, y: d.y + 4 }, 1400);
      origin = pt.toClient(door[currentPlate()]);
    }
    play('chime', 880);
    navLater(() => goTo(key, { origin }), reducedMotion ? 150 : 520);
  };

  const tapSky = (e: React.MouseEvent<HTMLElement>) => {
    if (navPending.current) return;
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    const mr = lay?.moon;
    const m = mr ? { x: mr.x + mr.w / 2, y: mr.y + mr.h / 2 } : pt.toLocal(L.MOON[currentPlate()]);
    if (mood !== 'eve') addFx({ kind: 'sleigh', x: m.x, y: m.y }, 1400);
    play('whoosh');
    const origin = mood === 'eve' ? pt.client : { x: m.x + pt.stage.left, y: m.y + pt.stage.top };
    navLater(() => onSky(origin), reducedMotion ? 150 : mood === 'eve' ? 350 : 1050);
  };

  /* ---------- snow ---------- */
  const [snowN, setSnowN] = useState(0);
  const tapSnow = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    addFx({ kind: 'puff', x: pt.local.x, y: pt.local.y }, 1000);
    addFx({ kind: 'prints', x: pt.local.x, y: pt.local.y, flip: snowN % 2 === 1 }, 6200);
    if (snowN % 4 === 3) burst(pt.local.x, pt.local.y - 10);
    setSnowN((n) => n + 1);
    play('sparkle', 660 + (snowN % 5) * 110);
  };

  /* ---------- the star jar and the hunt ---------- */
  const tapJar = (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    burst(pt.local.x, pt.local.y);
    setJiggle((j) => j + 1);
    play('sparkle', 1568);
    hunt.start();
    setSaid(null);
  };
  const tapSparkle = (id: string) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const pt = pointOf(e);
    const h = L.HUNT.find((x) => x.id === id)!;
    burst(pt.local.x, pt.local.y);
    play('sparkle', h.note);
    const res = hunt.find(id);
    if (res === 'again') { setSaid(h.line(name)); return; }
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    starToJar(b.left - pt.stage.left + b.width / 2, b.top - pt.stage.top + b.height / 2, pt.stage);
    if (res === 'last') {
      setSaid(name ? `Star Finder! Thank you, ${name}!` : 'Star Finder! Thank you!');
      later(() => { play('jingle'); award('stars'); }, 700);
    } else setSaid(h.line(name));
  };

  /* ---------- keyboard: arrows walk the hotspots in reading order ---------- */
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const all = Array.from(stage.current?.querySelectorAll<HTMLElement>('[data-hot]') ?? []).filter((el) => el.offsetParent !== null);
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]?.focus();
  };

  const plateVars = {
    ['--wide-1x' as string]: `url(${asset(L.PLATES.wide.small)})`,
    ['--wide-2x' as string]: `url(${asset(L.PLATES.wide.full)})`,
    ['--phone-1x' as string]: `url(${asset(L.PLATES.phone.small)})`,
    ['--phone-2x' as string]: `url(${asset(L.PLATES.phone.full)})`,
  } as React.CSSProperties;
  const f = lay?.f ?? null;
  const plateStyle: React.CSSProperties = f
    ? {
      ...plateVars, left: f.left, top: f.top, width: f.pw, height: f.ph, ['--plate-w' as string]: `${f.pw}px`, ['--plate-h' as string]: `${f.ph}px`,
      // Sky above the painting (wide screens of 4:3 and 16:10): the painting's top edge melts into it.
      ...(f.top > 1 ? { WebkitMaskImage: `linear-gradient(to bottom, transparent 0, #000 ${Math.min(48, f.top + 8)}px)`, maskImage: `linear-gradient(to bottom, transparent 0, #000 ${Math.min(48, f.top + 8)}px)` } : {}),
    }
    : plateVars;
  const stageStyle: React.CSSProperties | undefined = f
    ? { ['--tag-font' as string]: f.plate === 'wide' && f.pw > 1400 ? '15.5px' : '14px', ...(f.top > 1 ? { ['--sky-gap' as string]: `${Math.round(f.top + 40)}px` } : {}) }
    : undefined;

  const hot = (k: string) => (glow === k ? 'v-glow' : '');
  const santaHere = mood !== 'eve';
  const cue = !storedLit && mood === 'december' && !away;
  const skyLabel = mood === 'eve' ? 'The moon: find Santa on the globe' : mood === 'after' ? 'The moon: replay Christmas Eve on the globe' : 'The moon: fly a practice flight around the world';
  const pipLabel = `Pip the owl: show me where to go next (${PLACE_NAMES[suggestion] ?? 'a place'})`;

  /* Everything a child can touch on the plate, in reading order (rows top to bottom, left to right). */
  const items: { key: string; y: number; x: number; node: React.ReactNode }[] = [];
  if (lay && f) {
    const rowY = toPx(f, L.POST_DOOR[plate]).y;
    const add = (key: string, x: number, y: number, node: React.ReactNode) => items.push({ key, x, y, node });
    const spotC = (id: L.Spot['id']) => toPx(f, L.SPOTS[id].box[plate]);

    if (has('write')) add('post', spotC('post').x, rowY, (
      <button key="post" type="button" data-hot className={`vspot vp ${hot('write')}`} style={{ ...L.boxVars(L.SPOTS.post.box), zIndex: 2 }} aria-label="The Post Office: write a letter to Santa" onClick={(e) => enter('write', e, L.POST_DOOR)} />
    ));
    add('tree', spotC('tree').x, rowY, (
      <button key="tree" type="button" data-hot className={`vspot vp ${glow === 'tree' ? 'v-glow' : ''}`} style={{ ...L.boxVars(L.SPOTS.tree.box), zIndex: 2 }} aria-label="The Christmas tree: touch the star to light up the village" onClick={tapTree} />
    ));
    if (has('team')) add('stable', spotC('stable').x, rowY, (
      <button key="stable" type="button" data-hot className={`vspot vp ${hot('team')}`} style={{ ...L.boxVars(L.SPOTS.stable.box), zIndex: 2 }} aria-label="The Stable: meet and feed the reindeer" onClick={(e) => enter('team', e, L.STABLE_DOOR, true)} />
    ));
    if (has('track')) add('moon', lay.moon.x + lay.moon.w / 2, lay.moon.y + lay.moon.h / 2, (
      <button key="moon" type="button" data-hot className={`vspot round v-moonspot ${hot('track')}`} style={{ ...onPlate(f, lay.moon), position: 'absolute', zIndex: 3 }} aria-label={skyLabel} onClick={tapSky}>
        {!reducedMotion && !bedtime && <span className="v-moon-halo" aria-hidden="true" />}
      </button>
    ));
    const pipPt = toPx(f, lay.perch[pipAt]);
    add('pip', pipPt.x, rowY, (
      <Pip key="pip" plate={plate} width={lay.pipW} perch={lay.perch} cue={cue && !bedtime} at={pipAt} flight={flight} reducedMotion={still} label={pipLabel} onTap={tapPip} onLanded={onLanded} />
    ));
    if (hasOrn) add('orn', lay.orn.x + lay.orn.w / 2, rowY, (
      <button
        key="orn"
        type="button"
        data-hot
        className={`v-orn ${hot('advent')} ${plate === 'phone' ? 'tag-below' : 'tag-right'}`}
        style={{ ...onPlate(f, lay.orn), height: 'auto', position: 'absolute', zIndex: 3, ['--orn-px' as string]: `${lay.orn.w}px` }}
        aria-label={`Today's ornament, number ${adventDay}: open the advent calendar`}
        onClick={(e) => enter('advent', e)}
      >
        <img src={asset(L.BAUBLES[(adventDay ?? 0) % L.BAUBLES.length])} alt="" width={174} height={220} draggable={false} />
        <span className="v-orn-n" aria-hidden="true">{adventDay}</span>
        <span className="v-tag v-orn-tag" aria-hidden="true">Calendar</span>
      </button>
    ));
    for (const x of lay.badges) {
      const fly = x.b.place === 'fly';
      const live = x.b.place === 'radio' && mood === 'eve';
      add(x.b.place, x.r.x + x.r.w / 2, x.r.y + x.r.h / 2, (
        <button
          key={x.b.place}
          type="button"
          data-hot
          className={`vbadge ${fly ? 'v-fly' : ''} ${hot(fly ? 'track' : x.b.place)}`}
          style={{ ...onPlate(f, x.r), position: 'absolute', zIndex: 3 }}
          aria-label={fly ? (mood === 'eve' ? 'Find Santa: see him on the globe now' : mood === 'after' ? 'Replay the night: fly the whole Christmas Eve again' : 'Fly with Santa: a practice flight around the world') : (BADGE_LABELS[x.b.place] ?? x.b.place) + (live ? ' (live tonight)' : '')}
          onClick={(e) => (fly ? tapSky(e) : enter(x.b.place, e))}
        >
          <img src={asset(x.b.img)} alt="" width={x.b.size[0]} height={x.b.size[1]} draggable={false} style={{ width: x.icon }} />
          <span className={`v-tag ${x.lines > 1 ? 'two' : ''}`} aria-hidden="true">{live && <i className="v-live-dot" />}{x.label}</span>
        </button>
      ));
    }
    if (hunt.on) L.HUNT.forEach((h, i) => {
      const p = lay.spark[h.id];
      add(`sp-${h.id}`, p.x, p.y, <Sparkle key={`sp-${h.id}`} id={h.id} i={i} at={toPlate(f, p)} got={hunt.found.includes(h.id)} size={lay.sparkle} onTap={tapSparkle(h.id)} />);
    });
    if (santaHere) add('santa', lay.santa.x + lay.santa.w / 2, lay.santa.y + lay.santa.h / 2, (
      <div key="santa" className="v-santa" style={{ ...onPlate(f, lay.santa), height: 'auto', position: 'absolute', zIndex: 4 } as React.CSSProperties}>
        <motion.button
          ref={santaRef}
          type="button"
          data-hot
          className="v-santa-btn"
          aria-label={name ? `Santa: wave hello, ${name}` : 'Santa: wave hello'}
          onClick={tapSanta}
          animate={kick && !still ? { rotate: kick % 2 ? [0, -3.5, 3, -2, 0] : [0, 3.5, -3, 2, 0], y: [0, -10, 0, -4, 0] } : { rotate: 0, y: 0 }}
          transition={{ duration: 1.1, ease: 'easeInOut' }}
        >
          <span className={`block ${still ? '' : 'v-breathe'}`}>
            <img className="v-santa-img" src={asset('/img/v7/santa-900.webp')} srcSet={`${asset('/img/v7/santa-600.webp')} 600w, ${asset('/img/v7/santa-900.webp')} 900w`} sizes={`${Math.round(lay.santa.w)}px`} alt="" width={900} height={780} draggable={false} />
          </span>
          <span className="v-lantern-glow" style={{ left: `${L.SANTA_LANTERN.x * 100}%`, top: `${L.SANTA_LANTERN.y * 100}%` }} aria-hidden="true" />
        </motion.button>
        <img className="v-bank" src={asset('/img/v7/snowbank-1000.webp')} alt="" width={1000} height={257} aria-hidden="true" draggable={false} />
      </div>
    ));
    else add('santa', lay.lantern.x + lay.lantern.w / 2, lay.lantern.y + lay.lantern.h / 2, (
      <div key="santa" className="v-santa" style={{ ...onPlate(f, lay.lantern), height: 'auto', position: 'absolute', zIndex: 4 }}>
        <motion.button
          ref={santaRef}
          type="button"
          data-hot
          className="v-eve-lantern"
          aria-label="Santa's lantern, left glowing on the snow while he flies"
          onClick={tapLantern}
          animate={kick && !still ? { rotate: kick % 2 ? [0, -6, 5, -3, 0] : [0, 6, -5, 3, 0] } : { rotate: 0 }}
          transition={{ duration: 1.1 }}
        >
          <img src={asset('/img/v7/star-lantern-420.webp')} alt="" width={186} height={420} draggable={false} />
          <span className="v-lantern-glow" style={{ left: '50%', top: '58%', width: '130%' }} aria-hidden="true" />
        </motion.button>
        <img className="v-bank" src={asset('/img/v7/snowbank-1000.webp')} alt="" width={1000} height={257} aria-hidden="true" draggable={false} style={{ left: '-150%', width: '400%', bottom: '-26%' }} />
      </div>
    ));
    // Rows: things whose centres are within a row's reach of each other read left to right.
    items.sort((a, b) => a.y - b.y);
    const tol = Math.max(60, f.H * 0.08);
    let rowStart = -Infinity;
    let row = -1;
    const rowOf = new Map<string, number>();
    for (const it of items) { if (it.y - rowStart > tol) { row += 1; rowStart = it.y; } rowOf.set(it.key, row); }
    items.sort((a, b) => rowOf.get(a.key)! - rowOf.get(b.key)! || a.x - b.x);
  }

  /* Santa's speech bubble, above his head (or the lantern's), kept on screen. */
  let bubbleStyle: React.CSSProperties | null = null;
  let tail = '30%';
  if (bubble && lay && f) {
    const who = santaHere ? lay.santa : lay.lantern;
    const bw = Math.min(260, f.W * 0.7);
    const bx = clamp(who.x + who.w * (santaHere ? 0.35 : 0.5) - bw * 0.3, 8, f.W - bw - 8);
    tail = `${clamp(((who.x + who.w * (santaHere ? 0.3 : 0.5) - bx) / bw) * 100, 10, 85)}%`;
    const by = Math.max(70, who.y - 8);
    bubbleStyle = { left: `${((bx - f.left) / f.pw) * 100}%`, bottom: `${((f.top + f.ph - by) / f.ph) * 100}%`, width: bw };
  }

  const tagFor = (id: 'write' | 'team') => lay?.tags.find((t) => t.id === id);
  const boardStyle: React.CSSProperties | undefined = lay
    ? { left: lay.board.x, top: lay.board.y, maxWidth: lay.board.maxW, ['--moon-px' as string]: `${lay.board.moonPx}px`, ...(lay.board.scale < 1 ? { transform: `scale(${lay.board.scale})`, transformOrigin: '50% 0' } : {}) }
    : { visibility: 'hidden' };

  return (
    <section
      id="village"
      aria-label="The North Pole village"
      ref={stage}
      onKeyDown={onKey}
      style={stageStyle}
      className={`vstage ${away ? 'v-away' : ''} ${tabHidden ? 'v-hidden' : ''} ${bedtime ? 'v-bed' : ''} v-mood-${mood} ${f?.short ? 'v-short' : ''}`}
    >
      {lay && (
        <StarJar ref={jarRef} count={stars} jiggle={jiggle} still={still} hunting={hunt.on} onTap={tapJar} style={{ left: lay.jar.x, top: lay.jar.y, width: lay.jar.w, ['--jar-w' as string]: `${lay.jar.w}px` }} />
      )}
      {hunt.on ? (
        <HuntBoard ref={boardRef} found={hunt.found.length} total={L.HUNT.length} said={said} onAgain={() => { hunt.again(); setSaid(null); }} onStop={() => { hunt.stop(); setSaid(null); requestAnimationFrame(() => jarRef.current?.focus({ preventScroll: true })); }} style={boardStyle} short={!!f?.short} narrow={!!lay?.board.narrow} />
      ) : (
        <SkyBoard ref={boardRef} mood={mood} sleeps={sleeps} bedtime={bedtime} name={name} short={!!f?.short} narrow={!!lay?.board.narrow} perRow={lay?.board.perRow ?? 8} style={boardStyle} />
      )}

      {/* The painting's description is its own element: the plate holds every control, so it is a plain container. */}
      <span className="sr-only" role="img" aria-label="A painted North Pole village at night under the moon and the northern lights: a red post office, a big lit Christmas tree with presents, and a green reindeer stable" />
      <div ref={plateRef} className={`vplate ${f ? 'v-framed' : ''}`} style={plateStyle}>
        <Ambient lit={lit} ripple={ripple} bedtime={bedtime} reducedMotion={reducedMotion} starsOff={lay?.starsOff ?? ''} />
        {/* The first magic: the real star pulses softly until it is touched. */}
        {cue && lay && f && (
          <span className={`v-star-cue vpt ${still ? 'still' : ''}`} style={L.ptVars({ wide: L.STAR.wide, phone: L.STAR.phone })} aria-hidden="true"><i /><i /><b /></span>
        )}
        {mood === 'eve' && <span className="v-beam vpt" style={L.ptVars({ wide: L.STAR.wide, phone: L.STAR.phone })} aria-hidden="true" />}
        {bedtime && (
          <>
            <span className="v-zzz" style={{ left: '20%', top: plate === 'wide' ? '36%' : '41%' }} aria-hidden="true">z<b>z</b><i>z</i></span>
            <span className="v-zzz" style={{ left: plate === 'wide' ? '80%' : '82%', top: plate === 'wide' ? '38%' : '45%' }} aria-hidden="true">z<b>z</b><i>z</i></span>
          </>
        )}

        {items.map((it) => it.node)}

        {/* Words on the buildings (part of each building's button, so tapping the word works too). */}
        {lay && f && (['write', 'team'] as const).filter((id) => has(id)).map((id) => {
          const t = tagFor(id);
          if (!t) return null;
          return (
            <span
              key={`tag-${id}`}
              className={`v-tag v-house-tag ${id}`}
              style={{ ...onPlate(f, t.r), position: 'absolute', zIndex: 3 }}
              aria-hidden="true"
              onClick={(e) => (id === 'write' ? enter('write', e, L.POST_DOOR) : enter('team', e, L.STABLE_DOOR, true))}
            >{t.text}</span>
          );
        })}

        {/* At bedtime the sky is not a button: nothing on the screen asks a child to stay up. */}
        {mood === 'eve' && !bedtime && (
          <button type="button" data-hot className="vspot vp" style={{ ...L.boxVars(L.SPOTS.sky.box), zIndex: 1 }} aria-label="The night sky: find Santa on the globe" onClick={tapSky} />
        )}
        <button type="button" data-hot className="vspot v-snowspot vp" style={{ ...snowVars(f), zIndex: 1 }} aria-label="Play in the snow" onClick={tapSnow} />

        {bubble && bubbleStyle && (
          <motion.p
            key={bubble.id}
            role="status"
            className="v-bubble"
            style={{ ...bubbleStyle, position: 'absolute', ['--tail' as string]: tail } as MotionStyle}
            initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
            animate={still ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            transition={still ? { duration: 0.3 } : { type: 'spring', stiffness: 380, damping: 18 }}
          >
            {bubble.text}
            {bubble.small && <small>{bubble.small}</small>}
          </motion.p>
        )}
      </div>

      {!reducedMotion && !bedtime && <Snow />}
      {mood === 'eve' && !still && (
        <span className="v-eve-sleigh" aria-hidden="true">
          <img src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} />
        </span>
      )}

      {/* Effects at the touch point. */}
      {fx.map((x) => (
        <div key={x.id} className="v-fx" style={x.kind === 'flystar' ? { left: 0, top: 0 } : { left: x.x, top: x.y }} aria-hidden="true">
          {x.kind === 'burst' && (<><i className="v-burst" />{SPARKS.map((s, i) => <i key={i} className="v-spark" style={{ ['--dx' as string]: s.dx, ['--dy' as string]: s.dy, ['--c' as string]: PALETTES[1][i % 3] }} />)}</>)}
          {x.kind === 'puff' && <span className="v-puff">{PUFFS.map((s, i) => <i key={i} style={{ ['--dx' as string]: s.dx, ['--dy' as string]: s.dy }} />)}</span>}
          {x.kind === 'prints' && [0, 1, 2, 3].map((i) => (
            <i key={i} className="v-print" style={{ left: (x.flip ? -1 : 1) * (i * 22 - 30) + (i % 2 ? 8 : -8), top: 10 - i * 9, transform: `rotate(${x.flip ? -70 : 70}deg)`, animationDelay: `${i * 140}ms` }} />
          ))}
          {x.kind === 'shock' && <i className="v-shock" />}
          {x.kind === 'flare' && <i className="v-flare" />}
          {x.kind === 'door' && <i className="v-door" />}
          {x.kind === 'nose' && <i className="v-nose" />}
          {x.kind === 'bloom' && <i className="v-bloom" />}
          {x.kind === 'sleigh' && <span className="v-sleigh-sil"><img src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} /></span>}
          {x.kind === 'flystar' && <FlyingStar fx={x} onDone={() => starLanded(x.id)} />}
        </div>
      ))}
    </section>
  );
}
