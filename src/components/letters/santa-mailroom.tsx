'use client';

/**
 * Write to Santa, at Santa's own writing desk in the Post Office. Three scenes:
 *   write   - the child's letter on holly paper (name, kind deed, up to 3 wishes, a note).
 *             Picture stickers fly onto the wish lines for children who cannot write yet;
 *             a tap on the red wax seal seals it and sends it.
 *   sending - Pip the snow owl takes the envelope off the desk and flies it across the
 *             northern lights to the North Pole, the elves sort it, Santa reads it, and
 *             Pip flies his reply back (about 10 s, skippable)
 *   reply   - Santa's answer appears line by line on his own paper, with a reindeer P.S.,
 *             and Pip perched beside it.
 * The letter (and an unfinished draft) stay in this browser only; the reply is composed on the device.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReadAloud, useSpeakingLine } from '@/components/read-aloud';
import { letterScript, replyScript } from '@/lib/letters/voice-script';
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { asset } from '@/lib/asset';
import { composeReply, type Letter, type Reply } from '@/lib/letters/compose';
import { distanceKm, POLE } from '@/lib/santa/route';
import { fmtInt } from '@/components/santa/format';
import { play } from '@/lib/sound';
import { drawReply } from './reply-image';
import { award } from '@/lib/postmarks';
import { useReducedMotionLive } from '@/lib/reduced-motion';
import { STICKERS, StickerArt, stickerFor } from './wish-stickers';
import './mailroom.css';

const KEY = 'sleighwatch-letter-v1';
/** A letter not sent yet: kept while the child is away (another place, another day). Never leaves the device. */
const DRAFT = 'sleighwatch-letter-draft-v1';
type Scene = 'write' | 'sending' | 'reply';

interface Props {
  name: string;
  town: string;
  lat: number;
  lon: number;
  reducedMotion: boolean;
  onName: (name: string) => void;
}

const EMPTY: Letter = { name: '', town: '', deed: '', wishes: ['', '', ''], note: '' };

/** Sending beats in ms from the moment the envelope leaves the desk. */
const BEATS = { fold: 0, flight: 2000, sort: 5800, read: 7400, back: 9200, reply: 10600 };
/** Space kept free at the top of the place on phones and tablets (the floating controls live there). */
/** The room header's height until the place panel publishes it (--room-top). */
const SAFE_TOP = 72;
/** The seal thumps down before the letter goes. */
const SEAL_MS = 550;

const PIP_LINES = ['Hoo hoo! My wings are ready.', 'Tap a picture to wish for it!', 'Tap the red seal when you are done.', 'Santa loves every kind of spelling!'];

function shape(saved: Partial<Letter> | null): Letter | null {
  if (!saved || !Array.isArray(saved.wishes)) return null;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return { name: str(saved.name), town: str(saved.town), deed: str(saved.deed), note: str(saved.note), wishes: [...saved.wishes.map(str), '', '', ''].slice(0, 3) };
}

