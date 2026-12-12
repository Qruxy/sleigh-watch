'use client';

/**
 * The calendar on the tree: twenty-four glass baubles hang on the glowing
 * village tree, one to open each December morning. Today's bauble glows;
 * tapping it makes it turn, light spills out and the day's surprise appears
 * (read aloud in the right voice when the bell is on). Earlier baubles stay
 * lit and can be opened again; later ones are asleep and say how many sleeps
 * to wait. Opened days are remembered on this device only.
 */
import './advent-doors.css';
import { award } from '@/lib/postmarks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { asset } from '@/lib/asset';
import { play, soundOn } from '@/lib/sound';
import { speak, type Role } from '@/lib/voice';
import { DOORS, type Door } from '@/lib/santa/advent';
import { ReadAloud } from '@/components/read-aloud';

const KIND: Record<Door['kind'], string> = { job: 'Today\'s job', joke: 'A joke', secret: 'A North Pole secret' };
const GLASS = ['red', 'teal', 'blue', 'plum'] as const;
const glass = (day: number) => GLASS[(day - 1) % 4];
const bauble = (day: number, h: 240 | 520) => asset(`/img/v7/p8a-bauble-${glass(day)}-${h}.webp`);
const roleOf = (who: string): Role => (who === 'Santa' ? 'santa' : who === 'The elves' ? 'elf' : 'reindeer');

/*
 * The tree, measured in percent of its width (the tree keeps its shape at every size: it scales, never stretches).
 * Rows hang 1, 2, 3, 4, 5, 4, 5 baubles: 24 in all, day 1 under the star, read left to right.
 */
const ROWS = [1, 2, 3, 4, 5, 4, 5];
const STEP_X = 17.5;
const ROW_Y = (r: number) => 24 + r * 15.4;
const SPOTS: { day: number; x: number; y: number }[] = (() => {
  const out: { day: number; x: number; y: number }[] = [];
  let day = 1;
  ROWS.forEach((n, r) => {
    for (let i = 0; i < n; i++) out.push({ day: day++, x: 50 + (i - (n - 1) / 2) * STEP_X, y: ROW_Y(r) });
  });
  return out;
})();

/** Fairy lights strung across the tiers: little swoops, each light twinkling on its own beat. */
const LIGHTS: { x: number; y: number; c: string; d: number }[] = (() => {
  const swoops = [
    { y: 30, hw: 12, sag: 5 },
    { y: 47, hw: 22, sag: 6 },
    { y: 63, hw: 31, sag: 7 },
    { y: 79, hw: 38, sag: 7 },
    { y: 95, hw: 42, sag: 8 },
    { y: 111, hw: 46, sag: 8 },
  ];
  const colours = ['#ffd76a', '#ff7a7a', '#ffe9a8', '#7fe0d0', '#ffb347'];
  const out: { x: number; y: number; c: string; d: number }[] = [];
  let k = 0;
  for (const s of swoops) {
    const n = Math.round(s.hw / 3.2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      out.push({ x: 50 - s.hw + 2 * s.hw * t, y: s.y - s.hw * 0.18 + (2 * s.hw * 0.18) * t + s.sag * 4 * t * (1 - t), c: colours[k % colours.length], d: (k * 0.37) % 2.4 });
      k++;
    }
  }
  return out;
})();

/** The day of December in the viewer's own calendar: 0 before December, 25+ after Christmas Eve. */
function decemberDay(now: number): number {
  const d = new Date(now);
  if (d.getMonth() !== 11) return d.getMonth() < 11 ? 0 : 31;
  return d.getDate();
}

