'use client';

/**
 * The child's North Pole postmark book: one inked stamp for each thing they
 * really did on the site, a keepsake picture made on the device, and a small
 * celebration whenever a new stamp lands.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useReducedMotionLive } from '@/lib/reduced-motion';
import { useEffect, useId, useRef, useState } from 'react';
import { POSTMARKS, POSTMARK_NEW, usePostmarks, type PostmarkDef } from '@/lib/postmarks';
import { play } from '@/lib/sound';
import { asset } from '@/lib/asset';

function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
}

export function Stamp({ def, day, size = 132, tilt = 0, paper = false }: { def: PostmarkDef; day?: string; size?: number; tilt?: number; paper?: boolean }) {
  const id = useId().replace(/:/g, '');
  const earned = !!day;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={earned ? `${def.title} postmark, ${dayLabel(day!)}` : `${def.title}: not stamped yet`} style={{ transform: `rotate(${tilt}deg)` }} className="block">
      <defs>
        <path id={`${id}-ring`} d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
        <filter id={`${id}-ink`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      {earned ? (
        <g filter={`url(#${id}-ink)`} fill="none" stroke={def.ink} opacity="0.92">
          <circle cx="60" cy="60" r="55" strokeWidth="3" />
          <circle cx="60" cy="60" r="49" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="31" strokeWidth="1.5" />
          <text fill={def.ink} stroke="none" fontSize="11.5" fontWeight="800" letterSpacing="1.6" fontFamily="var(--font-display), system-ui">
            <textPath href={`#${id}-ring`} startOffset="2%">{`NORTH POLE ★ ${def.title.toUpperCase()} ★`}</textPath>
          </text>
          <path d={def.mark} transform="translate(46 44) scale(1.17)" stroke={def.ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill={def.id === 'stars' || def.id === 'stable' ? def.ink : 'none'} />
          <text x="60" y="84" textAnchor="middle" fill={def.ink} stroke="none" fontSize="9" fontWeight="700" fontFamily="var(--font-display), system-ui">{dayLabel(day!).toUpperCase()}</text>
        </g>
      ) : (
        <g fill="none" stroke={paper ? 'rgba(122,74,36,0.45)' : 'rgba(255,236,200,0.35)'} strokeDasharray="4 5" strokeWidth="2">
          <circle cx="60" cy="60" r="52" />
          {!paper && <text x="60" y="66" textAnchor="middle" fill="rgba(255,236,200,0.45)" stroke="none" fontSize="24" fontFamily="var(--font-display), system-ui">?</text>}
        </g>
      )}
    </svg>
  );
}

const TILTS = [-8, 5, -3, 9, -6, 4, -10];

async function drawKeepsake(name: string, book: Record<string, string>): Promise<Blob> {
  const W = 1200, H = 900;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('This browser cannot draw pictures.');
  // Paper.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fdf3dc'); bg.addColorStop(1, '#f4e2b8');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#b3122b'; g.lineWidth = 14; g.strokeRect(22, 22, W - 44, H - 44);
  g.strokeStyle = '#e2b54a'; g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80);
  const family = getComputedStyle(document.body).getPropertyValue('--font-display') || 'system-ui';
  g.fillStyle = '#8b1426'; g.textAlign = 'center';
  g.font = `700 64px ${family}, system-ui, sans-serif`;
  g.fillText(name ? `${name}'s North Pole Postmarks` : 'My North Pole Postmarks', W / 2, 135);
  g.fillStyle = '#5b3a1c'; g.font = `500 28px ${family}, system-ui, sans-serif`;
  const got = POSTMARKS.filter((p) => book[p.id]);
  g.fillText(`${got.length} of ${POSTMARKS.length} stamped · Christmas 2026`, W / 2, 185);
  // Stamps: render each SVG stamp to an image.
  const cols = 4, cell = 250, top = 230;
  for (let i = 0; i < POSTMARKS.length; i++) {
    const p = POSTMARKS[i];
    const x = 600 - (cols * cell) / 2 + (i % cols) * cell + (Math.floor(i / cols) === 1 ? cell / 2 : 0);
    const y = top + Math.floor(i / cols) * 300;
    if (book[p.id]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="200" height="200">
        <g fill="none" stroke="${p.ink}" opacity="0.92"><circle cx="60" cy="60" r="55" stroke-width="3"/><circle cx="60" cy="60" r="49" stroke-width="1.5"/><circle cx="60" cy="60" r="31" stroke-width="1.5"/></g>
        <path d="${p.mark}" transform="translate(46 44) scale(1.17)" stroke="${p.ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="${p.id === 'stars' || p.id === 'stable' ? p.ink : 'none'}"/>
        <text x="60" y="84" text-anchor="middle" fill="${p.ink}" font-size="9" font-weight="700" font-family="sans-serif">${dayLabel(book[p.id]).toUpperCase()}</text></svg>`;
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode().catch(() => undefined);
      g.save(); g.translate(x + 125, y + 100); g.rotate((TILTS[i % TILTS.length] * Math.PI) / 180);
      g.drawImage(img, -100, -100, 200, 200); g.restore();
      g.fillStyle = p.ink; g.font = `700 26px ${family}, system-ui, sans-serif`;
      g.fillText(p.title, x + 125, y + 238);
    } else {
      g.setLineDash([10, 12]); g.strokeStyle = 'rgba(122,74,36,0.35)'; g.lineWidth = 4;
      g.beginPath(); g.arc(x + 125, y + 100, 88, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(122,74,36,0.45)'; g.font = `600 24px ${family}, system-ui, sans-serif`;
      g.fillText(p.title, x + 125, y + 238);
    }
  }
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
}

/** Where each stamp is earned: a picture for the empty slot, and the place it leads to. */
const WHERE: Record<string, { icon: string; href?: string; go?: string }> = {
  letter: { icon: '/img/v7/enamel-letter.webp', href: '#write', go: 'Write' },
  stars: { icon: '/img/v7/enamel-star.webp' },
  stable: { icon: '/img/v7/enamel-deer.webp', href: '#team', go: 'Stable' },
  wave: { icon: '/img/v7/enamel-globe.webp', href: '#track', go: 'Sky' },
  practice: { icon: '/img/v7/enamel-sleigh.webp', href: '#track', go: 'Sky' },
  advent: { icon: '/img/v7/bauble-red.webp', href: '#advent', go: 'Calendar' },
  cam: { icon: '/img/v7/enamel-camera.webp', href: '#cam', go: 'Camera' },
};

