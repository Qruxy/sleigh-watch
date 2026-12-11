'use client';

/**
 * Reindeer radio: one short, true message from the reindeer on duty at each
 * stop. Before takeoff, the team's pre-flight chatter.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { AnimatePresence, motion } from 'framer-motion';
import { STOPS, reindeerFor, type SantaState, type ReindeerName } from '@/lib/santa/route';
import { timeIn } from './format';

interface Props {
  state: SantaState;
  name: string;
  /** The family's nearest route stop, for a personal shout-out. */
  homeStopId: number | null;
  reducedMotion: boolean;
}

interface Msg { key: string; who: ReindeerName; place?: string; text: string; at?: number }

function preflight(name: string): Msg[] {
  const kid = name || 'Sleigh Spotter';
  return [
    { key: 'p1', who: 'Rudolph', text: `Rudolph here! My nose is polished and glowing. ${kid}, we fly when the first midnight reaches the Pacific.` },
    { key: 'p2', who: 'Comet', text: 'Weather check: clear skies over most of the route, and a big bright Moon to light the way.' },
    { key: 'p3', who: 'Cupid', text: `Carrot count: ${STOPS.length} stops on the map and I have promised to say thank you at every single one.` },
    { key: 'p4', who: 'Vixen', text: 'Compass set to Polaris, the North Star. It never moves, so we always know the way home.' },
  ];
}

export function ReindeerRadio({ state, name, homeStopId, reducedMotion }: Props) {
  let msgs: Msg[];
  if (state.phase === 'preflight') {
    msgs = preflight(name);
  } else {
    const upto = state.lastIndex;
    msgs = [];
    for (let i = upto; i >= 0 && msgs.length < 6; i--) {
      const s = STOPS[i];
      let text = s.text;
      if (name && s.id === homeStopId) text = `${name}, we're right over ${s.name}! Close your eyes tight… ${text}`;
      msgs.push({ key: `s${s.id}`, who: reindeerFor(s.id), place: `${s.name}, ${s.country}`, text, at: s.t });
    }
    if (state.phase === 'home') {
      msgs.unshift({ key: 'home', who: 'Rudolph', text: `Every gift is delivered and we're back at the Pole. Merry Christmas${name ? `, ${name}` : ''}! Thank you for watching over us tonight.` });
    }
    if (msgs.length === 0) msgs = [{ key: 'up', who: 'Rudolph', text: 'Wheels up! Heading south over the frozen Arctic towards the first midnight.' }];
  }

  return (
    <section aria-labelledby="radio-title" className="flex h-full flex-col rounded-3xl border border-white/10 bg-card/90 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <NextImage src={asset('/img/icon-radio.webp')} alt="" width={48} height={48} className="h-11 w-11" />
        <div>
          <h2 id="radio-title" className="font-display text-2xl font-bold text-foreground">Reindeer radio</h2>
          <p className="text-sm text-muted-foreground">Messages from the reindeer on duty</p>
        </div>
      </div>
      <ol className="mt-4 space-y-3" aria-live="polite">
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.li
              key={m.key}
              layout={!reducedMotion}
              initial={reducedMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="flex gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3"
            >
              <NextImage src={asset(`/img/reindeer-${m.who.toLowerCase()}.webp`)} alt="" width={56} height={56} className="h-12 w-12 shrink-0 rounded-full bg-[#0b1a3a] object-contain" />
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-bold text-amber-200">{m.who}</span>
                  {m.place && <span className="text-muted-foreground"> · over {m.place}</span>}
                  {m.at && <span className="text-muted-foreground"> · {timeIn(m.at)}</span>}
                </p>
                <p className="mt-0.5 text-[15px] leading-snug text-foreground/90">{m.text}</p>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}
