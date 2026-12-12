'use client';

/**
 * Advent doors: one to open each December morning. Today's door glows,
 * earlier ones can be opened again, later ones stay shut (and say how many
 * sleeps to wait). Opened doors are remembered on this device only.
 */
import { award } from '@/lib/postmarks';
import NextImage from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { asset } from '@/lib/asset';
import { DOORS, type Door } from '@/lib/santa/advent';
import { ReadAloud } from '@/components/read-aloud';

const FACES = ['bg-[#b3122b]', 'bg-[#1f6b3a]', 'bg-[#c98a12]', 'bg-[#1d3f8a]'];
const KIND: Record<Door['kind'], string> = { job: 'Today\'s job', joke: 'A joke', secret: 'A North Pole secret' };

/** The day of December in the viewer's own calendar: 0 before December, 25+ after Christmas Eve. */
function decemberDay(now: number): number {
  const d = new Date(now);
  if (d.getMonth() !== 11) return d.getMonth() < 11 ? 0 : 31;
  return d.getDate();
}

export function AdventDoors({ now, name, reducedMotion }: { now: number; name: string; reducedMotion: boolean }) {
  const today = decemberDay(now);
  const [opened, setOpened] = useState<number[]>([]);
  const [shown, setShown] = useState<number | null>(null);
  const [nudge, setNudge] = useState<{ day: number; text: string } | null>(null);
  const [punch, setPunch] = useState(false);

  const key = `sleighwatch-advent-${new Date(now).getFullYear()}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
      // Only doors whose day has come can be open (a changed clock cannot spoil the rest).
      setOpened(Array.isArray(saved) ? saved.filter((d) => Number.isInteger(d) && d >= 1 && d <= Math.min(today, 24)) : []);
    } catch { /* fresh calendar */ }
  }, [key, today]);

  const door = useMemo(() => DOORS.find((d) => d.day === shown) ?? null, [shown]);
  if (today < 1) return null;

  const open = (day: number) => {
    if (day > today) {
      const sleeps = day - today;
      setNudge({ day, text: `Not yet! ${sleeps} more ${sleeps === 1 ? 'sleep' : 'sleeps'}.` });
      window.setTimeout(() => setNudge((n) => (n?.day === day ? null : n)), 1800);
      return;
    }
    setPunch(false);
    setShown(day);
    award('advent');
    if (!opened.includes(day)) {
      const next = [...opened, day];
      setOpened(next);
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked: the door still opens */ }
    }
  };

  const todayDoor = Math.min(today, 24);
  const fresh = today <= 24 && !opened.includes(today);

  return (
    <section id="advent" aria-labelledby="advent-title" className="advent-board relative scroll-mt-20 overflow-hidden rounded-3xl p-5 pt-10 sm:p-8 sm:pt-11">
      <div className="relative flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">The North Pole calendar</p>
          <h2 id="advent-title" className="font-display text-3xl font-bold text-white sm:text-4xl">
            {today <= 24 ? (fresh ? `Door ${today} is ready${name ? `, ${name}` : ''}!` : `Come back tomorrow for door ${Math.min(today + 1, 24)}`) : 'Every door is open. Merry Christmas!'}
          </h2>
        </div>
        {today <= 24 && fresh && (
          <button type="button" onClick={() => open(today)} className="press min-h-[48px] rounded-full bg-amber-300 px-5 font-bold text-[#1b1300] hover:bg-amber-200">
            Open today&apos;s door
          </button>
        )}
      </div>

      <ol className="relative mt-6 grid grid-cols-6 gap-2 sm:gap-3 lg:grid-cols-12" aria-label="Advent doors, December 1 to 24">
        {DOORS.map((d) => {
          const isOpen = opened.includes(d.day);
          const isToday = d.day === todayDoor && today <= 24;
          const locked = d.day > today;
          return (
            <li key={d.day} className="relative [perspective:600px]">
              <button
                type="button"
                onClick={() => open(d.day)}
                aria-label={locked ? `Door ${d.day}, opens on December ${d.day}` : `Door ${d.day}${isOpen ? ', opened' : ''}`}
                className={`advent-door group relative block aspect-square w-full rounded-xl ${isToday && !isOpen ? 'advent-today' : ''}`}
              >
                {/* Behind the door: the picture peeks out once it is open. */}
                <span className="absolute inset-0 overflow-hidden rounded-xl bg-[#1b0f07] shadow-[inset_0_4px_10px_rgba(0,0,0,0.6)]">
                  {isOpen && <NextImage src={asset(`/img/${d.img}.webp`)} alt="" width={120} height={120} className="h-full w-full object-contain p-1.5" />}
                </span>
                <motion.span
                  className={`absolute inset-0 flex origin-left items-center justify-center overflow-hidden rounded-xl border-2 border-white/20 ${FACES[d.day % 4]} shadow-[0_6px_14px_rgba(0,0,0,0.4)] [backface-visibility:hidden] ${locked ? 'saturate-[0.55] brightness-90' : ''}`}
                  animate={{ rotateY: isOpen ? -105 : 0 }}
                  transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 14 }}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  <span className="advent-face pointer-events-none absolute inset-0" />
                  {/* A ribbon both ways, like a little present, with the day on a gift tag. */}
                  <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-[14%] -translate-x-1/2 bg-white/35" />
                  <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-[14%] -translate-y-1/2 bg-white/35" />
                  <span className="relative flex h-[58%] w-[58%] items-center justify-center rounded-full bg-[#fdf3dc] font-display text-base font-bold text-[#3a1d0b] shadow-[0_2px_4px_rgba(0,0,0,0.35)] sm:text-xl">{d.day}</span>
                  {locked && <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.28),transparent_45%)]" />}
                </motion.span>
              </button>
              <AnimatePresence>
                {nudge?.day === d.day && (
                  <motion.span
                    role="status"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute -top-9 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-bold text-[#3a1d0b] shadow-lg"
                  >
                    {nudge.text}
                  </motion.span>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      <AnimatePresence mode="wait">
        {door && (
          <motion.div
            key={door.day}
            initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 18 }}
            className="relative mt-6 flex flex-col items-center gap-4 rounded-2xl bg-[#fdf3dc] p-5 text-[#3a1d0b] shadow-[0_10px_30px_rgba(0,0,0,0.45)] sm:flex-row sm:p-6"
            aria-live="polite"
          >
            <NextImage src={asset(`/img/${door.img}.webp`)} alt="" width={160} height={160} className="h-28 w-28 shrink-0 object-contain sm:h-32 sm:w-32" />
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b3122b]">Door {door.day} · {KIND[door.kind]} from {door.who}</p>
              <p className="mt-2 font-hand text-2xl leading-snug sm:text-[28px]">{door.text}</p>
              <ReadAloud lines={[{ who: door.who === 'Santa' ? 'santa' : door.who === 'The elves' ? 'elf' : 'reindeer', text: door.text }, ...(door.answer && punch ? [{ who: (door.who === 'Santa' ? 'santa' : door.who === 'The elves' ? 'elf' : 'reindeer') as 'santa' | 'elf' | 'reindeer', text: door.answer }] : [])]} className="mt-2 bg-[#3a1d0b]/10 text-[#3a1d0b] hover:bg-[#3a1d0b]/15" />
              {door.answer && (
                punch ? (
                  <motion.p initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-2 font-display text-2xl font-bold text-[#1f6b3a]">
                    {door.answer}
                  </motion.p>
                ) : (
                  <button type="button" onClick={() => setPunch(true)} className="press mt-3 min-h-[44px] rounded-full bg-[#1f6b3a] px-5 font-bold text-white hover:bg-[#185a30]">
                    Tell me!
                  </button>
                )
              )}
            </div>
            <button type="button" onClick={() => setShown(null)} className="absolute right-3 top-3 h-9 w-9 rounded-full text-xl text-[#3a1d0b]/60 hover:bg-black/5" aria-label="Close the door">×</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
