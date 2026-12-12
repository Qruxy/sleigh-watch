'use client';

/**
 * The reindeer stable: nine stalls, a reindeer peeking over each door. Tap
 * one to meet them, then guess their favourite snack from the tray and feed
 * them. Who has been fed is kept on this device; feeding all nine earns the
 * Stable Helper postmark.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REINDEER } from '@/lib/santa/reindeer';
import { reindeerFor, type ReindeerName, type SantaState } from '@/lib/santa/route';
import { award } from '@/lib/postmarks';
import { play } from '@/lib/sound';

/** Stall centres in the stable painting, as % of its width (the doors' openings). */
const STALLS = [7.4, 18.1, 28.8, 39.4, 50, 60.7, 71.5, 82, 92.6];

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

const FED_KEY = 'sleighwatch-fed-v1';

/** Three snacks for the tray: the favourite and two others, in a fixed mixed order. */
function trayFor(i: number): ReindeerName[] {
  const names = REINDEER.map((r) => r.name);
  const picks = [names[i], names[(i + 3) % 9], names[(i + 5) % 9]];
  const order = [[1, 0, 2], [2, 1, 0], [0, 2, 1]][i % 3];
  return order.map((k) => picks[k]);
}

export function ReindeerTeam({ state, reducedMotion }: { state: SantaState; reducedMotion: boolean }) {
  const [open, setOpen] = useState<ReindeerName>('Rudolph');
  const [fed, setFed] = useState<string[]>([]);
  const [reaction, setReaction] = useState<{ who: string; snack: ReindeerName; yum: boolean; n: number } | null>(null);
  const onDuty = state.phase === 'flying' && state.lastIndex >= 0 ? reindeerFor(state.lastIndex) : null;
  const idx = Math.max(0, REINDEER.findIndex((r) => r.name === open));
  const sel = REINDEER[idx];
  const card = useRef<HTMLDivElement>(null);
  const tray = useMemo(() => trayFor(idx), [idx]);
  const isFed = fed.includes(sel.name);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(FED_KEY) ?? '[]') as unknown;
      if (Array.isArray(v)) setFed(v.filter((x): x is string => typeof x === 'string'));
    } catch { /* unreadable storage: nobody fed yet */ }
  }, []);

  // On a phone the card sits under the stable: bring it into view after a tap.
  const choose = (n: ReindeerName) => {
    setOpen(n);
    setReaction(null);
    play('chime', 660 + REINDEER.findIndex((r) => r.name === n) * 55);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => card.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' }), 60);
    }
  };

  const feed = (snack: ReindeerName) => {
    const yum = snack === sel.name;
    setReaction((r) => ({ who: sel.name, snack, yum, n: (r?.n ?? 0) + 1 }));
    if (!yum) { play('nope'); return; }
    play('munch');
    if (!fed.includes(sel.name)) {
      const next = [...fed, sel.name];
      setFed(next);
      try { localStorage.setItem(FED_KEY, JSON.stringify(next)); } catch { /* blocked storage: fed for this visit */ }
      if (REINDEER.every((r) => next.includes(r.name))) window.setTimeout(() => award('stable'), 900);
    }
  };

  const mine = reaction && reaction.who === sel.name ? reaction : null;
  const next = REINDEER[(idx + 1) % REINDEER.length];

  return (
    <section id="team" aria-labelledby="team-title" className="stable-room relative scroll-mt-40 overflow-hidden rounded-3xl">
      <div className="relative px-5 pt-6 sm:px-8 sm:pt-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">The reindeer stable</p>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="team-title" className="font-display text-3xl font-bold text-white sm:text-4xl">Meet the team</h2>
          <p className="rounded-full bg-black/30 px-3 py-1 text-sm font-semibold text-amber-100">
            <span aria-hidden="true">♥ </span>{fed.length} of 9 fed
          </p>
        </div>
        <p className="mt-1 text-amber-50/85">Nine reindeer pull the sleigh. Tap a stall to say hello, then guess their favourite snack.</p>
      </div>

      {/* The stable itself: a painted row of stalls, wider than a phone, so it scrolls sideways. */}
      <div className="stable-scroll relative mt-4 overflow-x-auto" tabIndex={-1}>
        <div className="relative mx-auto aspect-[1942/809] w-full min-w-[880px] max-w-[1400px]">
          <NextImage src={asset('/img/stable-panorama.webp')} alt="" fill sizes="(max-width: 880px) 880px, 1400px" className="object-cover" />
          <ul className="absolute inset-0" role="list">
            {REINDEER.map((r, i) => {
              const active = r.name === open;
              const x = STALLS[i];
              return (
                <li key={r.name}>
                  <button
                    type="button"
                    onClick={() => choose(r.name)}
                    aria-pressed={active}
                    aria-label={`${r.name}${fed.includes(r.name) ? ', fed' : ''}`}
                    className={`stall absolute rounded-t-[40%] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${active ? 'stall-on' : ''}`}
                    style={{ left: `${x - 4.9}%`, width: '9.8%', top: '27%', height: '35.6%' }}
                  >
                    <motion.span
                      key={active ? `${r.name}-on` : r.name}
                      className="absolute inset-x-[-6%] bottom-[-34%] block"
                      initial={false}
                      animate={active && !reducedMotion ? { y: ['0%', '-12%', '0%', '-4%', '0%'] } : { y: '0%' }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    >
                      <NextImage src={asset(`/img/reindeer-${r.name.toLowerCase()}.webp`)} alt="" width={200} height={200} className={`h-auto w-full object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] ${active ? '' : 'brightness-[0.88] saturate-[0.85]'}`} />
                    </motion.span>
                  </button>
                  <span
                    aria-hidden="true"
                    className={`nameplate pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-0.5 font-display text-sm font-bold ${active ? 'ring-2 ring-amber-200' : ''}`}
                    style={{ left: `${x}%`, top: '73%' }}
                  >
                    {r.name}{fed.includes(r.name) && <span className="ml-1 text-[#b3122b]">♥</span>}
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
      <p className="px-5 pt-2 text-center text-sm text-amber-100/70 sm:hidden" aria-hidden="true">Swipe the stable to see everyone →</p>

      <div className="relative px-5 pb-6 pt-4 sm:px-8 sm:pb-8">
        <motion.div
          ref={card}
          key={sel.name}
          initial={reducedMotion ? false : { opacity: 0, rotate: -1.5, y: 10 }}
          animate={{ opacity: 1, rotate: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 170, damping: 16 }}
          className="relative mx-auto grid max-w-4xl gap-5 rounded-2xl bg-[#fdf3dc] p-5 text-[#3a1d0b] shadow-[0_14px_34px_rgba(0,0,0,0.5)] sm:p-6 lg:grid-cols-[1fr_1.1fr]"
        >
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#8a5a2b] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.3)]" />
          <div>
            <div className="flex items-center gap-4">
              <motion.div
                key={mine ? `r${mine.n}` : 'still'}
                animate={mine && !reducedMotion ? (mine.yum ? { y: [0, -18, 0, -8, 0], rotate: [0, -4, 3, 0] } : { x: [0, -8, 8, -5, 5, 0] }) : {}}
                transition={{ duration: 0.7 }}
                className="relative shrink-0"
              >
                <NextImage src={asset(`/img/reindeer-${sel.name.toLowerCase()}.webp`)} alt={`${sel.name} the reindeer`} width={220} height={220} className="h-28 w-28 object-contain sm:h-32 sm:w-32" />
                <AnimatePresence>
                  {mine?.yum && !reducedMotion && [0, 1, 2].map((k) => (
                    <motion.span
                      key={`${mine.n}-${k}`}
                      aria-hidden="true"
                      className="absolute left-1/2 top-2 text-2xl text-[#d7263d]"
                      initial={{ opacity: 0, y: 0, x: (k - 1) * 18, scale: 0.6 }}
                      animate={{ opacity: [0, 1, 0], y: -60 - k * 10, scale: 1.2 }}
                      transition={{ duration: 1.4, delay: k * 0.15 }}
                    >
                      ♥
                    </motion.span>
                  ))}
                </AnimatePresence>
              </motion.div>
              <div>
                <h3 className="font-display text-3xl font-bold">{sel.name}</h3>
                <p className="font-semibold text-[#b3122b]">{sel.job}</p>
              </div>
            </div>
            <p className="mt-3 font-hand text-[22px] leading-snug">{sel.quirk}</p>
          </div>

          <div>
            {isFed ? (
              <div className="flex items-start gap-3 rounded-xl border-2 border-dashed border-[#c9952f]/60 bg-white/50 p-4">
                <NextImage src={snackImg(sel.name)} alt="" width={96} height={96} className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.25)]" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1f6b3a]">Favourite snack · fed <span aria-hidden="true">♥</span></p>
                  <p className="mt-0.5 font-display text-lg font-bold">{sel.treat}</p>
                  <p className="mt-0.5 text-sm text-[#5b3a1c]">{sel.treatTip}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-[#c9952f]/60 bg-white/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1f6b3a]">Snack time</p>
                <p className="font-display text-lg font-bold">Which snack does {sel.name} love most?</p>
                <ul className="mt-3 grid grid-cols-3 gap-2" role="list">
                  {tray.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => feed(s)}
                        className="press flex min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#c9952f]/40 bg-[#fffaf0] px-1 py-2 text-center hover:border-[#b3122b]/60 hover:bg-white"
                      >
                        <NextImage src={snackImg(s)} alt="" width={96} height={96} className="h-14 w-14 object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.25)] sm:h-16 sm:w-16" />
                        <span className="text-xs font-bold leading-tight text-[#5b3a1c]">{SNACKS[s].label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p aria-live="polite" className="mt-3 min-h-[1.5em] font-hand text-xl leading-snug text-[#8b1426]">
              {mine ? (mine.yum
                ? `Crunch, crunch! ${sel.name} loves ${SNACKS[sel.name].label}!${fed.length === 9 ? ' Every reindeer is fed. Thank you, stable helper!' : ''}`
                : `${sel.name} sniffs the ${SNACKS[mine.snack].label}… and looks hopeful for something else.`) : ''}
            </p>
            <button type="button" onClick={() => choose(next.name)} className="press mt-2 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full bg-[#b3122b] font-display text-lg font-bold text-white hover:bg-[#9c0f25]">
              <NextImage src={asset(`/img/reindeer-${next.name.toLowerCase()}.webp`)} alt="" width={40} height={40} className="h-9 w-9 object-contain" />
              Meet {next.name} next →
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
