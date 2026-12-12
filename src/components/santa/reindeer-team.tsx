'use client';

/** The nine reindeer in their stable. Tap one to meet them and learn their favourite snack. */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { REINDEER } from '@/lib/santa/reindeer';
import { reindeerFor, type SantaState } from '@/lib/santa/route';

export function ReindeerTeam({ state, reducedMotion }: { state: SantaState; reducedMotion: boolean }) {
  const [open, setOpen] = useState<string>('Rudolph');
  const onDuty = state.phase === 'flying' && state.lastIndex >= 0 ? reindeerFor(state.lastIndex) : null;
  const sel = REINDEER.find((r) => r.name === open) ?? REINDEER[0];
  const card = useRef<HTMLDivElement>(null);
  // On a phone the card sits under the grid: bring it into view after a tap.
  const choose = (n: string) => {
    setOpen(n);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => card.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' }), 60);
    }
  };

  return (
    <section id="team" aria-labelledby="team-title" className="stable relative scroll-mt-20 overflow-hidden rounded-3xl p-5 sm:p-8">
      <div className="relative">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">The reindeer stable</p>
        <h2 id="team-title" className="font-display text-3xl font-bold text-white sm:text-4xl">Meet the team</h2>
        <p className="mt-1 text-amber-50/85">Nine reindeer pull the sleigh. Tap one to meet them and find out which snack to leave out.</p>
      </div>

      <div className="relative mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:gap-x-4" role="list">
          {REINDEER.map((r) => {
            const active = r.name === open;
            return (
              <li key={r.name}>
                <button
                  type="button"
                  onClick={() => choose(r.name)}
                  aria-pressed={active}
                  className="group relative flex w-full flex-col items-center rounded-2xl pb-1 pt-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <span aria-hidden="true" className={`stable-straw absolute inset-x-1 bottom-7 h-6 rounded-b-xl transition-opacity ${active ? 'opacity-100' : 'opacity-60'}`} />
                  {active && <span aria-hidden="true" className="absolute left-1/2 top-4 h-20 w-20 -translate-x-1/2 rounded-full bg-amber-200/25 blur-2xl sm:h-28 sm:w-28" />}
                  <motion.span
                    key={active ? `${r.name}-on` : r.name}
                    className="relative block"
                    initial={false}
                    animate={active && !reducedMotion ? { y: [0, -14, 0, -5, 0] } : { y: 0 }}
                    whileHover={reducedMotion ? undefined : { y: -4, rotate: -2 }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  >
                    <NextImage src={asset(`/img/reindeer-${r.name.toLowerCase()}.webp`)} alt="" width={160} height={160} className={`h-20 w-20 object-contain drop-shadow-[0_6px_6px_rgba(0,0,0,0.45)] transition-[filter] sm:h-28 sm:w-28 ${active ? '' : 'saturate-[0.85] group-hover:saturate-100'}`} />
                  </motion.span>
                  <span className={`nameplate relative mt-1 rounded-md px-2.5 py-0.5 font-display text-sm font-bold sm:text-base ${active ? 'ring-2 ring-amber-200' : ''}`}>{r.name}</span>
                  {onDuty === r.name && (
                    <span className="absolute right-0 top-0 rounded-full bg-[#D7263D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">On radio</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <motion.div
          ref={card}
          key={sel.name}
          initial={reducedMotion ? false : { opacity: 0, rotate: -1.5, y: 10 }}
          animate={{ opacity: 1, rotate: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 170, damping: 16 }}
          className="relative self-start rounded-2xl bg-[#fdf3dc] p-5 text-[#3a1d0b] shadow-[0_14px_34px_rgba(0,0,0,0.5)] sm:p-6"
          aria-live="polite"
        >
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#8a5a2b] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.3)]" />
          <div className="flex items-center gap-4">
            <NextImage src={asset(`/img/reindeer-${sel.name.toLowerCase()}.webp`)} alt={`${sel.name} the reindeer`} width={220} height={220} className="h-28 w-28 object-contain sm:h-32 sm:w-32" />
            <div>
              <h3 className="font-display text-3xl font-bold">{sel.name}</h3>
              <p className="font-semibold text-[#b3122b]">{sel.job}</p>
            </div>
          </div>
          <p className="mt-3 font-hand text-[22px] leading-snug">{sel.quirk}</p>
          <div className="mt-4 flex items-start gap-3 rounded-xl border-2 border-dashed border-[#c9952f]/60 bg-white/50 p-4">
            <NextImage src={asset('/img/idea-reindeer-food.webp')} alt="" width={64} height={64} className="h-12 w-12 shrink-0 object-contain" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1f6b3a]">Favourite snack</p>
              <p className="mt-0.5 font-display text-lg font-bold">{sel.treat}</p>
              <p className="mt-0.5 text-sm text-[#5b3a1c]">{sel.treatTip}</p>
            </div>
          </div>
          {(() => {
            const next = REINDEER[(REINDEER.findIndex((r) => r.name === sel.name) + 1) % REINDEER.length];
            return (
              <button type="button" onClick={() => setOpen(next.name)} className="press mt-4 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full bg-[#b3122b] font-display text-lg font-bold text-white hover:bg-[#9c0f25]">
                <NextImage src={asset(`/img/reindeer-${next.name.toLowerCase()}.webp`)} alt="" width={40} height={40} className="h-9 w-9 object-contain" />
                Meet {next.name} next →
              </button>
            );
          })()}
        </motion.div>
      </div>
    </section>
  );
}
