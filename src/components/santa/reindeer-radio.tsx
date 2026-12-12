'use client';

/**
 * Reindeer radio: one short, true message from the reindeer on duty at each
 * stop. Before takeoff, the team's pre-flight chatter.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

export function ReindeerRadio({ state, name, homeStopId, wish, reducedMotion }: Props) {
  const [talk, setTalk] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const turn = useRef(Math.floor(Math.random() * REPLIES.length));
  const pressToTalk = () => {
    if (busy) return;
    setBusy(true);
    window.setTimeout(() => {
      const r = REPLIES[turn.current++ % REPLIES.length];
      const text = name ? r.text.replace('I hear you loud and clear!', `I hear you loud and clear, ${name}!`) : r.text;
      setTalk((t) => [{ key: `t${turn.current}`, who: r.who, text, say: r.text }, ...t].slice(0, 2));
      setBusy(false);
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

  return (
    <section aria-labelledby="radio-title" className="radio-body flex h-full flex-col rounded-[2rem] p-4 sm:p-5">
      <div className="flex items-center gap-3 rounded-2xl bg-black/25 p-3">
        <NextImage src={asset('/img/icon-radio.webp')} alt="" width={48} height={48} className="h-11 w-11" />
        <div className="min-w-0 flex-1">
          <h2 id="radio-title" className="font-display text-2xl font-bold text-white">Reindeer radio</h2>
          <p className="text-sm text-emerald-100/75">Messages from the reindeer</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 font-mono text-[11px] font-bold tracking-widest text-emerald-200 sm:flex">
          <span aria-hidden="true" className="on-air h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" /> ON AIR
        </span>
      </div>
      <div aria-hidden="true" className="radio-grille mx-auto mt-3 h-5 w-2/3 rounded-full opacity-80" />
      <ol className="mb-4 mt-3 space-y-3" aria-live="polite">
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.li
              key={m.key}
              layout={!reducedMotion}
              initial={reducedMotion ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="flex items-start gap-3"
            >
              <NextImage src={asset(`/img/reindeer-${m.who.toLowerCase()}.webp`)} alt="" width={56} height={56} className="h-12 w-12 shrink-0 rounded-full bg-[#0f2418] object-contain ring-2 ring-emerald-300/30" />
              <div className="bubble min-w-0 flex-1 rounded-2xl bg-[#fdf6e3] px-3.5 py-2.5 text-[#2b1a0c] shadow-md">
                <p className="text-sm">
                  <span className="font-bold text-[#b3122b]">{m.who}</span>
                  {m.place && <span className="text-[#6b4a2b]"> · over {m.place}</span>}
                  {m.at && <span className="text-[#6b4a2b]"> · {timeIn(m.at)}</span>}
                </p>
                <p className="mt-0.5 text-[15px] leading-snug">{m.text}</p>
                {m === msgs[0] && <ReadAloud who="reindeer" text={m.say ?? m.text} label="Play message" className="-ml-1 mt-1 min-h-[36px] bg-[#1f6b3a]/10 px-3 text-[#1f6b3a] hover:bg-[#1f6b3a]/20" />}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <button
        type="button"
        onClick={pressToTalk}
        disabled={busy}
        className="press mt-auto flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-[#c8102e] font-display text-lg font-bold text-white shadow-[inset_0_-4px_0_rgba(0,0,0,0.3)] hover:bg-[#b30d28] disabled:opacity-80"
      >
        <span aria-hidden="true" className={`h-3 w-3 rounded-full ${busy ? 'on-air bg-emerald-300' : 'bg-white/70'}`} />
        {busy ? 'Calling the stable…' : 'Call the stable for a message'}
      </button>
    </section>
  );
}