export function PostmarkBook({ name }: { name: string }) {
  const book = usePostmarks();
  const got = POSTMARKS.filter((p) => book[p.id]).length;
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const keep = async () => {
    setBusy(true); setNote('');
    try {
      const blob = await drawKeepsake(name, book);
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not make the picture.');
    } finally { setBusy(false); }
  };

  return (
    <section id="postmarks" aria-labelledby="postmarks-title" className="p4-album relative mx-auto mt-10 max-w-3xl scroll-mt-40">
      <div className="p4-album-page">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={asset('/img/v7/enamel-book.webp')} alt="" width={64} height={64} className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_3px_3px_rgba(0,0,0,0.35)] sm:h-16 sm:w-16" />
            <div>
              <h2 id="postmarks-title" className="font-display text-2xl font-bold leading-tight text-[#5b1220] sm:text-3xl">{name ? `${name}'s postmark book` : 'My postmark book'}</h2>
              <p className="mt-1 text-[#5b3a1c]">
                <span className="font-display text-xl font-bold text-[#8b1426]">{got} of {POSTMARKS.length}</span> stamps. Each one is something you really did.
              </p>
            </div>
          </div>
          {got > 0 && (
            <button type="button" onClick={keep} disabled={busy} className="p4-chip p4-chip-gold">
              <img src={asset('/img/v7/enamel-star.webp')} alt="" width={44} height={44} />
              <span>{busy ? 'Printing…' : 'Make my keepsake'}</span>
            </button>
          )}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4" role="list">
          {POSTMARKS.map((p, i) => {
            const day = book[p.id];
            const w = WHERE[p.id];
            const empty = (
              <>
                <span className="relative block">
                  <Stamp def={p} paper size={104} />
                  {w && <img src={asset(w.icon)} alt="" width={56} height={56} className="p4-album-ghost" />}
                </span>
                <span className="mt-1 block font-display text-base font-bold text-[#7a5a3a]">{p.title}</span>
                <span className="block text-sm leading-snug text-[#6b4a2a]">{hint(p.id)}</span>
                {w?.go && <span className="p4-album-go"><span className="sr-only">Go to: </span>{w.go} <span aria-hidden="true">›</span></span>}
              </>
            );
            return (
              <li key={p.id} className="flex flex-col items-center text-center">
                {day ? (
                  <>
                    <Stamp def={p} day={day} tilt={TILTS[i % TILTS.length]} size={112} />
                    <p className="mt-1 font-display text-base font-bold text-[#3b2412]">{p.title}</p>
                    <p className="text-sm leading-snug text-[#5b3a1c]">{p.did}</p>
                  </>
                ) : w?.href ? (
                  <a href={w.href} className="p4-album-slot">{empty}</a>
                ) : (
                  <div className="p4-album-slot">{empty}</div>
                )}
              </li>
            );
          })}
        </ul>
        {note && <p role="status" className="mt-3 font-bold text-[#8b1426]">{note}</p>}
        {url && (
          <div className="mt-5 rounded-2xl bg-[#3b2412]/10 p-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
            <img src={url} alt="Postmark keepsake" className="mx-auto max-h-80 w-auto rounded-lg shadow-lg" />
            <a href={url} download={`north-pole-postmarks${name ? `-${name.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}.png`} className="p4-chip p4-chip-gold mt-3">
              <span>Download to print or keep</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

function hint(id: string): string {
  switch (id) {
    case 'letter': return 'Send Santa a letter';
    case 'stars': return 'Touch the star on the village tree';
    case 'stable': return 'Feed every reindeer in the stable';
    case 'wave': return 'Wave at Santa in the sky';
    case 'practice': return 'Watch a whole practice flight';
    case 'advent': return 'Open a calendar door';
    case 'cam': return 'Catch Santa on the North Pole Cam';
    default: return '';
  }
}

/** How long a new-postmark badge stays (ms): long enough to read the title, short enough to stay out of the way. */
const TOAST_MS = 3000;

/** The badge's size in CSS px (stamp 44 + text), used to find a free spot before it shows. */
const TOAST_W = 280;
const TOAST_H = 56;
const EDGE = 12;

type Spot = { top: number; left: number; w: number; align: 'flex-start' | 'center' | 'flex-end'; compact?: boolean };
/** A box the badge should not cover, and how much covering it would hurt. */
type Avoid = { r: DOMRect; weight: number };

/**
 * Where the badge may sit without covering any control or heading that is on top on screen now.
 * Tried in order: down the right edge from under the room header, then down the left edge, then down the
 * middle (map corner controls count as buttons). The first free spot wins; if none is free, the one that covers least.
 * The room header's height comes from --room-top on the open place panel (72px when not set).
 */
function pickSpot(title: string): Spot {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // About the badge's own width: the stamp, then the longer of 'NEW POSTMARK!' and the title.
  const w = Math.min(TOAST_W, vw - EDGE * 2, Math.round(88 + Math.max(112, title.length * 9.6)));
  const place = document.documentElement.dataset.place;
  const panel = place ? document.querySelector<HTMLElement>(`[data-place-panel="${place}"]`) : null;
  const rt = panel ? parseFloat(getComputedStyle(panel).getPropertyValue('--room-top')) : NaN;
  const top = (Number.isFinite(rt) ? rt : 72) + 8;
  const bottom = vh - EDGE - TOAST_H;
  // Right edge from the top down (every 24 px, so a gap between two pieces is found), then the left
  // edge, then the middle of the top and bottom edges.
  const ys: number[] = [];
  for (let y = top; y < bottom; y += 24) ys.push(Math.round(y));
  ys.push(Math.round(bottom));
  const cands: Spot[] = [
    ...ys.map((y): Spot => ({ top: y, left: vw - EDGE - w, w, align: 'flex-end' })),
    ...ys.map((y): Spot => ({ top: y, left: EDGE, w, align: 'flex-start' })),
    // The middle column too: on a narrow phone the gap between a map's corner controls is often the only room.
    ...ys.map((y): Spot => ({ top: y, left: Math.round((vw - w) / 2), w, align: 'center' })),
  ];
  const avoid = avoidBoxes();
  for (const c of cands) if (covered(c, avoid) === 0) return c;
  // No room for the whole badge: the stamp alone (a 56 px disc) at the same places.
  const d = TOAST_H;
  for (const c of cands) {
    const s: Spot = { ...c, w: d, compact: true, left: c.align === 'flex-end' ? vw - EDGE - d : c.align === 'flex-start' ? EDGE : (vw - d) / 2 };
    if (covered(s, avoid) === 0) return s;
  }
  // Still nothing free: the whole badge where it hurts least (over a picture or text, never over a button
  // when anything else is possible: a control weighs far more than a heading, a heading more than text).
  let best = cands[0];
  let bestCost = Infinity;
  for (const c of cands) {
    const cost = covered(c, avoid);
    if (cost < bestCost) { bestCost = cost; best = c; }
  }
  return best;
}

/** Every control, heading and line of text that is really on top at its own centre (so the village under
 *  an open place, hidden panels and screen-reader-only text do not count; the badge itself takes no hits). */
function avoidBoxes(): Avoid[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const avoid: Avoid[] = [];
  const sel = 'button, a[href], input, textarea, select, summary, [role="button"], [role="tab"], [role="slider"], h1, h2, h3, h4, p, li, label, [data-toast-avoid]';
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
    if (el.closest('[data-postmark-toast]')) continue;
    if ((el.tagName === 'P' || el.tagName === 'LI') && !el.textContent?.trim()) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
    const cx = Math.min(vw - 1, Math.max(0, r.left + r.width / 2));
    const cy = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || !(el === hit || el.contains(hit) || hit.contains(el))) continue;
    const tag = el.tagName;
    const weight = el.matches('button, a[href], input, textarea, select, summary, [role="button"], [role="tab"], [role="slider"]') ? 100
      : /^H[1-4]$/.test(tag) || el.hasAttribute('data-toast-avoid') ? 30 : tag === 'P' || tag === 'LI' || tag === 'LABEL' ? 4 : 1;
    avoid.push({ r, weight });
  }
  // The map's own corner controls (the attribution (i), zoom): often under a picture or veil at their centre,
  // so the hit test above can miss them, but they are real buttons the badge must not sit on.
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('.maplibregl-ctrl-attrib, .maplibregl-ctrl-group'))) {
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
    if (getComputedStyle(el).visibility === 'hidden' || el.closest('[inert], [aria-hidden="true"]')) continue;
    avoid.push({ r, weight: 100 });
  }
  return avoid;
}

/** A stage that must never carry the badge is on screen (the letter flight: Pip takes the letter there,
 *  and the album right under it already shows the new stamp). */
function held(): boolean {
  const vh = window.innerHeight;
  return Array.from(document.querySelectorAll<HTMLElement>('[data-toast-hold]')).some((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh;
  });
}

/** How much the badge at `c` would cover: overlapped area, weighted by what is under it (0 = free). */
function covered(c: { top: number; left: number; w: number; h?: number }, avoid: Avoid[]): number {
  let cost = 0;
  const h = c.h ?? TOAST_H;
  for (const { r, weight } of avoid) {
    const x = Math.min(c.left + c.w, r.right) - Math.max(c.left, r.left);
    const y = Math.min(c.top + h, r.bottom) - Math.max(c.top, r.top);
    if (x > 0 && y > 0) cost += x * y * weight;
  }
  return cost;
}

/**
 * The celebration when a new postmark lands: a small badge with the stamp thumping down, then gone.
 * It is placed where it covers no control or heading (see pickSpot: under the room header first,
 * the bottom edge if that is busy), so it never hides a place title, a button, Santa's reply or
 * Pip's bubble, and it never takes a tap (pointer-events: none). Reduced motion: a plain fade.
 */
export function PostmarkToast() {
  const [shown, setShown] = useState<PostmarkDef | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  // Whether the dock may glide to its next spot: never on a first placement (the badge is placed, then fades and
  // scales in where it stays), and on a later move only when the straight path between the two spots crosses no
  // control, heading or text (otherwise it jumps).
  const [glide, setGlide] = useState(false);
  const spotRef = useRef<Spot | null>(null);
  spotRef.current = spot;
  const calm = useReducedMotionLive();
  useEffect(() => {
    let t = 0;
    let w = 0;
    const on = (e: Event) => {
      const def = POSTMARKS.find((p) => p.id === (e as CustomEvent<string>).detail);
      if (!def) return;
      window.clearTimeout(t);
      window.clearTimeout(w);
      // A stamp often lands as the room changes (the letter turns into the flight): find the free spot
      // once that change has drawn, then show the badge.
      w = window.setTimeout(() => {
        // The letter flight is playing: no floating badge over it (the stamp still lands in the album).
        if (held()) return;
        setGlide(false);
        setSpot(pickSpot(def.title));
        setShown(def);
        play('stamp');
        t = window.setTimeout(() => setShown(null), TOAST_MS);
      }, 350);
    };
    window.addEventListener(POSTMARK_NEW, on);
    return () => { window.removeEventListener(POSTMARK_NEW, on); window.clearTimeout(t); window.clearTimeout(w); };
  }, []);
  // The room can still move under the badge (a card springing in, a scroll): while it shows, it steps
  // to another free spot if something it must not cover arrives under it.
  useEffect(() => {
    if (!shown) return;
    const title = shown.title;
    const iv = window.setInterval(() => {
      if (held()) { setShown(null); return; }
      const cur = spotRef.current;
      const avoid = avoidBoxes();
      if (!cur || covered(cur, avoid) === 0) return;
      const next = pickSpot(title);
      if (next.top === cur.top && next.left === cur.left && next.compact === cur.compact) return;
      // The box the badge sweeps through on the way: free means it may glide, anything under it means a jump.
      const left = Math.min(cur.left, next.left);
      const top = Math.min(cur.top, next.top);
      const sweep = { left, top, w: Math.max(cur.left + cur.w, next.left + next.w) - left, h: Math.max(cur.top, next.top) + TOAST_H - top };
      setGlide(covered(sweep, avoid) === 0);
      setSpot(next);
    }, 250);
    return () => window.clearInterval(iv);
  }, [shown]);
  const today = new Date();
  const day = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  return (
    <div aria-live="polite" className="pm-toast-dock pointer-events-none fixed z-50" style={spot ? { top: spot.top, left: spot.left, width: spot.w, display: 'flex', justifyContent: spot.align, transition: calm || !glide ? 'none' : 'top 0.25s ease, left 0.25s ease' } : { left: EDGE, bottom: EDGE }}>
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.id}
            data-postmark-toast={shown.id}
            className={`pointer-events-none flex h-14 w-fit max-w-full items-center gap-2 rounded-full border-2 border-amber-300/70 bg-[#1a1030]/95 py-1 pl-1 text-left shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${spot?.compact ? 'pr-1' : 'pr-4'}`}
            initial={calm ? { opacity: 0 } : { y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={calm ? { opacity: 0 } : { y: -10, opacity: 0 }}
            transition={calm ? { duration: 0.2 } : { type: 'spring', stiffness: 320, damping: 26 }}
          >
            <motion.span className="shrink-0 rounded-full bg-[#fdf3dc] p-0.5" initial={calm ? false : { scale: 1.3, rotate: -25 }} animate={{ scale: 1, rotate: -6 }} transition={{ delay: 0.12, type: 'spring', stiffness: 400, damping: 14 }}>
              <Stamp def={shown} day={day} size={44} />
            </motion.span>
            {/* With no free room for the words, the stamp alone shows (the words stay for screen readers). */}
            <span className={spot?.compact ? 'sr-only' : 'min-w-0 leading-tight'}>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-amber-200">New postmark!</span>
              <span className="block truncate font-display text-base font-bold text-white">{shown.title}</span>
              <span className="sr-only">{shown.did}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
