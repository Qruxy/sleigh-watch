'use client';

/**
 * Places: every part of the site a child can visit (the Sky with the globe,
 * the Post Office, the Stable, the calendar, the camera, the radio, and for
 * grown-ups the Christmas Eve plan and their corner). One opens at a time,
 * gliding in from the point the child touched; a big Home button, Escape and
 * the browser's Back button glide back out to the village.
 *
 * A place is built on its first visit and then stays mounted while hidden, so a
 * half-written letter or an open camera keeps its state. Each visit adds a history entry (#write, #team ...),
 * and every id inside a place (#postmarks, #spotter ...) opens that place
 * first: links, goTo() (lib/goto.ts) and the address bar all work.
 */
import { motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { GOTO_EVENT, type GotoDetail } from '@/lib/goto';
import { play } from '@/lib/sound';
import { stopSpeaking } from '@/lib/voice';
import { ModeSwitch } from '../grown-up-gate';
import { SoundToggle } from '../site-chrome';
import { markVisited, publishPlaceAnchors } from './store';

export interface Place {
  key: string;
  /** Big title in the painted band: "Post Office". */
  label: string;
  /** Ids inside this place that links may point at. The first is the place's own. */
  anchors: string[];
  /** The painted band at the top. */
  art: { small: string; large: string; pos?: string; tone?: string };
  /** Picture next to the title. */
  icon: string;
  /** Full width (the globe), instead of the reading column. */
  full?: boolean;
  node: React.ReactNode;
}

interface Props {
  places: Place[];
  reducedMotion: boolean;
  /** Tells the page which place is open (null: the village). */
  onChange: (key: string | null) => void;
}

interface Open { key: string; origin: { x: number; y: number } | null; trail: boolean; n: number }

function modalOpen(): boolean {
  return !!document.querySelector('[role=dialog][aria-modal=true]');
}

/** How deep the current history entry is: 0 is the village, each place visit pushed one more. */
function depthNow(): number {
  const d = (history.state as { swDepth?: unknown } | null)?.swDepth;
  return typeof d === 'number' && d > 0 ? d : 0;
}
function hasDepth(): boolean {
  return typeof (history.state as { swDepth?: unknown } | null)?.swDepth === 'number';
}
function bare(): string {
  return location.pathname + location.search;
}
function hashId(): string | null {
  // A malformed link (#%, #%E0) must never break the page: treat it as no place.
  try { return decodeURIComponent(location.hash.slice(1)); } catch { return null; }
}
/** Typing in a field: Escape belongs to the field (or the browser), not to the place. */
function editing(el: Element | null): boolean {
  if (!el) return false;
  const h = el as HTMLElement;
  return h.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

export function Places({ places, reducedMotion, onChange }: Props) {
  const [open, setOpen] = useState<Open | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pending = useRef<string | null>(null);
  const waiting = useRef<string | null>(null);
  const n = useRef(0);
  /** Next.js keeps its own router fields in history.state; every entry written here carries them. */
  const nextState = useRef<Record<string, unknown>>({});
  const entry = (depth: number) => ({ ...nextState.current, swDepth: depth });

  // Keyed on the places' ids, not the array (the page rebuilds the array on every clock tick).
  const sig = places.map((p) => `${p.key}:${p.anchors.join(',')}`).join('|');
  const byAnchor = useMemo(() => {
    const m = new Map<string, string>();
    for (const part of sig.split('|')) {
      const [key, anchors] = part.split(':');
      if (!key) continue;
      m.set(key, key);
      for (const a of (anchors ?? '').split(',')) if (a) m.set(a, key);
    }
    return m;
  }, [sig]);
  const byAnchorRef = useRef(byAnchor);
  byAnchorRef.current = byAnchor;
  // The header's keyboard list of places shows only these (no dead #advent link from Christmas Eve on).
  useEffect(() => { publishPlaceAnchors([...byAnchor.keys()]); }, [byAnchor]);

  /**
   * History: the village entry is always a bare address (depth 0) and every place visit
   * sits on top of it with its depth in history.state, so Home is one history.go(-depth)
   * whatever happened in between (Back, Forward, links inside a place, a shared #link).
   */
  const openRef = useRef<(id: string, o?: { origin?: { x: number; y: number }; trail?: boolean; push?: boolean }) => boolean>(() => false);
  openRef.current = (id, o = {}) => {
    const key = byAnchor.get(id);
    if (!key) return false;
    waiting.current = null;
    if (!open) opener.current = document.activeElement as HTMLElement | null;
    n.current += 1;
    setOpen({ key, origin: o.origin ?? null, trail: !!o.trail, n: n.current });
    pending.current = id;
    markVisited(key);
    if (o.push !== false) {
      if (hashId() !== id) history.pushState(entry(depthNow() + 1), '', `#${id}`);
    } else if (!hasDepth()) {
      // Arrived on #id without an entry of ours (a shared link, the address bar): put the
      // village under it, so Back and Home both land on the village, not on this place again.
      history.replaceState(entry(0), '', bare());
      history.pushState(entry(1), '', `#${id}`);
    }
    return true;
  };

  const closeRef = useRef<() => void>(() => {});
  closeRef.current = () => {
    if (!open) return;
    const d = depthNow();
    if (d > 0) {
      history.go(-d); // the popstate below glides out
      return;
    }
    history.replaceState(entry(0), '', bare());
    setOpen(null);
  };

  // A link that names a place not shown yet (the calendar waits for the clock): open it once it appears.
  useEffect(() => {
    const w = waiting.current;
    if (w && byAnchor.has(w)) openRef.current(w, { push: false });
  }, [byAnchor]);

  useEffect(() => {
    const st = history.state as Record<string, unknown> | null;
    if (st?.__NA) nextState.current = { __NA: st.__NA, __PRIVATE_NEXTJS_INTERNALS_TREE: st.__PRIVATE_NEXTJS_INTERNALS_TREE };
    const onGoto = (e: Event) => {
      waiting.current = null;
      const d = (e as CustomEvent<GotoDetail>).detail;
      if (d && openRef.current(d.id, { origin: d.origin, trail: d.trail })) d.handled = true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const id = a?.getAttribute('href')?.slice(1);
      if (!id) return;
      waiting.current = null;
      if (byAnchorRef.current.has(id)) {
        e.preventDefault();
        openRef.current(id, { origin: { x: e.clientX, y: e.clientY } });
      }
    };
    // popstate only: it fires for Back, Forward, history.go and typed #links alike
    // (hashchange would fire as well for most of them and handle each step twice).
    const sync = () => {
      const id = hashId();
      // Any later navigation replaces a link that was still waiting for its place.
      waiting.current = null;
      if (id && openRef.current(id, { push: false })) return;
      if (id && !byAnchorRef.current.has(id)) waiting.current = id;
      // Back to a page address without a place: glide out to the village.
      setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || modalOpen() || editing(document.activeElement)) return;
      closeRef.current();
    };
    window.addEventListener(GOTO_EVENT, onGoto);
    document.addEventListener('click', onClick);
    window.addEventListener('popstate', sync);
    document.addEventListener('keydown', onKey);
    // The first visit: an address with #write opens the Post Office.
    const first = hashId();
    if (first && !openRef.current(first, { push: false })) waiting.current = first;
    return () => {
      window.removeEventListener(GOTO_EVENT, onGoto);
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', sync);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // A place that is gone (grown-up mode switched off while in the Lodge) is closed for good,
  // so it cannot reopen on its own when the mode comes back.
  useEffect(() => {
    if (open && !byAnchor.has(open.key)) closeRef.current();
  }, [open, byAnchor]);

  const active = open && places.some((p) => p.key === open.key) ? open.key : null;
  useEffect(() => { onChange(active); }, [active, onChange]);
  // A voice or clip belongs to the place it was started in: leaving (Home, Back, Escape) or opening another stops it.
  const lastActive = useRef<string | null>(null);
  useEffect(() => {
    if (lastActive.current !== null && lastActive.current !== active) stopSpeaking();
    lastActive.current = active;
  }, [active]);

  // Lock the page behind an open place; give focus back to what opened it on the way out.
  useEffect(() => {
    const html = document.documentElement;
    if (active) {
      html.dataset.place = active;
      html.style.overflow = 'hidden';
    } else {
      delete html.dataset.place;
      html.style.overflow = '';
      const back = opener.current;
      opener.current = null;
      // After the page has lifted `inert` from the village (it learns of the change in the same commit).
      if (back) window.setTimeout(() => { if (document.contains(back)) back.focus({ preventScroll: true }); }, 60);
    }
  }, [active]);
  useEffect(() => () => { delete document.documentElement.dataset.place; document.documentElement.style.overflow = ''; }, []);

  // After a place opens, bring the asked-for element into view inside it.
  useEffect(() => {
    if (!active || !pending.current) return;
    const id = pending.current;
    pending.current = null;
    // Not cancelled on re-render (the clock re-renders every second); both steps are harmless if the place has closed.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLElement>(`[data-place-panel="${active}"]`);
      if (!panel || document.documentElement.dataset.place !== active) return;
      // A child already typing in this room keeps the field where it is: no scroll, no focus move.
      if (panel.contains(document.activeElement) && editing(document.activeElement)) return;
      const place = places.find((p) => p.key === active);
      const el = document.getElementById(id);
      if (!el || place?.anchors[0] === id || id === active) panel.scrollTo({ top: 0 });
      else {
        // Measured through offsets, not on-screen boxes: the panel may still be mid-glide (scaled).
        const go = () => {
          let y = 0;
          for (let n: HTMLElement | null = el; n && n !== panel; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
          panel.scrollTo({ top: Math.max(0, y - 96), behavior: 'auto' });
        };
        go();
        // Correct late image layout only while the reader is still at this anchor.
        const initialTop = panel.scrollTop;
        window.setTimeout(() => {
          if (document.documentElement.dataset.place === active && hashId() === id &&
              Math.abs(panel.scrollTop - initialTop) < 1 && !editing(document.activeElement)) go();
        }, 700);
      }
      // A child who already tapped into the room (a name field, a button) keeps that focus.
      if (!panel.contains(document.activeElement)) panel.querySelector<HTMLElement>('[data-place-home]')?.focus({ preventScroll: true });
    }));
  });

  const close = useCallback(() => { play('whoosh'); closeRef.current(); }, []);

  return (
    <>
      {places.map((p) => (
        <PlaceView
          key={p.key}
          place={p}
          open={active === p.key}
          origin={active === p.key ? open?.origin ?? null : null}
          trail={active === p.key && !!open?.trail}
          n={active === p.key ? open?.n ?? 0 : 0}
          reducedMotion={reducedMotion}
          onHome={close}
        />
      ))}
    </>
  );
}

/**
 * The room header: one compact bar at the top of every open place (Home at the left, the bell and the
 * grown-up switch at the right), inside the safe-area insets. It is sticky inside the place's own scroll,
 * so Home stays in view however far a child scrolls, and it takes its own space: the place starts below
 * it and nothing scrolls under a floating button. Its height is published on the panel as --room-top
 * (plain px, so place code can read it with parseFloat) and used as the panel's scroll-padding-top.
 */
function RoomBar({ onHome, panel }: { onHome: () => void; panel: React.RefObject<HTMLDivElement | null> }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    const p = panel.current;
    if (!el || !p) return;
    const set = () => { const h = Math.round(el.offsetHeight); if (h > 0) p.style.setProperty('--room-top', `${h}px`); };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [panel]);
  return (
    <div ref={bar} className="room-bar">
      <button type="button" data-place-home className="room-home" onClick={onHome} aria-label="Home: back to the village">
        <img src={asset('/img/v7/enamel-home.webp')} alt="" width={193} height={200} />
        <span aria-hidden="true">Home</span>
      </button>
      <span className="room-controls">
        <SoundToggle />
        <ModeSwitch />
      </span>
    </div>
  );
}

function PlaceView({ place, open, origin, trail, n, reducedMotion, onHome }: { place: Place; open: boolean; origin: { x: number; y: number } | null; trail: boolean; n: number; reducedMotion: boolean; onHome: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(open);
  // A place's pictures (its painted band and everything inside) load only once it has been visited:
  // hidden panels are still laid out (visibility, not display), so they would all download with the village.
  const [seen, setSeen] = useState(open);
  const lastOrigin = useRef<string>('50% 50%');
  if (open && origin) lastOrigin.current = `${Math.round(origin.x)}px ${Math.round(origin.y)}px`;
  useEffect(() => { if (open) { setShown(true); setSeen(true); } }, [open]);
  const titleId = `place-${place.key}-title`;
  return (
    <motion.div
      ref={panelRef}
      data-place-panel={place.key}
      role="region"
      aria-labelledby={titleId}
      aria-hidden={!open}
      className="place-panel"
      initial={false}
      animate={open ? 'in' : 'out'}
      variants={{
        in: { opacity: 1, scale: 1, transition: reducedMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 170, damping: 24, opacity: { duration: 0.25 } } },
        out: { opacity: 0, scale: reducedMotion ? 1 : 0.18, transition: { duration: reducedMotion ? 0.15 : 0.38, ease: [0.4, 0, 0.8, 0.4] } },
      }}
      onAnimationComplete={(def) => { if (def === 'out') setShown(false); }}
      style={{ transformOrigin: lastOrigin.current, visibility: open || shown ? 'visible' : 'hidden', pointerEvents: open ? 'auto' : 'none' }}
    >
      {(open || shown) && <RoomBar onHome={onHome} panel={panelRef} />}
      <header className="place-band" style={{ ...(seen || open ? { ['--band-s' as string]: `url(${asset(place.art.small)})`, ['--band-l' as string]: `url(${asset(place.art.large)})` } : {}), backgroundPosition: place.art.pos ?? 'center 35%' }}>
        <span className="place-band-shade" aria-hidden="true" />
        <h2 id={titleId} className="place-title">
          <img src={asset(place.icon)} alt="" width={64} height={64} />
          <span>{place.label}</span>
        </h2>
        {trail && open && !reducedMotion && (
          <motion.span
            key={n}
            className="place-trail"
            aria-hidden="true"
            initial={{ x: '-10vw', y: 40, opacity: 0 }}
            animate={{ x: ['-10vw', '50vw', '110vw'], y: [40, -10, 20], opacity: [0, 1, 0] }}
            transition={{ duration: 2.4, ease: 'easeInOut', delay: 0.3 }}
          >
            <svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.5 6.9L12 17l-6.1 3.5 1.5-6.9L2.1 8.9l7-.7z" fill="#ffd76a" stroke="#fff6cf" strokeWidth="1" /></svg>
          </motion.span>
        )}
      </header>
      {/* The inside is built on the first visit (its pictures load then, not with the village) and then stays. */}
      <div className={`place-body ${place.full ? 'full' : ''}`}>{seen || open ? place.node : null}</div>
    </motion.div>
  );
}