export function AdventDoors({ now, name, reducedMotion }: { now: number; name: string; reducedMotion: boolean }) {
  const today = decemberDay(now);
  const [opened, setOpened] = useState<number[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const [nudge, setNudge] = useState<{ day: number; text: string; n: number } | null>(null);
  const [punch, setPunch] = useState(false);
  /** The bauble that was just touched: it turns and spills light on the tree (n restarts the effect). */
  const [burst, setBurst] = useState<{ day: number; n: number } | null>(null);
  const burstN = useRef(0);
  const card = useRef<HTMLDivElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const list = useRef<HTMLOListElement | null>(null);

  const key = `sleighwatch-advent-${new Date(now).getFullYear()}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
      // Only doors whose day has come can be open (a changed clock cannot spoil the rest).
      setOpened(Array.isArray(saved) ? saved.filter((d) => Number.isInteger(d) && d >= 1 && d <= Math.min(today, 24)) : []);
    } catch { /* fresh calendar */ }
  }, [key, today]);

  const door = useMemo(() => DOORS.find((d) => d.day === shown) ?? null, [shown]);

  // The surprise comes into view (and takes the keyboard) once it has appeared. With another door
  // open, the old card first plays its exit (AnimatePresence mode wait): wait for the new card itself.
  useEffect(() => {
    if (shown == null) return;
    let tries = 0;
    let t = 0;
    const run = () => {
      const el = card.current;
      if (!el || !el.isConnected || el.dataset.day !== String(shown)) {
        if (++tries < 40) t = window.setTimeout(run, 30);
        return;
      }
      el.focus({ preventScroll: true });
      // Measured from the layout (offsetTop), not the screen box: the card is still springing in
      // (moved down and scaled), so its screen box is not where it will settle.
      const panel = el.closest<HTMLElement>('[data-place-panel]');
      if (!panel) {
        const r = el.getBoundingClientRect();
        if (r.top >= 72 && r.bottom <= window.innerHeight) return;
        el.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }
      let y = 0;
      for (let n: HTMLElement | null = el; n && n !== panel; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
      const rt = parseFloat(getComputedStyle(panel).getPropertyValue('--room-top'));
      const clear = (Number.isFinite(rt) ? rt : 72) + 12;
      const top = y - panel.scrollTop;
      // Already wholly in view below the room header: leave the place where it is.
      if (top >= clear && top + el.offsetHeight <= panel.clientHeight) return;
      // Scroll only as far as needed to show the whole card (its top never under the header,
      // never past the end of the panel), so the calendar heading is not pushed against the header.
      const fits = el.offsetHeight + 16 <= panel.clientHeight - clear;
      const want = fits ? Math.min(y - clear, y + el.offsetHeight + 16 - panel.clientHeight) : y - clear;
      const end = Math.max(0, panel.scrollHeight - panel.clientHeight);
      const target = Math.max(0, Math.min(end, want));
      if (Math.abs(target - panel.scrollTop) < 2) return;
      panel.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' });
    };
    t = window.setTimeout(run, 60);
    return () => window.clearTimeout(t);
  }, [shown, reducedMotion]);

  if (today < 1) return null;

  const open = (day: number, from?: HTMLElement | null) => {
    if (day > today) {
      const sleeps = day - today;
      const n = ++burstN.current;
      play('nope');
      setNudge({ day, n, text: `Not yet! ${sleeps} more ${sleeps === 1 ? 'sleep' : 'sleeps'}.` });
      window.setTimeout(() => setNudge((v) => (v?.n === n ? null : v)), 1800);
      return;
    }
    opener.current = from ?? null;
    setPunch(false);
    setShown(day);
    setBurst({ day, n: ++burstN.current });
    play('sparkle', 1046);
    award('advent');
    // With the bell on, the day's voice reads its surprise straight away (a tap started it).
    const d = DOORS.find((x) => x.day === day);
    if (d && soundOn()) void speak(`advent-door-${day}`, [{ who: roleOf(d.who), text: d.text }]);
    if (!opened.includes(day)) {
      const next = [...opened, day];
      setOpened(next);
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked: the door still opens */ }
    }
  };

  const close = () => {
    const day = shown;
    setShown(null);
    const back = opener.current;
    opener.current = null;
    // Back to what opened it; the "Open today's door" button is gone by now, so then to that day's bauble.
    const target = back && document.contains(back) ? back : day ? list.current?.querySelectorAll<HTMLButtonElement>('button.adv-bauble')[day - 1] : null;
    target?.focus({ preventScroll: false });
  };

  /** Arrow keys walk the baubles in order (Tab works as well). */
  const onListKey = (e: React.KeyboardEvent<HTMLOListElement>) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
    const btns = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button.adv-bauble') ?? []);
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : Math.min(btns.length - 1, Math.max(0, i + keys[e.key]));
    btns[j]?.focus();
  };

  const todayDoor = Math.min(today, 24);
  const fresh = today <= 24 && !opened.includes(today);
  const role = door ? roleOf(door.who) : 'santa';

  return (
    <section id="advent" aria-labelledby="advent-title" className={`adv-place relative scroll-mt-20 ${reducedMotion ? 'adv-still' : ''}`}>
      <div className="adv-layout">
        <div className="adv-side">
          <div>
            <p className="adv-kicker">The North Pole calendar</p>
            <h2 id="advent-title" className="font-display text-[1.75rem] font-bold leading-tight text-white sm:text-4xl">
              {today <= 24 ? (fresh ? `Door ${today} is ready${name ? `, ${name}` : ''}!` : `Come back tomorrow for door ${Math.min(today + 1, 24)}`) : 'Every door is open. Merry Christmas!'}
            </h2>
          </div>

          {/* What the baubles mean, in pictures and one word each. */}
          <ul className="adv-legend" aria-label="What the baubles mean">
            <li><span className="adv-mini is-today" aria-hidden="true"><img src={bauble(todayDoor, 240)} alt="" width={95} height={120} /></span>Today</li>
            <li><span className="adv-mini is-open" aria-hidden="true"><img src={bauble(todayDoor + 1, 240)} alt="" width={95} height={120} /></span>Opened</li>
            <li><span className="adv-mini is-asleep" aria-hidden="true"><img src={bauble(todayDoor + 2, 240)} alt="" width={95} height={120} /><i>z</i></span>Sleeping</li>
          </ul>

          {today <= 24 && fresh && (
            <button type="button" onClick={(e) => open(today, e.currentTarget)} className="adv-open-btn">
              <img src={asset('/img/v7/enamel-star.webp')} alt="" width={40} height={40} />
              <span>Open today&apos;s door</span>
            </button>
          )}

          {!door && today <= 24 && (
            <div className="adv-invite" aria-hidden="true">
              <span className={`adv-invite-bauble ${fresh ? 'is-today' : 'is-asleep'}`}>
                <img src={bauble(fresh ? today : Math.min(today + 1, 24), 520)} alt="" width={410} height={520} />
                <b>{fresh ? today : Math.min(today + 1, 24)}</b>
                {!fresh && <span className="adv-z"><i>z</i><i>z</i></span>}
              </span>
              <div>
                <p>{fresh ? 'Touch the glowing bauble on the tree.' : today < 24 ? `Bauble ${today + 1} is asleep until tomorrow.` : 'Every bauble is open. Sleep tight!'}</p>
                <p>{fresh ? 'It turns, it shines, and a surprise comes out.' : 'Open earlier baubles again any time.'}</p>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            {door && (
              <motion.div
                key={door.day}
                ref={card}
                data-day={door.day}
                tabIndex={-1}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={reducedMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 170, damping: 19 }}
                className="adv-card"
                aria-live="polite"
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }}
              >
                {/* The bauble turns, light spills out of it and the surprise rises from the glass. */}
                <div className="adv-stage" aria-hidden="true" data-toast-avoid>
                  <span className="adv-rays" />
                  <span className="adv-stage-bauble">
                    <img src={bauble(door.day, 520)} alt="" width={410} height={520} />
                    <i />
                    <b>{door.day}</b>
                  </span>
                  <img className="adv-pop" src={asset(`/img/${door.img}.webp`)} alt="" width={200} height={200} />
                  {!reducedMotion && Array.from({ length: 8 }, (_, i) => <span key={i} className="adv-spark" style={{ ['--a' as string]: `${i * 45 + 20}deg` }} />)}
                </div>
                <div className="adv-words">
                  <p className="adv-card-kicker">Door {door.day} · {KIND[door.kind]} from {door.who}</p>
                  <p className="mt-2 font-hand text-2xl leading-snug sm:text-[28px]">{door.text}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <ReadAloud id={`advent-door-${door.day}`} lines={[{ who: role, text: door.text }, ...(door.answer && punch ? [{ who: role, text: door.answer }] : [])]} className="min-h-[48px] bg-[#3a1d0b]/10 text-[#3a1d0b] hover:bg-[#3a1d0b]/15" />
                    {door.answer && !punch && (
                      <button type="button" onClick={() => { setPunch(true); play('chime', 1318); }} className="adv-tell press">
                        Tell me!
                      </button>
                    )}
                  </div>
                  {door.answer && punch && (
                    <motion.p initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-3 font-display text-2xl font-bold text-[#1f6b3a]">
                      {door.answer}
                    </motion.p>
                  )}
                </div>
                <button type="button" onClick={close} className="adv-close" aria-label="Close the door">
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="adv-tree">
          <TreeArt />
          <img className="adv-star" src={asset('/img/v7/enamel-star.webp')} alt="" width={120} height={120} aria-hidden="true" />
          <ol ref={list} className="adv-baubles" aria-label="Advent doors, December 1 to 24" onKeyDown={onListKey}>
            {SPOTS.map(({ day, x, y }) => {
              const d = DOORS[day - 1];
              const isOpen = opened.includes(day);
              const isToday = day === todayDoor && today <= 24;
              const locked = day > today;
              const state = locked ? 'is-asleep' : isOpen ? 'is-open' : isToday ? 'is-today' : 'is-ready';
              return (
                <li key={day} className="adv-spot" style={{ left: `${x}cqw`, top: `${y}cqw` }}>
                  <button
                    type="button"
                    onClick={(e) => open(d.day, e.currentTarget)}
                    aria-label={locked ? `Door ${day}, opens on December ${day}` : `Door ${day}${isOpen ? ', opened' : ''}`}
                    className={`adv-bauble ${state} ${isToday ? 'is-today-day' : ''} ${shown === day ? 'is-shown' : ''}`}
                  >
                    {isToday && !isOpen && <span className="adv-halo" aria-hidden="true" />}
                    <span key={burst?.day === day ? burst.n : 0} className={`adv-glass ${burst?.day === day ? 'adv-turn' : ''}`} aria-hidden="true">
                      <img src={bauble(day, 240)} alt="" width={190} height={240} />
                      {isOpen && <span className="adv-inner-light" />}
                      <b>{day}</b>
                      {isOpen && <svg className="adv-tick" viewBox="0 0 24 24"><path d="M12 2.5l2.6 5.8 6.3.6-4.8 4.2 1.4 6.2L12 16.1l-5.5 3.2 1.4-6.2L3.1 8.9l6.3-.6z" /></svg>}
                    </span>
                    {burst?.day === day && <span key={`b${burst.n}`} className="adv-burst" aria-hidden="true" />}
                    {locked && <span className="adv-z" aria-hidden="true"><i>z</i><i>z</i></span>}
                  </button>
                  <span className={`adv-nudge-at ${x < 30 ? 'to-right' : x > 70 ? 'to-left' : ''}`}>
                    <AnimatePresence>
                      {nudge?.day === day && (
                        <motion.span
                          role="status"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="adv-nudge"
                        >
                          {nudge.text}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** The village tree: three snowy tiers, a trunk in the snow and strings of fairy lights. */
function TreeArt() {
  // A scalloped lower edge from (cx - hw, y) to (cx + hw, y): branches, not a ruler line.
  const tier = (top: number, y: number, hw: number, n: number) => {
    let d = `M50 ${top} C ${50 - hw * 0.25} ${top + (y - top) * 0.35}, ${50 - hw * 0.7} ${y - (y - top) * 0.25}, ${50 - hw} ${y}`;
    const w = (2 * hw) / n;
    for (let i = 0; i < n; i++) {
      const x0 = 50 - hw + i * w;
      d += ` Q ${x0 + w / 2} ${y + 4.2} ${x0 + w} ${y}`;
    }
    d += ` C ${50 + hw * 0.7} ${y - (y - top) * 0.25}, ${50 + hw * 0.25} ${top + (y - top) * 0.35}, 50 ${top} Z`;
    return d;
  };
  const snow = (y: number, hw: number, n: number) => {
    let d = `M${50 - hw} ${y}`;
    const w = (2 * hw) / n;
    for (let i = 0; i < n; i++) {
      const x0 = 50 - hw + i * w;
      d += ` Q ${x0 + w / 2} ${y + 4.2} ${x0 + w} ${y}`;
    }
    return d;
  };
  const tiers = [
    { top: 62, y: 122, hw: 50, n: 9 },
    { top: 34, y: 92, hw: 43, n: 8 },
    { top: 8, y: 58, hw: 31, n: 6 },
  ];
  return (
    <svg className="adv-tree-art" viewBox="0 0 100 138" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="adv-needles" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e6a43" />
          <stop offset="0.55" stopColor="#10402a" />
          <stop offset="1" stopColor="#082316" />
        </linearGradient>
        <radialGradient id="adv-sheen" cx="0.38" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#5fbf7f" stopOpacity="0.45" />
          <stop offset="0.6" stopColor="#2e8a57" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="adv-warm" cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#ff9f43" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ff9f43" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="adv-bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a1f0e" />
          <stop offset="0.5" stopColor="#6b3f1e" />
          <stop offset="1" stopColor="#2a1408" />
        </linearGradient>
        <radialGradient id="adv-ground" cx="0.5" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#f4f8ff" />
          <stop offset="1" stopColor="#9fb4d6" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="70" rx="58" ry="66" fill="url(#adv-warm)" />
      <ellipse cx="50" cy="133" rx="46" ry="5.5" fill="url(#adv-ground)" opacity="0.92" />
      <rect x="44" y="116" width="12" height="18" rx="1.5" fill="url(#adv-bark)" />
      {tiers.map((t) => (
        <g key={t.top}>
          <path d={tier(t.top, t.y, t.hw, t.n)} fill="url(#adv-needles)" />
          <path d={tier(t.top, t.y, t.hw, t.n)} fill="url(#adv-sheen)" />
          <path d={snow(t.y, t.hw, t.n)} fill="none" stroke="#eef5ff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      ))}
      <g className="adv-lights">
        {LIGHTS.map((l, i) => (
          <circle key={i} cx={l.x} cy={l.y} r="0.95" fill={l.c} style={{ animationDelay: `${l.d}s` }} />
        ))}
      </g>
    </svg>
  );
}
