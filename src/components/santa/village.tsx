'use client';

/**
 * The North Pole Village: every place a child can visit (the advent board,
 * the post office, the camera room, the radio hut, the stable, and for
 * grown-ups the Christmas Eve plan and their corner), one place at a time.
 * Each place stays mounted while hidden, so a half-written letter or an open
 * camera keeps its state. Links to an id inside a place (#write, #cam, ...)
 * open that place first; see goTo in lib/goto.ts.
 */
import NextImage from 'next/image';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { GOTO_EVENT, type GotoDetail } from '@/lib/goto';

export interface Room {
  key: string;
  /** Signpost word, short enough for a phone: "Post Office". */
  label: string;
  /** What happens there, one line: "Write to Santa". */
  doing: string;
  /** Picture in /img, without the extension. */
  icon: string;
  /** Ids inside this room that links may point at. The first is the room's own. */
  anchors: string[];
  /** A small flag on the signpost ("New", "Live"). */
  flag?: string;
  node: React.ReactNode;
}

interface Props {
  rooms: Room[];
  initial: string;
  name: string;
  reducedMotion: boolean;
}

/** Header (56 px) + the sticky signposts; what a scrolled-to place must clear. */
function stickyOffset(): number {
  const bar = document.querySelector<HTMLElement>('[data-village-signs]');
  return 56 + (bar?.offsetHeight ?? 80) + 8;
}

