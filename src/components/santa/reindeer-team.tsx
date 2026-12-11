'use client';

/** The nine reindeer. Tap one to meet them and learn their favourite real star. */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { REINDEER } from '@/lib/santa/reindeer';
import { reindeerFor, type SantaState } from '@/lib/santa/route';

export function ReindeerTeam({ state, reducedMotion }: { state: SantaState; reducedMotion: boolean }) {
  const [open, setOpen] = useState<string>('Rudolph');
  const onDuty = state.phase === 'flying' && state.lastIndex >= 0 ? reindeerFor(state.lastIndex) : null;
  const sel = REINDEER.find((r) => r.name === open) ?? REINDEER[0];

  return (
    <section id="team" aria-labelledby="team-title" className="scroll-mt-20 rounded-3xl border border-white/10 bg-card/90 p-5 sm:p-7">
      <h2 id="team-title" className="font-display text-3xl font-bold text-foreground">Meet the team</h2>
      <p className="mt-1 text-muted-foreground">Nine reindeer pull the sleigh. Each one has a favourite star you can find too.</p>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <ul className="grid grid-cols-3 gap-2 sm:gap-3" role="list">
          {REINDEER.map((r) => {
            const active = r.name === open;
            return (
              <li key={r.name}>
                <button
                  type="button"
                  onClick={() => setOpen(r.name)}
                  aria-pressed={active}
                  className={`group relative flex w-full flex-col items-center rounded-2xl border p-2 pb-3 transition-colors sm:p-3 ${
                    active ? 'border-amber-300/70 bg-amber-300/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                  }`}
                >
                  <motion.span
                    className="block"
                    whileHover={reducedMotion ? undefined : { y: -4, rotate: -2 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                  >
                    <NextImage src={asset(`/img/reindeer-${r.name.toLowerCase()}.webp`)} alt="" width={160} height={160} className="h-20 w-20 object-contain sm:h-28 sm:w-28" />
                  </motion.span>
                  <span className="mt-1 font-display text-base font-bold text-foreground sm:text-lg">{r.name}</span>
                  {onDuty === r.name && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-[#D7263D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">On radio</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <motion.div
          key={sel.name}
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-white/10 bg-[#081329] p-5"
          aria-live="polite"
        >
          <div className="flex items-center gap-4">
            <NextImage src={asset(`/img/reindeer-${sel.name.toLowerCase()}.webp`)} alt={`${sel.name} the reindeer`} width={220} height={220} className="h-28 w-28 object-contain sm:h-36 sm:w-36" />
            <div>
              <h3 className="font-display text-3xl font-bold text-white">{sel.name}</h3>
              <p className="text-amber-200">{sel.job}</p>
            </div>
          </div>
          <p className="mt-4 text-foreground/90">{sel.quirk}</p>
          <div className="mt-4 rounded-xl bg-white/[0.04] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">Favourite star</p>
            <p className="mt-1 font-display text-lg font-bold text-white">{sel.star}</p>
            <p className="mt-1 text-sm text-slate-300">{sel.starTip}</p>
          </div>
          {state.phase === 'preflight' && (
            <div className="mt-4">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Flight readiness</span><span>{sel.ready}%</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={sel.ready} aria-valuemin={0} aria-valuemax={100} aria-label={`${sel.name} readiness`}>
                <motion.div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-200" initial={{ width: 0 }} animate={{ width: `${sel.ready}%` }} transition={{ duration: reducedMotion ? 0 : 0.8 }} />
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
