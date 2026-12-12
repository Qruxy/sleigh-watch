'use client';

/**
 * Reindeer radio: one short, true message from the reindeer on duty at each
 * stop. Before takeoff, the team's pre-flight chatter.
 *
 * The Radio Hut: the studio window painting is the stage. The reindeer on air
 * appears in the night sky between the microphone and the receiver and talks
 * (bobs, its nose glows) while its message plays; the ON AIR lamp lights up.
 * Below, a wooden console: a tuning knob (next reindeer), the big red call
 * button (a reindeer answers) and the speaker (play the message). The line
 * texts are unchanged: recorded voice clips are keyed by them.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onSpeech } from '@/lib/voice';
import { play } from '@/lib/sound';
import './reindeer-radio.css';
import { STOPS, reindeerFor, type SantaState, type ReindeerName } from '@/lib/santa/route';
import { timeIn } from './format';
import { ReadAloud } from '@/components/read-aloud';

interface Props {
  state: SantaState;
  name: string;
  /** The family's nearest route stop, for a personal shout-out. */
  homeStopId: number | null;
  /** The first wish from a letter written on this device, if any. */
  wish: string;
  reducedMotion: boolean;
}

/** `say` is what the play button reads when it differs from the shown text
 *  (a recorded line without the child's name or wish in it). */
interface Msg { key: string; who: ReindeerName; place?: string; text: string; say?: string; at?: number }