export function Village({ rooms, initial, name, reducedMotion }: Props) {
  const uid = useId();
  const [active, setActive] = useState(initial);
  // The family has not picked a place yet: follow the page's suggestion (it changes on Christmas Eve).
  const chosen = useRef(false);
  useEffect(() => { if (!chosen.current) setActive(initial); }, [initial]);
  const current = rooms.some((r) => r.key === active) ? active : rooms[0]?.key;
  const pending = useRef<string | null>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Keyed on the rooms' ids, not the array (the page rebuilds the array on every clock tick).
  const sig = rooms.map((r) => `${r.key}:${r.anchors.join(',')}`).join('|');
  const byAnchor = useMemo(() => {
    const m = new Map<string, string>();
    for (const part of sig.split('|')) {
      const [key, anchors] = part.split(':');
      m.set(key, key);
      for (const a of anchors.split(',')) if (a) m.set(a, key);
    }
    return m;
  }, [sig]);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id) ?? document.getElementById(`${uid}-panel-${byAnchor.get(id)}`);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - stickyOffset();
    window.scrollTo({ top: Math.max(0, y), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [uid, byAnchor, reducedMotion]);

  /** Open the room holding `id` and bring it into view after it renders. */
  const open = useCallback((id: string, focusTab = false) => {
    const key = byAnchor.get(id);
    if (!key) return false;
    chosen.current = true;
    setActive(key);
    const room = rooms.find((r) => r.key === key);
    // The room's own id scrolls to the room's top, so its signposts stay in sight.
    pending.current = room && room.anchors[0] === id ? `${uid}-panel-${key}` : id;
    if (focusTab) tabs.current[key]?.focus();
    return true;
  }, [byAnchor, rooms, uid]);

  // The listeners below are attached once; they reach the latest rooms through refs,
  // so a clock tick (which rebuilds the room list) never re-runs them.
  const openRef = useRef(open);
  openRef.current = open;
  const hasRef = useRef((id: string) => byAnchor.has(id));
  hasRef.current = (id: string) => byAnchor.has(id);
  // A link that names a room not shown yet (the calendar waits for the clock): open it once it appears.
  const waiting = useRef<string | null>(null);

  useEffect(() => {
    if (!pending.current) return;
    const id = pending.current;
    pending.current = null;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(id)));
    return () => cancelAnimationFrame(raf);
  });

  useEffect(() => {
    const w = waiting.current;
    if (w && byAnchor.has(w)) { waiting.current = null; openRef.current(w); }
  }, [byAnchor]);

  // goTo() calls, in-page links, real changes of the address bar hash, and the first visit.
  useEffect(() => {
    const onGoto = (e: Event) => {
      const d = (e as CustomEvent<GotoDetail>).detail;
      if (d && openRef.current(d.id)) d.handled = true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const id = a?.getAttribute('href')?.slice(1);
      if (id && hasRef.current(id)) {
        // Handled here without touching the address bar, so nothing can re-apply it later.
        e.preventDefault();
        openRef.current(id);
      }
    };
    const onHash = () => {
      // A malformed link (#%, #%E0) must never break the page: ignore it.
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      if (!id) return;
      if (!openRef.current(id)) waiting.current = id;
    };
    window.addEventListener(GOTO_EVENT, onGoto);
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', onHash);
    onHash();
    return () => {
      window.removeEventListener(GOTO_EVENT, onGoto);
      document.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % rooms.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + rooms.length) % rooms.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = rooms.length - 1;
    if (j < 0) return;
    e.preventDefault();
    chosen.current = true;
    waiting.current = null;
    setActive(rooms[j].key);
    tabs.current[rooms[j].key]?.focus();
  };

  const idx = Math.max(0, rooms.findIndex((r) => r.key === current));
  const next = rooms.length > 1 ? rooms[(idx + 1) % rooms.length] : null;

  return (
    <section id="village" aria-labelledby={`${uid}-title`} className="village relative mt-4 scroll-mt-16">
      <div className="village-sky" aria-hidden="true" />
      <div className="container relative mx-auto flex items-center justify-center gap-3 px-4 pt-8 sm:gap-6 sm:pt-12">
        <NextImage src={asset('/img/village-signpost.webp')} alt="" width={256} height={256} className="village-post h-24 w-24 shrink-0 object-contain sm:h-36 sm:w-36" />
        <div className="text-left">
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">The North Pole Village</p>
          <h2 id={`${uid}-title`} className="mt-1 font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
            {name ? `Where to next, ${name}?` : 'Where to next?'}
          </h2>
          <p className="mt-1 max-w-xl text-base text-slate-300 sm:text-lg">Pick a place in Santa&apos;s village. Every door is open.</p>
        </div>
      </div>

      <div data-village-signs className="village-signs sticky top-14 z-20 mt-6">
        <div
          role="tablist"
          aria-label="Places in the North Pole Village"
          className="village-track container mx-auto flex snap-x gap-2 overflow-x-auto px-4 py-2.5 sm:justify-center sm:gap-3"
        >
          {rooms.map((r, i) => {
            const on = r.key === current;
            return (
              <button
                key={r.key}
                ref={(el) => { tabs.current[r.key] = el; }}
                id={`${uid}-tab-${r.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${uid}-panel-${r.key}`}
                tabIndex={on ? 0 : -1}
                onClick={() => { chosen.current = true; waiting.current = null; setActive(r.key); }}
                onKeyDown={(e) => onKey(e, i)}
                className={`vhouse press relative flex shrink-0 snap-start items-center gap-2 rounded-2xl px-3 py-2 text-left sm:gap-3 sm:px-4 ${on ? 'vhouse-on' : ''}`}
              >
                <NextImage src={asset(`/img/${r.icon}.webp`)} alt="" width={48} height={48} className="vhouse-icon h-9 w-9 shrink-0 object-contain sm:h-11 sm:w-11" />
                <span className="min-w-0">
                  <span className="block whitespace-nowrap font-display text-[15px] font-bold leading-tight sm:text-base">{r.label}</span>
                  <span className="block whitespace-nowrap text-xs leading-tight opacity-80">{r.doing}</span>
                </span>
                {r.flag && (
                  <span className="vhouse-flag absolute -right-1 -top-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">{r.flag}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {rooms.map((r) => (
        <div
          key={r.key}
          id={`${uid}-panel-${r.key}`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${r.key}`}
          hidden={r.key !== current}
          className="container mx-auto px-4 pt-6"
        >
          {r.node}
        </div>
      ))}

      {next && (
        <div className="container mx-auto mt-10 px-4">
          <button
            type="button"
            onClick={() => open(next.anchors[0] ?? next.key, true)}
            className="press village-next mx-auto flex min-h-[64px] w-full max-w-md items-center gap-3 rounded-full px-4 text-left"
          >
            <NextImage src={asset(`/img/${next.icon}.webp`)} alt="" width={48} height={48} className="h-11 w-11 shrink-0 object-contain" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-wider text-amber-200/90">Next door</span>
              <span className="block truncate font-display text-lg font-bold text-white">{next.label}: {next.doing}</span>
            </span>
            <span aria-hidden="true" className="text-2xl text-amber-200">→</span>
          </button>
        </div>
      )}
    </section>
  );
}
