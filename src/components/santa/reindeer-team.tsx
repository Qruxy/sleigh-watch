'use client';

/**
 * The reindeer stable, inside: nine stalls under the lanterns, a reindeer
 * peeking over each door. Tap one to meet them (they say hello in their own
 * recorded voice when the bell is on, or with the Hear button any time), then
 * feed them: drag a snack from the trough onto a reindeer, or tap it. The
 * right snack gets a munch, a glowing nose, a happy hop and hearts right where
 * it happened, and the snack stays on their stall door; a wrong one gets a
 * polite sniff and a head shake. Who has been fed is kept on this device
 * (sleighwatch-fed-v1); feeding all nine earns the Stable Helper postmark.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REINDEER, type Reindeer } from '@/lib/santa/reindeer';
import { reindeerFor, type ReindeerName, type SantaState } from '@/lib/santa/route';
import { award } from '@/lib/postmarks';
import { play, soundOn } from '@/lib/sound';
import { canSpeak, onSpeech, speak, speakingId, stopSpeaking } from '@/lib/voice';
import './reindeer-team.css';

/** Stall centres in the stable painting, as % of its width (the doors' openings). */
const STALLS = [7.4, 18.1, 28.8, 39.4, 50, 60.7, 71.5, 82, 92.6];
/** A stall's opening in the painting (% of its width and height). */
const STALL = { w: 9.8, top: 27, h: 35.6 };
/** The reindeer picture over the door: 6% wider than the opening each side, sunk 34% of the opening below its bottom. */
const PEEK = { w: STALL.w * 1.12, bottom: STALL.top + STALL.h * 1.34 };
const PANO = 1942 / 809;
/** Its top edge, as % of the painting's height (the picture is square). */
const PEEK_TOP = PEEK.bottom - PEEK.w * PANO;

/** The room header's height (its --room-top on the place panel; 72px until it is set). */
function roomTop(el: HTMLElement): number {
  const panel = el.closest<HTMLElement>('[data-place-panel]');
  const v = panel ? parseFloat(getComputedStyle(panel).getPropertyValue('--room-top')) : NaN;
  return Number.isFinite(v) ? v : 72;
}

/** Each reindeer's favourite, in tray form (pictures: /img/snack-<reindeer>.webp). */
const SNACKS: Record<ReindeerName, { label: string }> = {
  Rudolph: { label: 'carrot coins' },
  Dasher: { label: 'apple slices' },
  Dancer: { label: 'cinnamon oats' },
  Prancer: { label: 'frozen blueberries' },
  Vixen: { label: 'a pear half' },
  Comet: { label: 'snow with a mint leaf' },
  Cupid: { label: 'celery sticks' },
  Donner: { label: 'a sweet potato' },
  Blitzen: { label: 'sugar snap peas' },
};
const snackImg = (n: ReindeerName) => asset(`/img/snack-${n.toLowerCase()}.webp`);
const deerImg = (n: ReindeerName) => asset(`/img/reindeer-${n.toLowerCase()}.webp`);

const FED_KEY = 'sleighwatch-fed-v1';

/** Three snacks for the tray: the favourite and two others, in a fixed mixed order. */
function trayFor(i: number): ReindeerName[] {
  const names = REINDEER.map((r) => r.name);
  const picks = [names[i], names[(i + 3) % 9], names[(i + 5) % 9]];
  const order = [[1, 0, 2], [2, 1, 0], [0, 2, 1]][i % 3];
  return order.map((k) => picks[k]);
}

interface Reaction { who: ReindeerName; snack: ReindeerName; yum: boolean; n: number }
interface Drag { snack: ReindeerName; x: number; y: number; over: ReindeerName | null }

/** Is this reindeer's hello being spoken right now? */
function useTalking(id: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => onSpeech((s) => setOn(s.id === id)), [id]);
  return on;
}

