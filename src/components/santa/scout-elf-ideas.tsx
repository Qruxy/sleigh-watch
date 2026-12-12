'use client';

/**
 * Scout elf ideas for grown-ups: one easy set-up for tonight (it changes each
 * day of December), and the rest a tap away. Our own felt scout elf; any
 * family elf doll works.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { asset } from '@/lib/asset';

const IDEAS = [
  {
    id: 'zipline', img: 'idea-zipline', title: 'Zip-line zoom',
    need: 'Ribbon or string, a candy cane, two chairs',
    how: 'Stretch the ribbon between two chair backs. Hook the candy cane over it and hang your elf from the cane, arms out, mid-zoom.',
  },
  {
    id: 'snow-angel', img: 'idea-snow-angel', title: 'Flour snow angel',
    need: 'A baking tray, a little flour, a whisk',
    how: 'Sprinkle flour on the tray (not the floor!), lay the elf down and wiggle its arms and legs. Leave the whisk beside it, as if it got carried away.',
  },
  {
    id: 'mailbox', img: 'idea-mailbox', title: 'Tiny North Pole mailbox',
    need: 'A small box, red paper or paint, a folded note',
    how: 'Wrap the box in red and cut a letter slot. The elf sits on top with a note: “Letters for Santa go here. I fly them north every night.”',
  },
  {
    id: 'scroll', img: 'idea-scroll', title: 'A message from Santa',
    need: 'Paper, ribbon',
    how: 'Write one kind thing your child did today, roll it up and tie it with ribbon. The elf holds it out for the morning.',
  },
  {
    id: 'photo', img: 'idea-photo', title: 'Postcard from the workshop',
    need: 'A printed North Pole Cam picture',
    how: 'Print one of your North Pole Cam pictures (from the cameras further up this page) and prop it in the elf’s arms, as if it brought back proof from Santa’s office.',
  },
  {
    id: 'reindeer-food', img: 'idea-reindeer-food', title: 'Reindeer snack trail',
    need: 'Oats, a carrot, a little flour',
    how: 'On Christmas Eve, lay a trail of oats from the door to a bowl with a carrot. In the morning, a bitten carrot and a floury hoof print say the reindeer came.',
  },
];

export function ScoutElfIdeas({ now, reducedMotion }: { now: number; reducedMotion: boolean }) {
  const day = new Date(now).getDate();
  const today = IDEAS[(day - 1 + IDEAS.length) % IDEAS.length];
  const [openId, setOpenId] = useState<string | null>(null);
  const others = IDEAS.filter((i) => i.id !== today.id);

  return (
    <section id="elf-ideas" aria-labelledby="elf-title" className="felt scroll-mt-20 rounded-3xl p-6 sm:p-9">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">For grown-ups, after bedtime</p>
          <h2 id="elf-title" className="font-display text-2xl font-bold text-white sm:text-3xl">Scout elf ideas</h2>
          <p className="mt-1 text-base text-emerald-50/80">Five-minute set-ups for your family&apos;s elf, done after bedtime.</p>
        </div>
      </div>

      <div className="mt-6 grid items-center gap-5 rounded-2xl bg-[#fdf3dc] p-5 text-[#3a1d0b] shadow-[0_12px_30px_rgba(0,0,0,0.4)] sm:grid-cols-[180px_1fr] sm:p-6">
        <motion.div
          animate={reducedMotion ? undefined : { y: [0, -6, 0], rotate: [-1.5, 1.5, -1.5] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="mx-auto"
        >
          <NextImage src={asset(`/img/${today.img}.webp`)} alt="" width={240} height={240} className="h-40 w-40 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)] sm:h-44 sm:w-44" />
        </motion.div>
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-[#b3122b]">Tonight&apos;s idea</p>
          <h3 className="mt-1 font-display text-2xl font-bold">{today.title}</h3>
          <p className="mt-2 text-base leading-relaxed text-[#4a2c12]">{today.how}</p>
          <p className="mt-3 text-sm text-[#1f6b3a]"><span className="font-semibold">You need:</span> {today.need}</p>
        </div>
      </div>

      <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-5">
        {others.map((idea) => {
          const open = openId === idea.id;
          return (
            <li key={idea.id} className={open ? 'sm:col-span-5' : undefined}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : idea.id)}
                className={`press group flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors sm:h-full sm:flex-col sm:justify-center sm:text-center ${open ? 'border-amber-200/60 bg-black/25' : 'border-white/15 bg-black/15 hover:border-white/35'}`}
              >
                <NextImage src={asset(`/img/${idea.img}.webp`)} alt="" width={96} height={96} className="h-16 w-16 shrink-0 object-contain transition-transform group-hover:-rotate-6 group-hover:scale-110" />
                <span className="min-w-0 flex-1 font-display text-lg font-bold leading-tight text-white sm:flex-none sm:text-base">{idea.title}</span>
                <span aria-hidden="true" className={`shrink-0 text-xl text-white/60 transition-transform sm:hidden ${open ? 'rotate-45' : ''}`}>+</span>
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="px-2 pb-1 pt-3">
                      <p className="text-base leading-relaxed text-slate-200">{idea.how}</p>
                      <p className="mt-2 text-sm text-emerald-200"><span className="font-semibold">You need:</span> {idea.need}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