export function SantaMailroom({ name, town, lat, lon, reducedMotion: calmProp, onName }: Props) {
  // Calm follows a live change of the device's reduced-motion setting too (not only the value at load).
  const reducedMotion = useReducedMotionLive() || calmProp;
  const [scene, setScene] = useState<Scene>('write');
  const [letter, setLetter] = useState<Letter>(EMPTY);
  const [t, setT] = useState(0);
  const [error, setError] = useState('');
  const [sealing, setSealing] = useState(false);
  const [pipLine, setPipLine] = useState(-1);
  const [hop, setHop] = useState(0);
  const timers = useRef<number[]>([]);
  const top = useRef<HTMLElement>(null);
  // Saving waits until the stored letter has been read, so a blank first render never overwrites a draft.
  const [ready, setReady] = useState(false);

  // Load a letter already sent from this device (so the reply can be read again), or the unfinished draft.
  useEffect(() => {
    try {
      const sent = shape(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
      if (sent) {
        setLetter(sent);
        setScene('reply');
        setT(BEATS.reply + 60_000);
      } else {
        const draft = shape(JSON.parse(localStorage.getItem(DRAFT) ?? 'null'));
        // Anything typed before the page woke up (already read from the fields) is kept over the draft.
        if (draft) setLetter((l) => ({
          name: l.name || draft.name, town: l.town || draft.town, deed: l.deed || draft.deed, note: l.note || draft.note,
          wishes: draft.wishes.map((w, i) => l.wishes[i] || w),
        }));
      }
    } catch {
      // Unreadable storage: start with a blank letter.
    }
    setReady(true);
  }, []);

  // Keep the draft on this device while it is being written (leaving the Post Office, closing the tab).
  useEffect(() => {
    if (!ready || scene !== 'write') return;
    try { localStorage.setItem(DRAFT, JSON.stringify(letter)); } catch { /* storage blocked: the draft lasts this visit */ }
  }, [letter, scene, ready]);

  // Keep the name in step with the Sleigh Spotter card until the child edits it here.
  useEffect(() => {
    setLetter((l) => (l.name ? l : { ...l, name }));
  }, [name]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // The flight's sky is fetched while the letter is written, so the stage opens on it at once (no bare frame).
  useEffect(() => {
    if (scene !== 'write') return;
    const im = new Image();
    im.sizes = '(min-width: 1100px) 1100px, 100vw';
    im.srcset = `${asset('/img/v7/flight-sky-800.webp')} 800w, ${asset('/img/v7/flight-sky-1600.webp')} 1600w`;
    im.src = asset('/img/v7/flight-sky-1600.webp');
  }, [scene]);

  const reply: Reply | null = useMemo(
    () => (scene === 'write' ? null : composeReply({ ...letter, town: letter.town || town })),
    [scene, letter, town],
  );
  const km = Math.round(distanceKm({ lat, lon }, POLE));
  // Families in the US (and the UK) think in miles.
  const [miles, setMiles] = useState(false);
  useEffect(() => { setMiles(/-(US|GB|LR|MM)\b/i.test(navigator.language || '')); }, []);

  const go = (final: Letter) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(final));
      localStorage.removeItem(DRAFT);
    } catch {
      // Private mode: the reply still shows now, it just will not be there next visit.
    }
    window.dispatchEvent(new Event('sleighwatch-letter'));
    // The letter is sent now, so the postmark book counts it from now on (during the flight too).
    // Its floating badge is held back while the flight is on screen (data-toast-hold below): the album under
    // the flight shows the new stamp, and nothing lands on Pip as she takes the letter.
    award('letter');
    onName(final.name);
    setLetter(final);
    setSealing(false);
    setScene('sending');
    setT(0);
    play('whoosh');
    // Bring the flight into view inside the Post Office (scrolling only the place, never the page under it).
    // The room header (Home, bell, grown-up switch) is sticky at the top of the place: keep its height
    // (--room-top on the panel) plus a little air clear, so Pip's bubble is never under it.
    const room = top.current;
    const panel = room?.closest<HTMLElement>('[data-place-panel]');
    const rt = panel ? parseFloat(getComputedStyle(panel).getPropertyValue('--room-top')) : NaN;
    const clear = (Number.isFinite(rt) ? rt : SAFE_TOP) + 8;
    // One jump, not a slow scroll back up through the empty desk.
    if (room && panel) panel.scrollTo({ top: Math.max(0, panel.scrollTop + room.getBoundingClientRect().top - panel.getBoundingClientRect().top - clear), behavior: 'auto' });
    else room?.scrollIntoView({ behavior: 'auto', block: 'start' });
    const speed = reducedMotion ? 0.35 : 1;
    timers.current.forEach(clearTimeout);
    timers.current = Object.values(BEATS).map((ms) =>
      window.setTimeout(() => {
        setT(ms);
        if (ms === BEATS.reply) setScene('reply');
      }, ms * speed),
    );
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (sealing) return;
    const wishes = letter.wishes.map((w) => w.trim()).filter(Boolean);
    if (!letter.name.trim()) return setError('Write your name so Santa knows who the letter is from.');
    if (!wishes.length && !letter.note.trim() && !letter.deed.trim()) return setError('Tell Santa something: a wish, a kind thing you did, or a question.');
    setError('');
    const final = { ...letter, town: letter.town || town };
    // The seal thumps onto the paper first, then the letter goes.
    setSealing(true);
    play('stamp');
    timers.current.forEach(clearTimeout);
    timers.current = [window.setTimeout(() => go(final), reducedMotion ? 250 : SEAL_MS)];
  };

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setT(BEATS.reply);
    setScene('reply');
  };

  const again = () => {
    try { localStorage.removeItem(KEY); localStorage.removeItem(DRAFT); } catch { /* blocked storage: nothing saved to remove */ }
    setLetter({ ...EMPTY, name: letter.name });
    setScene('write');
    setT(0);
    // The Camera Room stops offering the letter that was just cleared.
    window.dispatchEvent(new Event('sleighwatch-letter'));
  };
  /** The flight takes the keyboard once, when it starts (a stable ref: never again on each beat's re-render). */
  const focusStage = useCallback((el: HTMLElement | null) => { el?.focus({ preventScroll: true }); }, []);
  // Phones show the skip beside the title, earlier in the page than the focused stage: a forward Tab from the
  // stage goes to it (otherwise only Shift+Tab would reach it).
  const stageKey = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Tab' || e.shiftKey || e.target !== e.currentTarget) return;
    const inStage = e.currentTarget.querySelector<HTMLElement>('.p4-skip');
    if (inStage && getComputedStyle(inStage).display !== 'none') return;
    const topSkip = top.current?.querySelector<HTMLElement>('.p4-skip-top');
    if (!topSkip || getComputedStyle(topSkip).display === 'none') return;
    e.preventDefault();
    topSkip.focus();
  };

  const tapPip = () => {
    setPipLine((n) => (n + 1) % PIP_LINES.length);
    setHop((n) => n + 1);
    play('chime', 1320);
  };

  // Pip has just flown the reply in (not a reload, which opens on the reply at once).
  const landing = scene === 'reply' && t === BEATS.reply && hop === 0;
  // Pip says goodbye while the seal thumps down (she is still on the desk); once she has flown into the
  // stage the bubble is hidden, so it never points at an empty desk.
  const bubble =
    scene === 'sending' || sealing ? 'Off I go! Hoo hoo!'
      : scene === 'reply' ? 'Hoo! I brought Santa’s reply!'
        : pipLine >= 0 ? PIP_LINES[pipLine] : 'Hoo! Write to Santa, or tap the pictures. I’ll fly it to the North Pole!';

  // A wrapped bubble keeps the full column width even when its lines are short: hug the longest line instead.
  const bubbleEl = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = bubbleEl.current;
    const row = el?.closest<HTMLElement>('.p4-intro');
    if (!el || !row) return;
    const fit = () => {
      el.style.width = '';
      if (scene === 'sending') return;
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = Array.from(range.getClientRects()).filter((q) => q.width > 0);
      if (new Set(lines.map((q) => Math.round(q.top))).size < 2) return; // one line: the box already hugs it
      // Rects are on screen, so they carry the place's opening zoom: convert back to layout pixels.
      const scale = row.offsetWidth > 0 ? row.getBoundingClientRect().width / row.offsetWidth : 1;
      const w = (Math.max(...lines.map((q) => q.right)) - Math.min(...lines.map((q) => q.left))) / (scale || 1);
      const cs = getComputedStyle(el);
      el.style.width = `${Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)) + 2}px`;
    };
    fit();
    // The row's own width comes from the page, never from the bubble: watching it cannot loop.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    ro?.observe(row);
    void document.fonts?.ready.then(fit);
    return () => ro?.disconnect();
  }, [bubble, scene]);

  return (
    <section id="write" ref={top} data-scene={scene} aria-labelledby="mail-title" className={`p4-room scroll-mt-2 ${reducedMotion ? 'p4-calm' : ''}`}>
      <div className="p4-desk">
        <img className="p4-prop p4-prop-l" src={asset('/img/v7/p4-desk-left.webp')} alt="" width={380} height={887} aria-hidden="true" />
        <img className="p4-prop p4-prop-r" src={asset('/img/v7/p4-desk-right.webp')} alt="" width={410} height={887} aria-hidden="true" />

        <div className="p4-intro">
          {scene !== 'sending' ? (
            <button type="button" className="p4-pip" onClick={tapPip} aria-label="Pip the snow owl says hello">
              <motion.img
                key={`${hop}-${scene}`}
                src={asset('/img/v7/pip-300.webp')}
                alt=""
                width={300}
                height={284}
                initial={reducedMotion ? false : landing ? { x: 10, y: -48, rotate: -16, scale: 0.8, opacity: 0.6 } : hop ? { y: 0, scaleY: 0.9 } : false}
                animate={reducedMotion ? {} : landing ? { x: 0, y: [-48, 6, 0], rotate: 0, scale: 1, opacity: 1 } : hop ? { y: [0, -26, 0, -8, 0], scaleY: [0.9, 1.06, 0.94, 1.02, 1], rotate: [0, -6, 4, 0, 0] } : {}}
                transition={{ duration: landing ? 0.7 : 0.8, ease: 'easeOut', opacity: { duration: 0.12 } }}
              />
            </button>
          ) : (
            <>
              <span className="p4-pip p4-pip-away" aria-hidden="true" />
              {/* Phones: the skip waits here, beside the title, so it never sits on Santa's chair in the stage. */}
              <button type="button" onClick={skip} className="p4-skip p4-skip-top">
                Skip to Santa&apos;s reply <span aria-hidden="true">»</span>
              </button>
            </>
          )}
          <div className="p4-intro-words">
            {/* Always mounted, so the reply line is announced when it arrives (empty and visually hidden while sending). */}
            <p ref={bubbleEl} className={scene === 'sending' ? 'sr-only' : 'p4-bubble'} aria-live="polite">{scene === 'sending' ? '' : bubble}</p>
            <h2 id="mail-title" className="p4-title">{scene === 'reply' ? 'Santa wrote back!' : scene === 'sending' ? 'Off to the North Pole' : 'Write a letter to Santa'}</h2>
          </div>
        </div>

        {/* Write and flight swap in the same frame (no presence wait): the sealed letter becomes the flight
            stage at once, never a bare desk in between. */}
        {scene === 'write' && (
            <WriteForm
              key="write"
              letter={letter}
              setLetter={setLetter}
              error={error}
              sealing={sealing}
              reducedMotion={reducedMotion}
              onSubmit={send}
            />
          )}

          {scene === 'sending' && (
            <motion.div
              key="sending"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0 } }}
              className="p4-stage"
              data-toast-avoid
              data-toast-hold
              role="status"
              aria-live="polite"
              tabIndex={-1}
              ref={focusStage}
              onKeyDown={stageKey}
            >
              <SendingScene t={t} km={km} miles={miles} town={letter.town || town || 'Your house'} name={letter.name} reducedMotion={reducedMotion} />
              <button type="button" onClick={skip} className="p4-skip">
                Skip to Santa&apos;s reply <span aria-hidden="true">»</span>
              </button>
            </motion.div>
          )}

        <AnimatePresence>
          {scene === 'reply' && reply && (
            <ReplyLetter key="reply" reply={reply} letter={letter} name={letter.name} reducedMotion={reducedMotion} onAgain={again} />
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

interface Flight { k: string; i: number; n: number; from: { x: number; y: number; s: number }; to: { x: number; y: number; s: number } | null }

function WriteForm({ letter, setLetter, error, sealing, reducedMotion, onSubmit }: {
  letter: Letter;
  setLetter: React.Dispatch<React.SetStateAction<Letter>>;
  error: string;
  sealing: boolean;
  reducedMotion: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const room = useRef<HTMLFormElement>(null);
  const slots = useRef<(HTMLSpanElement | null)[]>([]);
  const [fly, setFly] = useState<Flight | null>(null);
  const [landed, setLanded] = useState<{ i: number; n: number } | null>(null);
  const [full, setFull] = useState(0);
  const [focus, setFocus] = useState(0);
  const tray = useRef<(HTMLButtonElement | null)[]>([]);
  const n = useRef(0);
  const deed = useRef<HTMLTextAreaElement>(null);
  const nameIn = useRef<HTMLInputElement>(null);
  const noteIn = useRef<HTMLTextAreaElement>(null);
  const wishIn = useRef<(HTMLInputElement | null)[]>([]);
  const sealBtn = useRef<HTMLButtonElement>(null);
  // Phones: a small 'Seal it' button in the letter, right under the wishes, takes the child straight to the
  // big wax seal (in the page flow: it never floats over a line or a field of the letter).
  const toSeal = () => {
    const el = sealBtn.current;
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  };

  // Words typed before the page finished loading are in the fields but not yet in the letter: take them in
  // (a later render would otherwise put the empty value back and lose them).
  useEffect(() => {
    const name = (nameIn.current?.value ?? '').replace(/[{}<>]/g, '').slice(0, 20);
    const deedText = (deed.current?.value ?? '').replace(/\n/g, ' ').slice(0, 80);
    const note = (noteIn.current?.value ?? '').slice(0, 400);
    const wishes = [0, 1, 2].map((i) => (wishIn.current[i]?.value ?? '').slice(0, 60));
    if (!name && !deedText && !note && wishes.every((w) => !w)) return;
    setLetter((l) => ({
      ...l,
      name: name || l.name,
      deed: deedText || l.deed,
      note: note || l.note,
      wishes: l.wishes.map((w, i) => wishes[i] || w),
    }));
    // Only on the first paint of the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A restored draft: the kind-deed box grows to fit what was written before.
  useEffect(() => {
    const el = deed.current;
    if (el && letter.deed) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }
    // Only on the first paint of the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The landing sparkle is a one-off: take it away once it has played.
  useEffect(() => {
    if (!landed) return;
    const id = window.setTimeout(() => setLanded(null), 800);
    return () => clearTimeout(id);
  }, [landed]);

  const rel = (r: DOMRect) => {
    const o = room.current?.getBoundingClientRect();
    return { x: r.left - (o?.left ?? 0), y: r.top - (o?.top ?? 0), s: r.width };
  };

  // Measure where the sticker lands once its wish line has re-rendered (it stays hidden until the flyer arrives).
  useEffect(() => {
    if (!fly || fly.to) return;
    const slot = slots.current[fly.i]?.querySelector('.p4-slot-art');
    if (!slot) { setFly(null); return; }
    setFly({ ...fly, to: rel(slot.getBoundingClientRect()) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fly]);

  const pick = (k: string, wish: string, btn: HTMLButtonElement) => {
    const at = letter.wishes.findIndex((w) => w.trim().toLowerCase() === wish);
    if (at >= 0) {
      // Tapped again: the sticker comes off its line.
      // Updates go through the latest letter (never this render's copy), so a name typed a moment ago is never lost.
      setLetter((l) => ({ ...l, wishes: l.wishes.map((w, i) => (i === at ? '' : w)) }));
      setFull(0);
      // Still in the air (or just landing): it never arrives on the now empty line.
      if (fly?.i === at) setFly(null);
      if (landed?.i === at) setLanded(null);
      play('chime', 660);
      return;
    }
    const free = letter.wishes.findIndex((w) => !w.trim());
    if (free < 0) {
      setFull((x) => x + 1);
      play('nope');
      return;
    }
    setLetter((l) => ({ ...l, wishes: l.wishes.map((w, i) => (i === free ? wish : w)) }));
    setFull(0);
    play('sparkle');
    n.current += 1;
    if (reducedMotion) { setLanded({ i: free, n: n.current }); return; }
    const art = btn.querySelector('.p4-sticker-art');
    if (art) setFly({ k, i: free, n: n.current, from: rel(art.getBoundingClientRect()), to: null });
  };

  const onTrayKey = (e: React.KeyboardEvent, i: number) => {
    const cols = window.matchMedia('(min-width: 640px)').matches ? 6 : 4;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -i, End: STICKERS.length - 1 - i }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(STICKERS.length - 1, i + step));
    setFocus(next);
    tray.current[next]?.focus();
  };

  const initial = Array.from(letter.name.trim())[0]?.toUpperCase();

  return (
    <motion.form
      ref={room}
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: 16 }}
      animate={sealing && !reducedMotion ? { opacity: 1, y: 0, rotate: [0, -0.6, 0.4, 0] } : { opacity: 1, y: 0 }}
      // Sealed: the letter has become the envelope on the flight stage, which takes its place at once.
      exit={{ opacity: 0, transition: { duration: 0 } }}
      transition={{ duration: 0.45 }}
      className="p4-paper"
    >
      <NextImage src={asset('/img/letter-paper.webp')} alt="" fill sizes="(min-width: 768px) 760px, 100vw" className="-z-10 object-cover" />
      <div className="p4-paper-inner font-hand text-[#3b2412]">
        <p className="text-3xl sm:text-4xl">Dear Santa,</p>

        <label className="mt-6 block text-xl sm:text-2xl">
          My name is
          <input
            ref={nameIn}
            value={letter.name}
            onChange={(e) => { const v = e.target.value.replace(/[{}<>]/g, '').slice(0, 20); setLetter((l) => ({ ...l, name: v })); }}
            className="letter-line ml-2 w-44 sm:w-56"
            autoComplete="off"
            aria-label="My name is"
            placeholder="your name"
          />
        </label>

        <label className="mt-5 block text-xl sm:text-2xl">
          <span className="block">This year I was kind when I</span>
          <textarea
            ref={deed}
            value={letter.deed}
            rows={1}
            onChange={(e) => {
              const v = e.target.value.replace(/\n/g, ' ').slice(0, 80);
              setLetter((l) => ({ ...l, deed: v }));
              // Grow to fit, so a long kind deed wraps instead of sliding out of sight.
              e.target.style.height = 'auto';
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            className="letter-line mt-1 w-full resize-none overflow-hidden leading-relaxed"
            placeholder="helped my little brother tidy up"
            aria-label="A kind thing you did"
          />
        </label>

        <fieldset className="mt-6">
          <legend className="text-xl sm:text-2xl">For Christmas I would love</legend>
          <p id="p4-tray-hint" className="p4-tray-hint">
            Tap a picture, or write it on a line.
          </p>
          <motion.div
            key={full}
            role="group"
            aria-label="Picture wishes"
            aria-describedby="p4-tray-hint"
            className="p4-tray"
            animate={full && !reducedMotion ? { x: [0, -8, 8, -5, 5, 0] } : {}}
            transition={{ duration: 0.45 }}
          >
            {STICKERS.map((s, i) => {
              const on = letter.wishes.some((w) => w.trim().toLowerCase() === s.wish);
              return (
                <button
                  key={s.key}
                  ref={(el) => { tray.current[i] = el; }}
                  type="button"
                  tabIndex={i === focus ? 0 : -1}
                  aria-pressed={on}
                  aria-label={s.word}
                  onClick={(e) => { setFocus(i); pick(s.key, s.wish, e.currentTarget); }}
                  onKeyDown={(e) => onTrayKey(e, i)}
                  className={`p4-sticker ${on ? 'is-on' : ''}`}
                >
                  <span className="p4-sticker-art"><StickerArt k={s.key} size={60} /></span>
                  <span className="p4-sticker-word" aria-hidden="true">{s.word}</span>
                  {on && <span className="p4-sticker-tick" aria-hidden="true">✓</span>}
                </button>
              );
            })}
          </motion.div>
          {full > 0 && (
            <p role="status" className="p4-full">All three wish lines are full. Tap a picture with a ✓ to take it off.</p>
          )}
          <div className="mt-3 space-y-2">
            {letter.wishes.map((w, i) => {
              const s = stickerFor(w);
              const flying = !!fly && fly.i === i;
              return (
                <div key={i} className="flex items-center gap-2">
                  <span ref={(el) => { slots.current[i] = el; }} className="p4-slot" aria-hidden="true">
                    {s ? (
                      <span className="p4-slot-art" style={{ visibility: flying ? 'hidden' : 'visible' }}>
                        <StickerArt k={s.key} size={44} />
                      </span>
                    ) : (
                      <span className="p4-slot-star">✶</span>
                    )}
                    {landed?.i === i && <span key={landed.n} className="p4-burst" />}
                  </span>
                  <input
                    ref={(el) => { wishIn.current[i] = el; }}
                    value={w}
                    onChange={(e) => {
                      const v = e.target.value.slice(0, 60);
                      setLetter((l) => ({ ...l, wishes: l.wishes.map((x, j) => (j === i ? v : x)) }));
                    }}
                    className="letter-line w-full"
                    placeholder={['a red bike', 'a book about space', 'snow!'][i]}
                    aria-label={`Wish ${i + 1}`}
                  />
                </div>
              );
            })}
          </div>
          <button type="button" onClick={toSeal} className="p4-seal-jump press" disabled={sealing}>
            <span className="p4-seal-jump-wax wax-seal" aria-hidden="true">{initial || '★'}</span>
            Seal it <span aria-hidden="true">↓</span>
          </button>
        </fieldset>

        <label className="mt-6 block text-xl sm:text-2xl">
          <span className="block">I also want to tell you (or ask you)</span>
          <textarea
            ref={noteIn}
            value={letter.note}
            onChange={(e) => { const v = e.target.value.slice(0, 400); setLetter((l) => ({ ...l, note: v })); }}
            rows={3}
            className="letter-line mt-1 w-full resize-none leading-relaxed"
            placeholder="How does Rudolph's nose glow?"
            aria-label="Something to tell or ask Santa"
          />
        </label>

        <p className="mt-5 text-2xl sm:text-3xl">Love, {letter.name.trim() || '…'}</p>

        {error && <p role="alert" className="mt-4 rounded-xl bg-[#b8202f]/10 px-3 py-2 font-sans text-base font-semibold text-[#8b1426]">{error}</p>}

        <div className="p4-seal-row">
          <button ref={sealBtn} type="submit" className="p4-seal-btn" disabled={sealing}>
            <motion.span
              className="p4-seal wax-seal"
              aria-hidden="true"
              animate={sealing ? (reducedMotion ? { scale: 1 } : { scale: [1.6, 0.86, 1.06, 1], rotate: [-24, -8, -12, -12] }) : { scale: 1, rotate: -8 }}
              transition={{ duration: sealing ? 0.55 : 0.2, ease: 'easeOut' }}
            >
              {initial || '★'}
            </motion.span>
            {sealing && !reducedMotion && <span className="p4-seal-ring" aria-hidden="true" />}
            <span className="p4-seal-word">{sealing ? 'Sealed!' : 'Send to Santa'}</span>
            {!sealing && <span className="p4-seal-hint" aria-hidden="true">tap the seal</span>}
          </button>
          <p className="p4-spelling" data-hide={sealing || undefined}>Grown-ups can help with spelling. Santa reads every kind of spelling!</p>
        </div>
      </div>

      {fly?.to && (
        <motion.span
          key={fly.n}
          className="p4-flyer"
          aria-hidden="true"
          style={{ width: fly.from.s, height: fly.from.s }}
          initial={{ x: fly.from.x, y: fly.from.y, scale: 1, rotate: 0 }}
          animate={{
            x: [fly.from.x, (fly.from.x + fly.to.x) / 2 + 30, fly.to.x],
            y: [fly.from.y, Math.min(fly.from.y, fly.to.y) - 70, fly.to.y],
            scale: [1, 1.3, fly.to.s / fly.from.s],
            rotate: [0, -14, 0],
          }}
          transition={{ duration: 0.75, ease: [0.3, 0.7, 0.3, 1] }}
          onAnimationComplete={() => { setLanded({ i: fly.i, n: fly.n }); setFly(null); }}
        >
          <StickerArt k={fly.k} size={fly.from.s} />
        </motion.span>
      )}
    </motion.form>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return (
    <motion.p
      initial={{ opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.2 } }}
      exit={{ opacity: 0, transition: { duration: 0 } }}
      className="p4-caption"
    >
      <span>{children}</span>
    </motion.p>
  );
}

function Sky({ dim = false }: { dim?: boolean }) {
  return (
    <motion.div className="p4-sky" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      <img
        src={asset('/img/v7/flight-sky-1600.webp')}
        srcSet={`${asset('/img/v7/flight-sky-800.webp')} 800w, ${asset('/img/v7/flight-sky-1600.webp')} 1600w`}
        sizes="(min-width: 1100px) 1100px, 100vw"
        alt=""
        width={1600}
        height={800}
      />
      {dim && <span className="p4-sky-dim" />}
    </motion.div>
  );
}

function Desk() {
  return <motion.div className="p4-stage-desk" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} />;
}

function PipFlying({ flip = false, className = '', style }: { flip?: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <img
      src={asset('/img/v7/pip-air-440.webp')}
      alt=""
      width={440}
      height={210}
      className={`h-auto w-full ${className}`}
      style={{ transform: flip ? 'scaleX(-1)' : undefined, ...style }}
    />
  );
}

/** Pip is placed by its middle, so the path ends exactly on the North Pole's glow. */
const CENTER = { x: '-50%', y: '-50%' };

function SendingScene({ t, km, miles, town, name, reducedMotion }: { t: number; km: number; miles: boolean; town: string; name: string; reducedMotion: boolean }) {
  const ease = [0.22, 1, 0.36, 1] as const;
  // The sky is there from the first beat (Pip takes the letter under the northern lights), then the desk at the Pole.
  const inSky = t < BEATS.sort || t >= BEATS.back;
  const still = reducedMotion;
  const beat = t < BEATS.flight ? 'fold' : t < BEATS.sort ? 'flight' : t < BEATS.read ? 'sort' : t < BEATS.back ? 'read' : 'back';
  // One caption at a time: the old one goes in the same frame the next one comes (never two, never none).
  const caption =
    beat === 'fold' ? 'Sealed! Pip takes your letter…'
      : beat === 'flight' ? 'Pip is flying it to the North Pole!'
        : beat === 'sort' ? 'It landed! The elves are sorting the mail…'
          : beat === 'read' ? `Santa is reading ${name ? `${name}'s` : 'your'} letter`
            : 'Santa wrote back! Pip is bringing it home.';
  // The reply's painted paper (wide screens) is fetched during the flight, so the reply opens on it at once.
  useEffect(() => {
    if (window.matchMedia('(min-width: 640px)').matches) { const im = new Image(); im.src = asset('/img/reply-paper.webp'); }
    // The Pole's characters are fetched during the flight too, so the elf and Santa are there the moment their beat starts.
    for (const src of ['/img/elf-postman.webp', '/img/santa-reading.webp']) { const im = new Image(); im.src = asset(src); }
  }, []);
  // Beats cut, they do not cross-fade: a fading scene left ghost words and ghost characters under the next one.
  const fade = { opacity: 0, transition: { duration: 0 } };
  return (
    <>
      <AnimatePresence initial={false}>{inSky ? <Sky key="sky" /> : <Desk key="desk" />}</AnimatePresence>
      <AnimatePresence mode="wait" initial={false}>
        <Caption key={beat}>{caption}</Caption>
      </AnimatePresence>
      <AnimatePresence>
        {t < BEATS.flight && (
          <motion.div key="fold" className="absolute inset-0" exit={fade}>
            {/* The sealed envelope on Santa's desk… */}
            <motion.div
              className="p4-envelope"
              initial={still ? { opacity: 0 } : { scale: 1.35, rotateX: 70 }}
              animate={still ? { opacity: 1 } : { scale: [1.35, 1, 1, 0], rotateX: [70, 0, 0, 0], y: [0, 0, 0, -30] }}
              transition={{ duration: 1.8, times: [0, 0.2, 0.46, 0.54], ease }}
            >
              <NextImage src={asset('/img/envelope.webp')} alt="" width={512} height={384} className="h-auto w-full drop-shadow-[0_14px_22px_rgba(0,0,0,0.55)]" />
            </motion.div>
          </motion.div>
        )}

        {/* Pip is one bird from the desk to the Pole: she swoops down, takes the letter, climbs, and flies the
            whole way in full view (never faded to a ghost, never handed over to a second Pip). */}
        {t < BEATS.sort && (
          <motion.div
            key="pip-out"
            className="p4-pip-fly"
            data-toast-avoid
            style={CENTER}
            initial={still ? { opacity: 1, left: '40%', top: '42%', scale: 0.7 } : { left: '30%', top: '34%', scale: 0.8, rotate: 12, opacity: 1 }}
            animate={still
              ? { opacity: 1, left: '40%', top: '42%', scale: 0.7 }
              : { left: ['30%', '50%', '36%', '46%', '57%'], top: ['34%', '50%', '36%', '30%', '56%'], rotate: [12, 0, -8, 0, 8], scale: [0.8, 0.8, 0.72, 0.6, 0.32], opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={still ? { duration: 0.4 } : { duration: (BEATS.sort - 150) / 1000, times: [0, 0.16, 0.36, 0.62, 1], ease: 'easeInOut' }}
          >
            <PipFlying />
          </motion.div>
        )}

        {t >= BEATS.flight && t < BEATS.sort && (
          <motion.div key="flight" className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={fade}>
            {!still && (
              <svg className="p4-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <clipPath id="p4-trail-clip"><motion.rect x="30" y="0" height="100" initial={{ width: 0 }} animate={{ width: 28 }} transition={{ duration: 3.6, ease: 'easeInOut' }} /></clipPath>
                </defs>
                <path d="M36 38 C 40 26, 50 22, 57 56" clipPath="url(#p4-trail-clip)" fill="none" stroke="#ffe28a" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            <motion.span className="p4-pole-glow" aria-hidden="true" animate={still ? {} : { opacity: [0.3, 1, 0.5, 1], scale: [0.8, 1.2, 1, 1.25] }} transition={{ duration: 3.8 }} />
            <div className="p4-route">
              <div className="p4-route-names"><span>{town}</span><span>North Pole</span></div>
              <div className="p4-route-line">
                <motion.div initial={{ width: still ? '100%' : '0%' }} animate={{ width: '100%' }} transition={{ duration: still ? 0 : 3.8, ease: 'linear' }} />
              </div>
              <p className="p4-route-miles">{miles ? `${fmtInt(km * 0.621371)} miles` : `${fmtInt(km)} km`} to go… whoosh!</p>
            </div>
          </motion.div>
        )}

        {t >= BEATS.sort && t < BEATS.read && (
          <motion.div key="sort" className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={fade}>
            {/* The sorting table: the mail piles up on both sides while the elf, always wholly on the stage, sorts it. */}
            {[0, 1, 2].map((i) => (
              <motion.span
                key={`l${i}`}
                className="p4-mail left"
                style={{ bottom: `${18 + i * 5}%`, rotate: `${[-8, 6, -3][i]}deg` }}
                initial={still ? false : { opacity: 0, y: -40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: still ? 0 : i * 0.18, duration: 0.3 }}
              >
                <NextImage src={asset('/img/envelope.webp')} alt="" width={512} height={384} className="h-auto w-full" />
              </motion.span>
            ))}
            {[0, 1].map((i) => (
              <motion.span
                key={`r${i}`}
                className="p4-mail right"
                style={{ bottom: `${18 + i * 5}%`, rotate: `${[5, -6][i]}deg` }}
                initial={still ? false : { opacity: 0, y: -40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: still ? 0 : 0.5 + i * 0.4, duration: 0.3 }}
              >
                <NextImage src={asset('/img/envelope.webp')} alt="" width={512} height={384} className="h-auto w-full" />
              </motion.span>
            ))}
            <motion.div
              className="p4-elf"
              style={{ x: '-50%' }}
              initial={still ? { left: '50%' } : { left: '42%', y: 0 }}
              animate={still ? { left: '50%' } : { left: ['42%', '58%', '46%'], y: [0, -14, 0, -10, 0] }}
              transition={{ duration: still ? 0.3 : 1.6, ease: 'easeInOut' }}
            >
              <NextImage src={asset('/img/elf-postman.webp')} alt="" loading="eager" width={512} height={512} className="h-auto w-full" />
            </motion.div>
          </motion.div>
        )}

        {t >= BEATS.read && t < BEATS.back && (
          <motion.div key="read" className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={fade}>
            {/* Santa is there from the first frame of this beat (only a small lift), so the desk is never bare. */}
            <motion.div className="p4-santa" style={{ x: '-50%' }} initial={still ? false : { y: 16 }} animate={{ y: 0 }} transition={{ duration: 0.4, ease }}>
              <motion.div animate={still ? {} : { rotate: [0, -1.5, 1.5, 0] }} transition={{ duration: 2.2, repeat: Infinity }}>
                <NextImage src={asset('/img/santa-reading.webp')} alt="" loading="eager" width={512} height={512} className="h-auto w-full" />
              </motion.div>
            </motion.div>
          </motion.div>
        )}

        {t >= BEATS.back && (
          <motion.div key="back" className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 1 }}>
            <motion.div
              className="p4-pip-fly"
              data-toast-avoid
              style={CENTER}
              initial={still ? { opacity: 0, left: '45%', top: '45%', scale: 0.75 } : { left: '57%', top: '56%', scale: 0.32 }}
              animate={still ? { opacity: 1, left: '45%', top: '45%', scale: 0.75 } : { left: ['57%', '66%', '44%'], top: ['56%', '34%', '52%'], scale: [0.32, 0.6, 0.95] }}
              transition={still ? { duration: 0.4 } : { duration: 1.4, ease: 'easeOut' }}
            >
              <PipFlying flip />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Santa's thoughts: one bubble at a time, gone at once when the beat ends (no ghost bubbles). */}
      <AnimatePresence>
        {beat === 'read' && <ReadThoughts key="thoughts" still={still} />}
      </AnimatePresence>
    </>
  );
}

function ReadThoughts({ still }: { still: boolean }) {
  const [second, setSecond] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSecond(true), still ? 400 : 950);
    return () => window.clearTimeout(id);
  }, [still]);
  return (
    <motion.div className="absolute inset-0 pointer-events-none" exit={{ opacity: 0, transition: { duration: 0 } }}>
      <AnimatePresence mode="wait" initial={false}>
        {!second ? <Thought key="a" delay={0.15} side="left">Ho ho ho!</Thought> : <Thought key="b" delay={0} side="right">What a lovely letter…</Thought>}
      </AnimatePresence>
    </motion.div>
  );
}

function Thought({ children, delay, side }: { children: React.ReactNode; delay: number; side: 'left' | 'right' }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ delay, type: 'spring', stiffness: 260, damping: 16 }}
      className={`p4-thought ${side === 'left' ? 'left-[6%]' : 'right-[6%]'}`}
    >
      {children}
    </motion.span>
  );
}

function ReplyLetter({ reply, letter, name, reducedMotion, onAgain }: { reply: Reply; letter: Letter; name: string; reducedMotion: boolean; onAgain: () => void }) {
  const paper = useRef<HTMLDivElement>(null);
  const reading = useSpeakingLine('santa-reply');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  /** The reply takes the keyboard once, when it appears: not on each re-render (read-aloud lines, saving). */
  const focusHead = useCallback((el: HTMLHeadingElement | null) => { el?.focus({ preventScroll: true }); }, []);

  const save = async () => {
    setBusy(true);
    setNote('');
    try {
      const family = paper.current ? getComputedStyle(paper.current).fontFamily : 'cursive';
      const blob = await drawReply(reply, family);
      setUrl(URL.createObjectURL(blob));
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not make the picture. Try again?');
    } finally {
      setBusy(false);
    }
  };

  // The real words are there at once, readable from the first frame: each line only settles into place
  // with a short lift and brightening, a quick ripple (no blur and no empty lines, which read as a loader).
  const step = reducedMotion ? 0 : 0.07;
  const lines = [...reply.parts.map((p) => p.text)];
  const who = (letter.name || name).trim();
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 1, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="p4-reply-wrap"
    >
      {/* Phones get a drawn paper card: the painted paper stretched to a tall
          phone column would put its wax seal over the P.S. */}
      <div ref={paper} className="relative isolate overflow-hidden rounded-[28px] border-[6px] border-[#b8202f] bg-[#fdf0cf] font-hand text-[#2b1a0c] shadow-[inset_0_0_0_3px_#e2b54a,0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:border-0 sm:bg-transparent sm:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <NextImage src={asset('/img/reply-paper.webp')} alt="" fill sizes="768px" loading="eager" className="-z-10 hidden object-cover sm:block" />
        {/* Santa sealed it for this child: a wax seal with their initial. */}
        {who && (
          <motion.span
            aria-label={`Sealed for ${who}`}
            role="img"
            initial={{ scale: 1.25, rotate: -24, opacity: 0 }}
            animate={{ scale: 1, rotate: -12, opacity: 1 }}
            transition={{ delay: 0.3, type: 'spring', stiffness: 320, damping: 22 }}
            className="wax-seal absolute right-4 top-4 z-10 grid h-16 w-16 place-items-center rounded-full font-display text-3xl font-bold text-[#ffd9d9] sm:right-[9%] sm:top-[7%] sm:h-20 sm:w-20 sm:text-4xl"
          >
            {Array.from(who)[0]?.toUpperCase()}
          </motion.span>
        )}
        <div className="px-6 pb-8 pt-7 sm:px-[13%] sm:pb-[18%] sm:pt-[13%]">
          <h3 tabIndex={-1} ref={focusHead} className={`font-display text-sm font-bold uppercase tracking-[0.2em] text-[#8b1426] outline-none ${who ? 'pr-20 sm:pr-28' : ''}`}>
            {/* 'Santa Claus' never splits, and the place has its own line (no separator left alone at a line end). */}
            From the desk of <span className="whitespace-nowrap">Santa Claus</span><span className="sr-only">,</span>
            <span className="block">North Pole</span>
          </h3>
          <div className="mt-3 flex flex-wrap gap-2 font-sans">
            <ReadAloud id="santa-reply" lines={replyScript(reply)} label="Santa reads his reply" className="bg-[#8b1426] text-white hover:bg-[#a3192e]" />
            <ReadAloud id="santa-reads-letter" lines={letterScript(letter)} label="Santa reads your letter" className="bg-[#8b1426]/10 text-[#8b1426] hover:bg-[#8b1426]/20" />
          </div>
          <div className="mt-4 space-y-3 text-xl leading-snug sm:text-2xl">
            {lines.map((text, i) => (
              <motion.p key={i} initial={reducedMotion ? false : { y: 6 }} animate={{ y: 0 }} transition={{ delay: Math.min(0.1, i * step), duration: 0.15 }} className={`-mx-2 rounded-lg px-2 transition-colors duration-300 ${reading === i ? 'bg-amber-200/60' : ''}`}>
                {text}
              </motion.p>
            ))}
            <motion.p initial={reducedMotion ? false : { opacity: 0.5 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} className="pt-2 text-3xl text-[#8b1426] sm:text-4xl">
              Love, Santa
            </motion.p>
            <motion.div
              initial={reducedMotion ? false : { opacity: 0.5, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-3 pt-3"
            >
              <NextImage src={asset(`/img/reindeer-${reply.ps.who.toLowerCase()}.webp`)} alt="" width={96} height={96} className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
              <p className="text-lg sm:text-xl">{reply.ps.text}</p>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="p4-actions">
        <a href="#cam" className="p4-chip p4-chip-gold">
          <img src={asset('/img/v7/enamel-camera.webp')} alt="" width={44} height={44} />
          <span>Catch Santa reading it</span>
        </a>
        <button type="button" onClick={save} disabled={busy} className="p4-chip">
          <img src={asset('/img/v7/enamel-star.webp')} alt="" width={44} height={44} />
          <span>{busy ? 'Making the picture…' : 'Keep Santa’s letter'}</span>
        </button>
        <button type="button" onClick={onAgain} className="p4-chip">
          <img src={asset('/img/v7/enamel-letter.webp')} alt="" width={44} height={44} />
          <span>Write another letter</span>
        </button>
      </div>
      {note && <p role="status" className="mt-3 text-center font-bold text-amber-100">{note}</p>}
      {url && (
        <div className="p4-keep">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
          <img src={url} alt={`Santa's letter to ${name || 'you'}`} className="mx-auto max-h-96 w-auto rounded-lg shadow-lg" />
          <a href={url} download={`letter-from-santa-${(name || 'you').toLowerCase().replace(/[^a-z]+/g, '-')}.png`} className="p4-chip p4-chip-gold mt-3">
            <span>Download to print or keep</span>
          </a>
        </div>
      )}
    </motion.div>
  );
}