export function ReindeerTeam({ state, reducedMotion }: { state: SantaState; reducedMotion: boolean }) {
  const [open, setOpen] = useState<ReindeerName>('Rudolph');
  const [fed, setFed] = useState<string[]>([]);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [party, setParty] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [voice, setVoice] = useState(false);
  const onDuty = state.phase === 'flying' && state.lastIndex >= 0 ? reindeerFor(state.lastIndex) : null;
  const idx = Math.max(0, REINDEER.findIndex((r) => r.name === open));
  const sel = REINDEER[idx];
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // Phones: the painting is wider than the screen. Size it so the right edge of the view falls in the
  // gap between two stalls (never through a name tag like 'Vi…'); at least the 720 px it always had.
  const [panoW, setPanoW] = useState<number | null>(null);
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    const fit = () => {
      const w = s.clientWidth;
      if (w <= 0) return;
      if (w >= 720) { setPanoW(null); return; }
      let best: number | null = null;
      for (let i = STALLS.length - 2; i >= 0; i--) {
        const gap = (STALLS[i] + STALLS[i + 1]) / 200;
        const p = w / gap;
        if (p >= 720) { best = Math.round(p); break; }
      }
      setPanoW(best);
    };
    fit();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    ro?.observe(s);
    return () => ro?.disconnect();
  }, []);
  const press = useRef<{ id: number; snack: ReindeerName; x: number; y: number; moved: boolean } | null>(null);
  /** A drag ends with a click on the snack (mouse) or none at all (touch): ignore a click this soon after one. */
  const dragEnded = useRef(0);
  const tray = useMemo(() => trayFor(idx), [idx]);
  const isFed = fed.includes(sel.name);
  const talkId = `stable-${sel.name}`;
  const talking = useTalking(talkId);

  useEffect(() => {
    setVoice(canSpeak());
    try {
      const v = JSON.parse(localStorage.getItem(FED_KEY) ?? '[]') as unknown;
      if (Array.isArray(v)) setFed(v.filter((x): x is string => typeof x === 'string'));
    } catch { /* unreadable storage: nobody fed yet */ }
  }, []);
  /** The hello that waits 350 ms after a stall tap: cleared by another tap, leaving the place, or unmount. */
  const helloTimer = useRef(0);
  // Leaving stops only a hello this stable started.
  useEffect(() => () => {
    window.clearTimeout(helloTimer.current);
    if (speakingId()?.startsWith('stable-')) stopSpeaking();
  }, []);
  // Places stay mounted while hidden: closing this one (Home, Back, Escape) cancels a hello still waiting.
  useEffect(() => {
    const panel = root.current?.closest<HTMLElement>('[data-place-panel]');
    if (!panel) return;
    const mo = new MutationObserver(() => {
      if (panel.getAttribute('aria-hidden') === 'true') window.clearTimeout(helloTimer.current);
    });
    mo.observe(panel, { attributes: true, attributeFilter: ['aria-hidden'] });
    return () => mo.disconnect();
  }, []);
  /** A correct feed replaces the snack tray (and a drag re-keys the card): the keyboard goes on to 'Meet … next'.
   *  A refused snack's button is re-keyed for its shake: the keyboard stays on that snack. */
  const nextBtn = useRef<HTMLButtonElement>(null);
  const refocus = useRef<ReindeerName | 'next' | null>(null);

  /** Slide the stable sideways (phones) so this reindeer's stall is in the middle. */
  const centreStall = useCallback((n: ReindeerName) => {
    const s = scroller.current;
    const pano = s?.firstElementChild as HTMLElement | null;
    if (!s || !pano || pano.offsetWidth <= s.clientWidth + 4) return;
    const i = REINDEER.findIndex((r) => r.name === n);
    const x = (STALLS[i] / 100) * pano.offsetWidth - s.clientWidth / 2;
    s.scrollTo({ left: Math.max(0, x), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  const hello = (r: Reindeer) => { void speak(`stable-${r.name}`, [{ who: 'reindeer', text: r.hello }]); };

  /** Meet a reindeer. `from` says where: a stall tap says hello aloud (bell on); the Next button brings the card into view on a phone. */
  const choose = (n: ReindeerName, from: 'stall' | 'next') => {
    setOpen(n);
    setReaction(null);
    const r = REINDEER.find((d) => d.name === n) ?? REINDEER[0];
    if (speakingId()?.startsWith('stable-')) stopSpeaking();
    window.clearTimeout(helloTimer.current);
    play('chime', 660 + REINDEER.indexOf(r) * 55);
    // Sounds and voices only once the bell is on; the Hear button is the way to ask on purpose.
    if (from === 'stall' && soundOn()) helloTimer.current = window.setTimeout(() => hello(r), 350);
    if (from === 'next') centreStall(n);
    // On a phone the card sits under the stable: bring its top (the reindeer and the snacks) into view.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => card.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' }), 60);
    } else {
      // Wide screens: bring the whole card (and its snack tray) into view, but never scroll the title row
      // ('Meet the team', the fed counter) under the room header (it stays at least --room-top + 12 px down).
      window.setTimeout(() => showCardBelowStable(), 60);
    }
  };

  /** Scroll the place panel just enough to show the card, keeping the stable's title row clear of the header. */
  const showCardBelowStable = () => {
    const c = card.current; const pic = scroller.current;
    if (!c || !pic) return;
    const panel = c.closest<HTMLElement>('[data-place-panel]');
    if (!panel) return;
    const clear = roomTop(c) + 12;
    const pr = panel.getBoundingClientRect();
    const cardBottom = c.getBoundingClientRect().bottom - pr.top; // in the panel's visible area
    // The title row ('Meet the team', the fed counter) sits above the picture: it is the edge that must stay clear.
    const head = root.current?.querySelector<HTMLElement>('.stable2-intro') ?? pic;
    const picTop = head.getBoundingClientRect().top - pr.top;
    if (cardBottom + 16 <= panel.clientHeight && picTop >= clear) return;
    // How far down the card needs; how far down the picture allows.
    const need = cardBottom + 16 - panel.clientHeight;
    const allow = picTop - clear;
    const by = Math.min(need, allow);
    if (Math.abs(by) < 2) return;
    panel.scrollTo({ top: Math.max(0, panel.scrollTop + by), behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  /** Give `snack` to reindeer `who` (the chosen one for a tap; whoever it was dropped on for a drag). */
  const feed = (who: ReindeerName, snack: ReindeerName) => {
    const yum = snack === who;
    if (who !== open) { setOpen(who); }
    setReaction((r) => ({ who, snack, yum, n: (r?.n ?? 0) + 1 }));
    centreStall(who);
    // The focused snack button is about to be replaced (tray -> 'fed' panel, or re-keyed for the shake).
    const a = document.activeElement;
    refocus.current = a && a !== document.body && card.current?.contains(a) ? (yum ? 'next' : snack) : null;
    if (!yum) {
      play('nope');
      // The "No thanks!" bubble sits on the sign's top edge: on a phone keep that edge below the floating top buttons.
      const c = card.current;
      if (c && window.matchMedia('(max-width: 1023px)').matches && c.getBoundingClientRect().top < roomTop(c)) {
        c.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
      return;
    }
    play('munch');
    window.setTimeout(() => play('sparkle', 1046), 450);
    if (!fed.includes(who)) {
      const next = [...fed, who];
      setFed(next);
      try { localStorage.setItem(FED_KEY, JSON.stringify(next)); } catch { /* blocked storage: fed for this visit */ }
      if (REINDEER.every((r) => next.includes(r.name))) {
        window.setTimeout(() => { award('stable'); setParty((p) => p + 1); play('jingle'); }, 900);
      }
    }
  };

  useEffect(() => {
    const to = refocus.current;
    if (!to) return;
    refocus.current = null;
    const el = to === 'next' ? nextBtn.current : card.current?.querySelector<HTMLButtonElement>(`button[data-snack="${to}"]`);
    el?.focus({ preventScroll: true });
  }, [reaction]);

  /* ---------- dragging a snack (pointer: mouse, pen or finger) ---------- */
  const local = (cx: number, cy: number) => {
    const b = root.current?.getBoundingClientRect();
    return { x: cx - (b?.left ?? 0), y: cy - (b?.top ?? 0) };
  };
  const targetAt = (cx: number, cy: number): ReindeerName | null => {
    const el = document.elementFromPoint(cx, cy)?.closest<HTMLElement>('[data-feed]');
    const n = el?.dataset.feed;
    return n && REINDEER.some((r) => r.name === n) ? (n as ReindeerName) : null;
  };
  const onSnackDown = (e: React.PointerEvent<HTMLButtonElement>, snack: ReindeerName) => {
    if (e.button !== 0) return;
    press.current = { id: e.pointerId, snack, x: e.clientX, y: e.clientY, moved: false };
  };
  const onSnackMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
      p.moved = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* already released */ }
    }
    setDrag({ snack: p.snack, ...local(e.clientX, e.clientY), over: targetAt(e.clientX, e.clientY) });
  };
  const onSnackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.id !== e.pointerId || !p.moved) return;
    dragEnded.current = performance.now(); // the click that may follow a drag is not a tap
    const who = targetAt(e.clientX, e.clientY);
    setDrag(null);
    if (who) feed(who, p.snack);
  };
  const onSnackCancel = () => { press.current = null; setDrag(null); };
  const onSnackClick = (snack: ReindeerName) => {
    if (performance.now() - dragEnded.current < 500) return;
    feed(sel.name, snack);
  };

  const mine = reaction && reaction.who === sel.name ? reaction : null;
  const next = REINDEER[(idx + 1) % REINDEER.length];

  return (
    <section ref={root} id="team" aria-labelledby="team-title" className={`stable2 relative scroll-mt-40 ${drag ? 'stable2-dragging' : ''}`}>
      <div className="stable2-intro">
        <NextImage src={asset('/img/v7/enamel-deer.webp')} alt="" width={183} height={200} className="stable2-intro-icon" />
        <h3 id="team-title" className="min-w-0 flex-1 font-display text-2xl font-bold leading-tight text-white sm:text-3xl">Meet the team</h3>
        <p className="stable2-plaque">
          <span aria-hidden="true" className="stable2-pips">
            {REINDEER.map((r) => <span key={r.name} className={fed.includes(r.name) ? 'on' : ''}>♥</span>)}
          </span>
          <span>{fed.length} of 9 fed</span>
        </p>
        <p className="stable2-how">Tap a reindeer to say hello. Drag a snack to them, or tap it, to feed them.</p>
      </div>

      {/* Above the stalls (not under them), so it is never left under the floating top buttons when a reindeer's sign scrolls up. */}
      <p className="stable2-swipe sm:hidden" aria-hidden="true">Swipe the stable to see everyone →</p>
      {/* The stable itself: a painted row of stalls, wider than a phone, so it scrolls sideways. */}
      <div ref={scroller} className="stable2-scroll" tabIndex={-1}>
        <div className="stable2-pano" style={panoW ? { minWidth: panoW } : undefined}>
          <NextImage src={asset('/img/stable-panorama.webp')} alt="" fill sizes="(max-width: 760px) 720px, 1240px" className="object-cover" priority={false} />
          <span aria-hidden="true" className={`stable2-lamp left ${reducedMotion ? '' : 'flicker'}`} />
          <span aria-hidden="true" className={`stable2-lamp right ${reducedMotion ? '' : 'flicker'}`} />
          <ul className="absolute inset-0" role="list">
            {REINDEER.map((r, i) => {
              const active = r.name === open;
              const x = STALLS[i];
              const isFedHere = fed.includes(r.name);
              const here = reaction && reaction.who === r.name ? reaction : null;
              const over = drag?.over === r.name;
              return (
                <li key={r.name}>
                  <button
                    type="button"
                    data-feed={r.name}
                    onClick={() => choose(r.name, 'stall')}
                    aria-pressed={active}
                    aria-label={`${r.name}${isFedHere ? ', fed' : ''}`}
                    className={`stable2-stall ${active ? 'on' : ''} ${over ? 'over' : ''}`}
                    style={{ left: `${x - STALL.w / 2}%`, width: `${STALL.w}%`, top: `${STALL.top}%`, height: `${STALL.h}%` }}
                  >
                    <motion.span
                      key={active ? `${r.name}-on-${here?.n ?? 0}` : r.name}
                      className="absolute inset-x-[-6%] bottom-[-34%] block"
                      initial={active || here ? undefined : false}
                      animate={reducedMotion ? { y: '0%', x: '0%' }
                        : here ? (here.yum ? { y: ['0%', '-16%', '0%', '-8%', '0%'], rotate: [0, -3, 3, 0] } : { x: ['0%', '-5%', '5%', '-3%', '3%', '0%'] })
                        : active ? { y: ['0%', '-12%', '0%', '-4%', '0%'] } : { y: '0%' }}
                      transition={{ duration: here ? 0.75 : 0.6, ease: 'easeOut' }}
                    >
                      <NextImage src={deerImg(r.name)} alt="" width={200} height={200} className={`h-auto w-full object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] transition-[filter] duration-300 ${active || over ? '' : 'brightness-[0.85] saturate-[0.85]'}`} />
                      <Nose r={r} lit={(here?.yum ?? false) || (r.name === 'Rudolph' && active)} pulse={!!here?.yum && !reducedMotion} k={here?.n ?? 0} />
                    </motion.span>
                  </button>
                  {/* What happened, drawn over the stall (not clipped by its door). */}
                  <span aria-hidden="true" className="stable2-fx" style={{ left: `${x - PEEK.w / 2}%`, width: `${PEEK.w}%`, top: `${PEEK_TOP}%` }}>
                    <Effects r={r} reaction={here} reducedMotion={reducedMotion} small />
                    {party > 0 && !reducedMotion && <Sparkles key={`p${party}`} delay={i * 0.08} />}
                  </span>
                  {isFedHere && (
                    <motion.span
                      aria-hidden="true"
                      className="stable2-ledge"
                      style={{ left: `${x - 1.9}%`, top: '82.5%' }}
                      initial={reducedMotion || here === null ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.9, type: 'spring', stiffness: 260, damping: 14 }}
                    >
                      <NextImage src={snackImg(r.name)} alt="" width={64} height={64} className="h-full w-full object-contain" />
                    </motion.span>
                  )}
                  <span
                    aria-hidden="true"
                    className={`nameplate pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-0.5 font-display text-sm font-bold ${active ? 'ring-2 ring-amber-200' : ''}`}
                    style={{ left: `${x}%`, top: '73%' }}
                  >
                    {r.name}{isFedHere && <span className="ml-1 text-[#b3122b]">♥</span>}
                  </span>
                  {onDuty === r.name && (
                    <span aria-hidden="true" className="absolute -translate-x-1/2 rounded-full bg-[#D7263D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white" style={{ left: `${x}%`, top: '24%' }}>On radio</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <motion.div
        ref={card}
        key={sel.name}
        initial={reducedMotion ? false : { opacity: 0, rotate: -1.2, y: 10 }}
        animate={{ opacity: 1, rotate: 0, y: 0 }}
        transition={{ type: 'spring', stiffness: 170, damping: 16 }}
        className="stable2-card"
      >
        <span aria-hidden="true" className="stable2-nail left" />
        <span aria-hidden="true" className="stable2-nail right" />
        <div className="stable2-head flex items-center gap-4">
          <div data-feed={sel.name} className={`stable2-portrait ${drag?.over === sel.name ? 'over' : ''}`}>
            <motion.div
              key={mine ? `r${mine.n}` : 'still'}
              animate={mine && !reducedMotion ? (mine.yum ? { y: [0, -18, 0, -8, 0], rotate: [0, -4, 3, 0] } : { x: [0, -8, 8, -5, 5, 0], rotate: [0, -3, 3, 0] }) : {}}
              transition={{ duration: 0.75 }}
              className="relative"
            >
              <NextImage src={deerImg(sel.name)} alt={`${sel.name} the reindeer`} width={220} height={220} className="h-full w-full object-contain" />
              <Nose r={sel} lit={(mine?.yum ?? false) || sel.name === 'Rudolph'} pulse={!!mine?.yum && !reducedMotion} k={mine?.n ?? 0} />
            </motion.div>
            <Effects r={sel} reaction={mine} reducedMotion={reducedMotion} />
            {drag && <span aria-hidden="true" className="stable2-drop-hint">Drop here</span>}
          </div>
          <div className="min-w-0">
            <h4 className="font-display text-3xl font-bold leading-tight">{sel.name}</h4>
            <p className="font-semibold text-[#b3122b]">{sel.job}</p>
          </div>
        </div>
        {isFed ? (
          <div className="stable2-fed">
            <span className="stable2-bowl">
              <NextImage src={snackImg(sel.name)} alt="" width={96} height={96} className="h-full w-full object-contain" />
              <span aria-hidden="true" className="stable2-crumbs" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1f6b3a]">Favourite snack&nbsp;·&nbsp;fed&nbsp;<span aria-hidden="true">♥</span></p>
              <p className="mt-0.5 font-display text-lg font-bold">{sel.treat}</p>
              <p className="mt-0.5 text-sm text-[#5b3a1c]">{sel.treatTip}</p>
            </div>
          </div>
        ) : (
          <div className="stable2-trough">
            <p className="stable2-trough-title"><span className="font-display text-lg font-bold">Snack time!</span> Which one does {sel.name} love most?</p>
            <ul className="grid grid-cols-3 gap-2 sm:gap-3" role="list">
              {tray.map((s) => {
                const refused = mine && !mine.yum && mine.snack === s;
                const lifted = drag?.snack === s;
                return (
                  <li key={s}>
                    <motion.div
                      key={refused ? `no${mine?.n}` : 'ok'}
                      animate={refused && !reducedMotion ? { rotate: [0, -8, 8, -5, 0] } : {}}
                      transition={{ duration: 0.5 }}
                    >
                      <button
                        type="button"
                        data-snack={s}
                        onClick={() => onSnackClick(s)}
                        onPointerDown={(e) => onSnackDown(e, s)}
                        onPointerMove={onSnackMove}
                        onPointerUp={onSnackUp}
                        onPointerCancel={onSnackCancel}
                        onLostPointerCapture={() => { if (press.current?.moved) onSnackCancel(); }}
                        onDragStart={(e) => e.preventDefault()}
                        className={`stable2-snack press ${lifted ? 'lifted' : ''} ${refused ? 'refused' : ''}`}
                      >
                        <NextImage src={snackImg(s)} alt="" width={96} height={96} draggable={false} className="stable2-snack-img" />
                        <span className="text-[13px] font-bold leading-tight text-[#4a2a12]">{SNACKS[s].label}</span>
                      </button>
                    </motion.div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <p aria-live="polite" className="stable2-msg min-h-[1.5em] font-hand text-xl leading-snug text-[#8b1426]">
          {mine ? (mine.yum
            ? `Crunch, crunch! ${sel.name} loves ${SNACKS[sel.name].label}!${fed.length === 9 ? ' Every reindeer is fed. Thank you, stable helper!' : ''}`
            : `${sel.name} sniffs the ${SNACKS[mine.snack].label}… and looks hopeful for something else.`) : ''}
        </p>
        <div className="stable2-bubble">
          <p className="font-hand text-[21px] leading-snug">“{sel.hello}”</p>
          {voice && (
            <button
              type="button"
              onClick={() => (talking ? stopSpeaking() : hello(sel))}
              aria-pressed={talking}
              className="stable2-hear press"
            >
              <span aria-hidden="true" className={`stable2-hear-face ${talking && !reducedMotion ? 'talk' : ''}`}>
                <NextImage src={deerImg(sel.name)} alt="" width={64} height={64} className="h-full w-full object-contain" />
              </span>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 10v4h4l5 4V6L8 10H4z" fill="currentColor" stroke="none" />
                {talking ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
              </svg>
              {talking ? 'Stop' : `Hear ${sel.name}`}
            </button>
          )}
        </div>
        <p className="stable2-quirk text-[17px] leading-snug text-[#4a2a12]">{sel.quirk}</p>
        <button ref={nextBtn} type="button" onClick={() => choose(next.name, 'next')} className="stable2-next press">
          <NextImage src={deerImg(next.name)} alt="" width={48} height={48} className="h-10 w-10 object-contain" />
          Meet {next.name} next →
        </button>
      </motion.div>

      {/* The snack in the child's fingers while dragging. */}
      {drag && (
        <span aria-hidden="true" className={`stable2-ghost ${drag.over ? 'over' : ''}`} style={{ left: drag.x, top: drag.y }}>
          <NextImage src={snackImg(drag.snack)} alt="" width={96} height={96} className="h-full w-full object-contain" />
        </span>
      )}
    </section>
  );
}

/** A soft glow on the nose: Rudolph's is red (and always a little lit when he is chosen); the others go gold when they munch. */
function Nose({ r, lit, pulse, k }: { r: Reindeer; lit: boolean; pulse: boolean; k: number }) {
  const red = r.name === 'Rudolph';
  return (
    <motion.span
      key={`n${k}`}
      aria-hidden="true"
      className={`stable2-nose ${red ? 'red' : 'gold'}`}
      style={{ left: `${r.nose[0]}%`, top: `${r.nose[1]}%` }}
      initial={{ opacity: 0, scale: 1 }}
      animate={pulse ? { opacity: [0, 1, 0.6, 1, red ? 0.7 : 0], scale: [0.6, 1.4, 1, 1.3, 1] } : { opacity: lit ? 0.7 : 0, scale: 1 }}
      transition={{ duration: pulse ? 1.8 : 0.4 }}
    />
  );
}

/** What a feed looks like where it happened: the snack munched away at the mouth and hearts rising (yum), or a sniff and a "no thanks" (not that one). */
function Effects({ r, reaction, reducedMotion, small = false }: { r: Reindeer; reaction: Reaction | null; reducedMotion: boolean; small?: boolean }) {
  const [nx, ny] = r.nose;
  return (
    <AnimatePresence>
      {reaction && (reaction.yum ? (
        <span key={`y${reaction.n}`} className="contents">
          {/* The snack, bitten away in three crunches. */}
          <motion.span
            className={`stable2-bite ${small ? 'small' : ''}`}
            style={{ left: `${nx - 6}%`, top: `${ny + 8}%` }}
            initial={{ opacity: 1, scale: 1 }}
            animate={reducedMotion ? { opacity: [1, 1, 0] } : { scale: [1, 1, 0.72, 0.72, 0.42, 0.42, 0], opacity: [1, 1, 1, 1, 1, 1, 0] }}
            transition={{ duration: reducedMotion ? 1.2 : 0.9, times: reducedMotion ? [0, 0.7, 1] : [0, 0.15, 0.25, 0.45, 0.55, 0.8, 1] }}
          >
            <img src={snackImg(reaction.snack)} alt="" />
          </motion.span>
          {(reducedMotion ? [0] : [0, 1, 2, 3, 4]).map((k) => (
            <motion.span
              key={k}
              className={`stable2-heart ${k % 2 ? 'gold' : ''} ${small ? 'small' : ''}`}
              style={{ left: `${nx - 16 + k * 6}%`, top: `${ny - 12}%` }}
              initial={{ opacity: 0, y: 0, scale: 0.5 }}
              animate={reducedMotion ? { opacity: [0, 1, 1, 0], scale: 1 } : { opacity: [0, 1, 1, 0], y: [0, -40 - k * 12, -80 - k * 16], x: [(k - 2) * 6, (k - 2) * 14], scale: [0.5, 1.15, 0.9] }}
              transition={{ duration: reducedMotion ? 1.8 : 1.5, delay: 0.35 + k * 0.12 }}
            >
              {k % 2 ? '✦' : '♥'}
            </motion.span>
          ))}
        </span>
      ) : (
        <motion.span
          key={`n${reaction.n}`}
          className={`stable2-nope ${small ? 'small' : 'beside'}`}
          // Over a stall: centred above the reindeer. On the sign: beside the portrait, clear of its ring and the name.
          style={small ? { left: '50%', top: '14%' } : undefined}
          initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.6, y: reducedMotion ? 0 : 8 }}
          animate={{ opacity: [0, 1, 1, 0], scale: 1, y: 0 }}
          transition={{ duration: 2.2, times: [0, 0.1, 0.8, 1] }}
        >
          <img src={snackImg(reaction.snack)} alt="" />
          <span>No thanks!</span>
        </motion.span>
      ))}
    </AnimatePresence>
  );
}

/** All nine fed: a burst of stars over every stall. */
function Sparkles({ delay }: { delay: number }) {
  return (
    <span className="contents">
      {[0, 1, 2, 3].map((k) => (
        <motion.span
          key={k}
          className="stable2-heart gold small"
          style={{ left: `${20 + k * 18}%`, top: '30%' }}
          initial={{ opacity: 0, y: 0, scale: 0.4 }}
          animate={{ opacity: [0, 1, 0], y: -50 - k * 8, scale: 1.2 }}
          transition={{ duration: 1.6, delay: delay + k * 0.1 }}
        >
          ✦
        </motion.span>
      ))}
    </span>
  );
}
