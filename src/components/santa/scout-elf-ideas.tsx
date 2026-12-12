'use client';

/**
 * Scout elf ideas for grown-ups. One idea is picked for tonight (it changes
 * each day of December); tap any card to pick it instead, filter by kind, and
 * tick off the ones you have done (saved on this device only). A list of
 * two-minute ideas covers the busiest nights.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { ELF_IDEAS, KINDS, QUICK_IDEAS, type ElfIdea } from '@/lib/santa/elf-ideas';

const KEY = 'sleighwatch-elf-done-v1';
const KIND_LABEL: Record<ElfIdea['kind'], string> = { silly: 'Silly', kind: 'Kindness', crafty: 'Crafty', breakfast: 'Breakfast', magic: 'North Pole magic' };
const FIRST = 8;

export function ScoutElfIdeas({ now, reducedMotion }: { now: number; reducedMotion: boolean }) {
  const day = new Date(now).getDate();
  const tonight = ELF_IDEAS[(day - 1 + ELF_IDEAS.length) % ELF_IDEAS.length];
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof KINDS)[number]['id']>('all');
  const [all, setAll] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(saved)) setDone(saved.filter((x) => typeof x === 'string'));
    } catch { /* a broken save just starts fresh */ }
  }, []);

  const toggleDone = (id: string) => {
    setDone((d) => {
      const next = d.includes(id) ? d.filter((x) => x !== id) : [...d, id];
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: still works for this visit */ }
      return next;
    });
  };

  const idea = ELF_IDEAS.find((i) => i.id === pickedId) ?? tonight;
  const isTonight = idea.id === tonight.id && !pickedId;

  const list = useMemo(
    () => ELF_IDEAS.filter((i) => (filter === 'all' ? true : filter === 'quick' ? i.mins <= 5 : i.kind === filter)),
    [filter],
  );
  const shown = all || filter !== 'all' ? list : list.slice(0, FIRST);

  const pick = (id: string) => {
    setPickedId(id);
    window.setTimeout(() => card.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' }), 40);
  };
  const another = () => {
    const pool = ELF_IDEAS.filter((i) => i.id !== idea.id && !done.includes(i.id));
    const from = pool.length ? pool : ELF_IDEAS.filter((i) => i.id !== idea.id);
    setPickedId(from[Math.floor(Math.random() * from.length)].id);
  };

  return (
    <section id="elf-ideas" aria-labelledby="elf-title" className="felt scroll-mt-20 rounded-3xl px-7 py-8 sm:p-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">For grown-ups, after bedtime</p>
          <h2 id="elf-title" className="font-display text-2xl font-bold text-white sm:text-3xl">Scout elf ideas</h2>
          <p className="mt-1 text-base text-emerald-50/80">{ELF_IDEAS.length + QUICK_IDEAS.length} set-ups for your family&apos;s elf, most in five minutes.</p>
        </div>
        <p className="rounded-full bg-black/20 px-4 py-2 text-sm font-semibold text-emerald-50" aria-live="polite">
          {done.length ? `${done.length} of ${ELF_IDEAS.length} done this year` : 'Tick them off as you go'}
        </p>
      </div>

      {/* The idea for tonight, or the one a grown-up picked below. */}
      <div ref={card} className="mt-6 scroll-mt-24">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={idea.id}
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="grid items-center gap-5 rounded-2xl bg-[#fdf3dc] p-5 text-[#3a1d0b] shadow-[0_12px_30px_rgba(0,0,0,0.4)] sm:grid-cols-[200px_1fr] sm:gap-7 sm:p-7"
          >
            <motion.div
              animate={reducedMotion ? undefined : { y: [0, -6, 0], rotate: [-1.5, 1.5, -1.5] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="mx-auto"
            >
              <NextImage src={asset(`/img/${idea.img}.webp`)} alt="" width={240} height={240} className="h-40 w-40 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)] sm:h-48 sm:w-48" />
            </motion.div>
            <div className="min-w-0">
              <p className="text-sm font-bold uppercase tracking-wider text-[#b3122b]">
                {isTonight ? 'Tonight’s idea' : 'Your pick'} · {idea.mins} min · {KIND_LABEL[idea.kind]}
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">{idea.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-[#4a2c12]">{idea.how}</p>
              <p className="mt-3 text-sm text-[#1f6b3a]"><span className="font-semibold">You need:</span> {idea.need}</p>
              {idea.note && (
                <p className="mt-4 inline-block -rotate-1 rounded-md border border-dashed border-[#c89a4b] bg-white/70 px-4 py-2 font-hand text-xl leading-snug text-[#5b3a1c]">
                  <span className="sr-only">A note the elf can leave: </span>&ldquo;{idea.note}&rdquo;
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => toggleDone(idea.id)}
                  aria-pressed={done.includes(idea.id)}
                  className={`press inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 font-display text-base font-bold ${done.includes(idea.id) ? 'bg-[#1f6b3a] text-white' : 'bg-[#b3122b] text-white hover:bg-[#9c0f25]'}`}
                >
                  {done.includes(idea.id) ? '✓ Done!' : 'We did this one'}
                </button>
                <button type="button" onClick={another} className="press inline-flex min-h-[48px] items-center rounded-full border-2 border-[#3a1d0b]/20 px-5 font-display text-base font-bold text-[#3a1d0b] hover:bg-[#3a1d0b]/5">
                  Another idea ↻
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div role="group" aria-label="Show ideas by kind" className="mt-7 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={filter === k.id}
            onClick={() => setFilter(k.id)}
            className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-bold transition-colors ${filter === k.id ? 'bg-amber-200 text-[#2b1a0c]' : 'bg-black/20 text-emerald-50 hover:bg-black/30'}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((i) => {
          const active = i.id === idea.id;
          const ticked = done.includes(i.id);
          return (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => pick(i.id)}
                aria-current={active ? 'true' : undefined}
                className={`press group relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border p-3 pt-4 text-center transition-colors ${active ? 'border-amber-200/80 bg-black/30' : 'border-white/15 bg-black/15 hover:border-white/35'}`}
              >
                {ticked && <span aria-label="done" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#1f6b3a] text-sm font-bold text-white">✓</span>}
                <NextImage src={asset(`/img/${i.img}.webp`)} alt="" width={120} height={120} className={`h-20 w-20 object-contain transition-transform group-hover:-rotate-6 group-hover:scale-110 sm:h-24 sm:w-24 ${ticked ? 'opacity-70' : ''}`} />
                <span className="font-display text-base font-bold leading-tight text-white">{i.title}</span>
                <span className="text-xs font-semibold text-emerald-100/75">{i.mins} min · {KIND_LABEL[i.kind]}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {filter === 'all' && !all && (
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setAll(true)} className="press min-h-[48px] rounded-full border border-white/25 px-6 font-display text-base font-bold text-white hover:bg-white/10">
            Show all {ELF_IDEAS.length} ideas
          </button>
        </div>
      )}

      <details className="group mt-6 rounded-2xl bg-black/20">
        <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-5 font-display text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
          {QUICK_IDEAS.length} two-minute ideas for busy nights
          <span aria-hidden="true" className="text-xl text-white/60 transition-transform group-open:rotate-45">+</span>
        </summary>
        <ul className="grid gap-x-8 gap-y-2 px-5 pb-5 text-base text-emerald-50/90 sm:grid-cols-2">
          {QUICK_IDEAS.map((q) => (
            <li key={q} className="flex gap-3"><span aria-hidden="true" className="text-amber-200">✦</span><span>{q}</span></li>
          ))}
        </ul>
      </details>
    </section>
  );
}
