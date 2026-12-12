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
import { play } from '@/lib/sound';
import { Burst, LodgeHead } from './lodge';
import './lodge.css';

const WALL = !!process.env.NEXT_PUBLIC_WALL_URL;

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

  // Counts presses of "We did this one", so the stamp lands only when pressed (not on every visit).
  const [stampN, setStampN] = useState(0);
  const toggleDone = (id: string) => {
    if (!done.includes(id)) { setStampN((n) => n + 1); play('stamp'); }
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

  const isDone = done.includes(idea.id);
  return (
    <>
      <LodgeHead>
        <p className="lodge-kicker">Welcome in</p>
        <p className="lodge-h mt-1">Elf ideas, help, and the plan for Christmas Eve</p>
        <nav aria-label="In the lodge" className="lodge-signs">
          <a href="#tonight" className="lodge-sign"><img src={asset('/img/icon-moon.webp')} alt="" width={64} height={64} />Eve plan</a>
          <a href="#elf-ideas" className="lodge-sign"><img src={asset(`/img/${tonight.img}.webp`)} alt="" width={64} height={64} />Elf ideas</a>
          {WALL && <a href="#wall" className="lodge-sign"><img src={asset('/img/icon-wall.webp')} alt="" width={64} height={64} />Letter Wall</a>}
          <a href="#grown-ups" className="lodge-sign"><img src={asset('/img/v7/enamel-book.webp')} alt="" width={172} height={200} />Help</a>
        </nav>
      </LodgeHead>

      <section id="elf-ideas" aria-labelledby="elf-title" className="lodge-frame mt-10 scroll-mt-20">
        <div className="lodge-cork">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="lodge-paper lodge-banner">
              <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-[#8c0c20]">For grown-ups, after bedtime</p>
              <h2 id="elf-title" className="font-display text-2xl font-bold sm:text-3xl">Scout elf ideas</h2>
              <p className="soft mt-1 text-base">{ELF_IDEAS.length + QUICK_IDEAS.length} set-ups for your family&apos;s elf, most in five minutes.</p>
            </div>
            <p className="lodge-paper rotate-[1.5deg] px-4 py-2.5 text-base font-bold" aria-live="polite">
              {done.length ? `${done.length} of ${ELF_IDEAS.length} done this year` : 'Tick them off as you go'}
            </p>
          </div>

          {/* The idea for tonight, or the one a grown-up picked below: a note pinned to the board. */}
          <div ref={card} className="mt-7 scroll-mt-24">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idea.id}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -18, rotate: -3 }}
                animate={{ opacity: 1, y: 0, rotate: -0.5 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
                className="lodge-paper lodge-note grid items-center gap-5 sm:grid-cols-[200px_1fr] sm:gap-7"
              >
                <span className="lodge-pinhead" aria-hidden="true" />
                <motion.div
                  animate={reducedMotion ? undefined : { y: [0, -6, 0], rotate: [-1.5, 1.5, -1.5] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="mx-auto"
                >
                  <NextImage src={asset(`/img/${idea.img}.webp`)} alt="" width={240} height={240} className="h-40 w-40 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.35)] sm:h-48 sm:w-48" />
                </motion.div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold uppercase tracking-wider text-[#b3122b]">
                    {isTonight ? 'Tonight’s idea' : 'Your pick'} · {idea.mins} min · {KIND_LABEL[idea.kind]}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">{idea.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-[#4a2c12] sm:text-lg">{idea.how}</p>
                  <p className="mt-3 text-base text-[#1f6b3a]"><span className="font-bold">You need:</span> {idea.need}</p>
                  {idea.note && (
                    <p className="mt-4 inline-block -rotate-1 rounded-md border border-dashed border-[#c89a4b] bg-white/70 px-4 py-2 font-hand text-xl leading-snug text-[#5b3a1c]">
                      <span className="sr-only">A note the elf can leave: </span>&ldquo;{idea.note}&rdquo;
                    </p>
                  )}
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => toggleDone(idea.id)}
                      aria-pressed={isDone}
                      className={`lodge-btn ${isDone ? 'wood' : 'red'} relative`}
                    >
                      <img src={asset('/img/v7/enamel-star.webp')} alt="" width={200} height={192} />
                      {isDone ? '✓ Done!' : 'We did this one'}
                      {isDone && stampN > 0 && <Burst key={stampN} />}
                      {isDone && <span className={`lodge-rubber ${stampN ? 'lodge-stamp' : ''}`} aria-hidden="true">Done!</span>}
                    </button>
                    <button type="button" onClick={another} className="lodge-btn wood">
                      <img src={asset('/img/icon-sparkles-160.webp')} alt="" width={64} height={64} />
                      Another idea <span aria-hidden="true">↻</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div role="group" aria-label="Show ideas by kind" className="mt-9 flex flex-wrap gap-2.5">
            {KINDS.map((k) => (
              <button key={k.id} type="button" aria-pressed={filter === k.id} onClick={() => setFilter(k.id)} className="lodge-tab shrink-0">
                {k.label}
              </button>
            ))}
          </div>

          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((i) => {
              const active = i.id === idea.id;
              const ticked = done.includes(i.id);
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => pick(i.id)} aria-current={active ? 'true' : undefined} className="lodge-paper lodge-pin">
                    <span className="lodge-pinhead" aria-hidden="true" />
                    {ticked && <span aria-label="done" className="lodge-check">✓</span>}
                    <NextImage src={asset(`/img/${i.img}.webp`)} alt="" width={120} height={120} className={ticked ? 'opacity-70' : ''} />
                    <span className="font-display text-base font-bold leading-tight">{i.title}</span>
                    <span className="soft text-sm font-semibold">{i.mins} min · {KIND_LABEL[i.kind]}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {filter === 'all' && !all && (
            <div className="mt-7 text-center">
              <button type="button" onClick={() => setAll(true)} className="lodge-btn wood plain">
                Show all {ELF_IDEAS.length} ideas
              </button>
            </div>
          )}

          <details className="lodge-book mt-8" style={{ ['--bk' as string]: '#1f5a35' }}>
            <summary>
              <img src={asset('/img/icon-clock.webp')} alt="" width={64} height={64} />
              <span>{QUICK_IDEAS.length} two-minute ideas for busy nights</span>
              <span className="plus" aria-hidden="true">+</span>
            </summary>
            <ul className="page grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {QUICK_IDEAS.map((q) => (
                <li key={q} className="flex gap-3"><span aria-hidden="true" className="text-[#b3122b]">✦</span><span>{q}</span></li>
              ))}
            </ul>
          </details>
        </div>
      </section>
    </>
  );
}