function preflight(name: string, wish: string): Msg[] {
  const kid = name || 'Sleigh Spotter';
  const heard: Msg[] = wish
    ? [{ key: 'p0', who: 'Dasher', text: `Dasher here! I saw ${kid === 'Sleigh Spotter' ? 'your' : `${kid}'s`} letter on Santa's desk. The elves keep giggling and whispering about "${wish}"!`, say: "Dasher here! I saw your letter on Santa's desk. The elves keep giggling and whispering about it!" }]
    : [];
  return [
    ...heard,
    { key: 'p1', who: 'Rudolph', text: `Rudolph here! My nose is shiny and ready. Hi, ${kid}!` },
    { key: 'p2', who: 'Comet', text: 'Weather check! Snow on the mountains and stars over the sea. Perfect for flying.' },
    { key: 'p3', who: 'Cupid', text: `I counted the towns we visit: ${STOPS.length.toLocaleString('en-US')}! I will say thank you at every one.` },
    { key: 'p4', who: 'Vixen', text: 'Map check! I put a gold star on every town. The North Pole is at the very top.' },
  ];
}

/** What a reindeer says back when a child presses the talk button. */
const REPLIES: { who: ReindeerName; text: string }[] = [
  { who: 'Rudolph', text: 'I hear you loud and clear! My nose just blinked twice to say hello.' },
  { who: 'Dasher', text: 'Dasher here, running laps in the snow. Wheee! Over.' },
  { who: 'Dancer', text: 'I am practising my rooftop tiptoes. Tip, tip, tap. Shhh!' },
  { who: 'Prancer', text: 'Prancer here! I just balanced on one hoof for ten whole seconds.' },
  { who: 'Vixen', text: 'Vixen reading the map. I found your town. It has a gold star!' },
  { who: 'Comet', text: 'Comet with the weather: a little snow, a lot of stars. Over and out.' },
  { who: 'Cupid', text: 'Cupid here. I am counting cookies. One, two… I ate one. Oops!' },
  { who: 'Donner', text: 'Donner here! I just pulled the empty sleigh around the stable to warm up.' },
  { who: 'Blitzen', text: 'Blitzen here. Did you know I can turn faster than a snowflake falls?' },
  { who: 'Rudolph', text: 'Santa says hello! He is checking his list in the cosy chair.' },
  { who: 'Cupid', text: 'The elves are singing in the toy shop. Can you hear them? La la la!' },
  { who: 'Dasher', text: 'Quick question from Dasher: what is YOUR favourite snack? Tell a grown-up!' },
];

/** Where each portrait's nose sits (percent of the 320 px picture), for the talking glow. */
const NOSE: Record<ReindeerName, [number, number]> = {
  Rudolph: [70, 45], Dasher: [77, 47], Dancer: [71, 47], Prancer: [67, 37], Vixen: [67, 47],
  Comet: [64, 48], Cupid: [69, 47], Donner: [67, 39], Blitzen: [70, 44],
};
const READ_ID = 'radio-air';

export function ReindeerRadio({ state, name, homeStopId, wish, reducedMotion }: Props) {
  const [talk, setTalk] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  /** A short "hello" bob after a reindeer comes on air, even without sound. */
  const [hello, setHello] = useState(0);
  const [knob, setKnob] = useState(0);
  const turn = useRef(Math.floor(Math.random() * REPLIES.length));
  const helloTimer = useRef<number | undefined>(undefined);

  useEffect(() => onSpeech((s) => setSpeaking(s.id === READ_ID)), []);
  /** The 'Call the stable' answer, 900 ms after the press: cleared when the place closes or on unmount. */
  const callTimer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLElement>(null);
  useEffect(() => () => { window.clearTimeout(helloTimer.current); window.clearTimeout(callTimer.current); }, []);
  // Places stay mounted while hidden: leaving (Home, Back, Escape) drops a call still on its way.
  useEffect(() => {
    const panel = root.current?.closest<HTMLElement>('[data-place-panel]');
    if (!panel) return;
    const mo = new MutationObserver(() => {
      if (panel.getAttribute('aria-hidden') !== 'true') return;
      if (callTimer.current !== undefined) { window.clearTimeout(callTimer.current); callTimer.current = undefined; setBusy(false); }
      window.clearTimeout(helloTimer.current);
      setHello(0);
    });
    mo.observe(panel, { attributes: true, attributeFilter: ['aria-hidden'] });
    return () => mo.disconnect();
  }, []);
  const sayHello = () => {
    setHello((h) => h + 1);
    window.clearTimeout(helloTimer.current);
    helloTimer.current = window.setTimeout(() => setHello(0), reducedMotion ? 1600 : 2600);
  };

  const pressToTalk = () => {
    if (busy) return;
    setBusy(true);
    play('jingle', 660);
    window.clearTimeout(callTimer.current);
    callTimer.current = window.setTimeout(() => {
      callTimer.current = undefined;
      const r = REPLIES[turn.current++ % REPLIES.length];
      const text = name ? r.text.replace('I hear you loud and clear!', `I hear you loud and clear, ${name}!`) : r.text;
      const key = `t${turn.current}`;
      setTalk((t) => [{ key, who: r.who, text, say: r.text }, ...t].slice(0, 2));
      setSel(key);
      setBusy(false);
      sayHello();
      play('chime', 990);
    }, reducedMotion ? 0 : 900);
  };
  let msgs: Msg[];
  if (state.phase === 'preflight') {
    msgs = preflight(name, wish);
  } else {
    const upto = state.lastIndex;
    msgs = [];
    for (let i = upto; i >= 0 && msgs.length < 6; i--) {
      const s = STOPS[i];
      if (!s.text && !(name && s.id === homeStopId)) continue;
      let text = s.text || `Landing in ${s.name} now. Shhh!`;
      if (name && s.id === homeStopId) text = `${name}, we're right over ${s.name}! Close your eyes tight… ${text}`;
      msgs.push({ key: `s${s.id}`, who: reindeerFor(s.id), place: `${s.name}, ${s.country}`, text, say: s.text || undefined, at: s.t });
    }
    if (state.phase === 'home') {
      msgs.unshift({ key: 'home', who: 'Rudolph', text: `Every gift is delivered and we're back at the Pole. Merry Christmas${name ? `, ${name}` : ''}! Thank you for watching over us tonight.` });
    }
    if (msgs.length === 0) msgs = [{ key: 'up', who: 'Rudolph', text: 'Wheels up! Heading south over the frozen Arctic towards the first midnight.' }];
  }
  // Answers to the talk button sit on top, then the regular chatter (four at most).
  msgs = [...talk, ...msgs].slice(0, Math.max(4, talk.length + 2));

  const cur = msgs.find((m) => m.key === sel) ?? msgs[0];
  const live = state.phase === 'flying';
  const talking = speaking || hello > 0;
  const tuneTo = (key: string) => {
    setSel(key);
    sayHello();
    play('sparkle', 1180);
  };
  const log = useRef<HTMLOListElement>(null);
  const nextStation = () => {
    const i = msgs.indexOf(cur);
    const key = msgs[(i + 1) % msgs.length].key;
    setKnob((k) => k + 1);
    tuneTo(key);
    // The message now on air: if its bubble is cut off at the bottom of a phone screen, bring it up just enough.
    window.setTimeout(() => {
      const li = log.current?.querySelector<HTMLElement>(`[data-key="${key}"]`);
      if (li && li.getBoundingClientRect().bottom > window.innerHeight - 8) li.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    }, 60);
  };
  // Short phones: when the second message is still below the screen, a small 'more messages' tab
  // waits at the bottom edge so the child can see there is more (and one tap brings it up).
  const [more, setMore] = useState(false);
  const moreDock = useRef<HTMLDivElement>(null);
  const count = msgs.length;
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const second = log.current?.children[1] as HTMLElement | undefined;
      if (!second) { setMore(false); return; }
      const r = second.getBoundingClientRect();
      // Only when the radio is on screen at all (its panel is open) and the second message starts below the fold.
      // Never over the console's controls or their words: only once the console is above the tab's space.
      const consoleEl = log.current?.parentElement?.querySelector<HTMLElement>('.rh-console');
      const clear = !consoleEl || consoleEl.getBoundingClientRect().bottom < window.innerHeight - 84;
      // Never over a message either: the tab's box (bottom right of the message column) must miss every bubble.
      const dock = moreDock.current; const btn = dock?.firstElementChild as HTMLElement | null;
      let free = true;
      if (dock && btn) {
        const d = dock.getBoundingClientRect();
        const t = { top: d.bottom - btn.offsetHeight - 6, bottom: d.bottom + 6, left: d.right - btn.offsetWidth - 6, right: d.right + 6 };
        log.current?.querySelectorAll<HTMLElement>('.rh-msg').forEach((li) => {
          const b = li.getBoundingClientRect();
          if (b.height > 0 && b.bottom > t.top && b.top < t.bottom && b.right > t.left && b.left < t.right) free = false;
        });
      }
      setMore(clear && free && r.height > 0 && r.top > window.innerHeight - 24 && r.top < window.innerHeight * 4 && !!log.current?.closest('[data-place-panel]:not([aria-hidden="true"])'));
    };
    const later = () => { if (!raf) raf = window.requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', later, { capture: true, passive: true });
    window.addEventListener('resize', later);
    const tick = window.setInterval(later, 800);
    return () => {
      window.removeEventListener('scroll', later, { capture: true });
      window.removeEventListener('resize', later);
      window.clearInterval(tick);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [count]);
  const showMore = () => {
    const second = log.current?.children[1] as HTMLElement | undefined;
    second?.scrollIntoView({ block: 'end', behavior: reducedMotion ? 'auto' : 'smooth' });
  };
  const nose = NOSE[cur.who] ?? [69, 46];

  return (
    <section ref={root} id="radio" aria-labelledby="radio-title" className={`rh ${reducedMotion ? 'rh-calm' : ''}`} data-talking={talking || undefined} data-busy={busy || undefined}>
      <div className="rh-stage">
        <picture>
          <source media="(min-width: 700px)" srcSet={asset('/img/v7/radio-window-1600.webp')} />
          <img src={asset('/img/v7/radio-window-800.webp')} alt="" className="rh-window" width={800} height={320} decoding="async" />
        </picture>
        <span className="rh-sky-glow" aria-hidden="true" />
        <p className="rh-onair" aria-hidden="true"><span className="rh-onair-dot" />ON AIR</p>
        {live && <p className="rh-live"><span aria-hidden="true" className="rh-live-dot" />Live tonight</p>}
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={cur.key}
            className="rh-deer"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: '30%', scale: 0.7 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: '18%', scale: 0.85 }}
            transition={reducedMotion ? { duration: 0.25 } : { type: 'spring', stiffness: 260, damping: 20 }}
          >
            <span className="rh-waves" aria-hidden="true"><i /><i /><i /></span>
            <span className="rh-deer-body">
              <NextImage src={asset(`/img/reindeer-${cur.who.toLowerCase()}.webp`)} alt={`${cur.who} on the radio`} width={320} height={320} className="rh-deer-img" />
              <span className={`rh-nose ${cur.who === 'Rudolph' ? 'red' : ''}`} style={{ left: `${nose[0]}%`, top: `${nose[1]}%` }} aria-hidden="true" />
            </span>
          </motion.div>
        </AnimatePresence>
        {busy && (
          <div className="rh-static" role="status">
            <span>Calling the stable…</span>
          </div>
        )}
        <p className="rh-plaque">
          <span className="rh-plaque-who">{cur.who}</span>
          {cur.place && <span className="rh-plaque-where"> over {cur.place}</span>}
        </p>
      </div>

      <div className="rh-console">
        <h3 id="radio-title" className="rh-title">Reindeer radio</h3>
        <div className="rh-controls">
          <div className="rh-ctl">
            <button type="button" className="rh-knob" onClick={nextStation} aria-label="Turn the dial to the next reindeer">
              <span className="rh-knob-cap" style={{ transform: `rotate(${knob * 50}deg)` }} aria-hidden="true"><span className="rh-knob-mark" /></span>
            </button>
            <span className="rh-ctl-word" aria-hidden="true">Tune</span>
          </div>
          <div className="rh-ctl rh-ctl-big">
            <button
              type="button"
              onClick={pressToTalk}
              disabled={busy}
              aria-label={busy ? 'Calling the stable…' : 'Call the stable for a message'}
              className="rh-call"
            >
              <img src={asset('/img/v7/enamel-deer.webp')} alt="" width={200} height={200} className="rh-call-icon" />
            </button>
            <span className="rh-ctl-word" aria-hidden="true">{busy ? 'Calling…' : 'Call the stable'}</span>
          </div>
          <div className="rh-ctl rh-speaker">
            <ReadAloud id={READ_ID} who="reindeer" text={cur.say ?? cur.text} label="Play message" className="rh-play" />
            <span className="rh-ctl-word rh-speaker-fallback" aria-hidden="true">Listen</span>
          </div>
        </div>
      </div>

      <ol ref={log} className="rh-log" aria-live="polite" aria-label="Messages from the reindeer">
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.li
              key={m.key}
              initial={reducedMotion ? false : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              data-key={m.key}
              className={`rh-msg ${m === cur ? 'on' : ''}`}
            >
              <button type="button" className="rh-msg-face" onClick={() => tuneTo(m.key)} aria-label={`Put ${m.who} on the radio`} aria-pressed={m === cur}>
                <NextImage src={asset(`/img/reindeer-${m.who.toLowerCase()}.webp`)} alt="" width={96} height={96} className="h-full w-full object-contain" />
              </button>
              <div className="rh-bubble">
                <p className="rh-bubble-head">
                  <span className="rh-bubble-who">{m.who}</span>
                  {m.place && <span className="rh-bubble-meta"> · over {m.place}</span>}
                  {m.at && <span className="rh-bubble-meta"> · {timeIn(m.at)}</span>}
                  {m === cur && speaking && <>{' '}<span className="rh-bubble-air" aria-hidden="true">On air</span></>}
                </p>
                <p className="rh-bubble-text">{m.text}</p>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {/* A second way to the same messages (they are all in the list above for screen readers). */}
      <div ref={moreDock} className="rh-more-dock" data-show={more || undefined} aria-hidden="true">
        <button type="button" tabIndex={-1} className="rh-more" onClick={showMore} disabled={!more} title="More messages">
          <NextImage src={asset(`/img/reindeer-${(msgs[1]?.who ?? 'Comet').toLowerCase()}.webp`)} alt="" width={40} height={40} className="rh-more-face" />
          <span>More</span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </section>
  );
}
