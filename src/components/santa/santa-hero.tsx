'use client';

/**
 * Opening scene: Santa's observatory at the North Pole, the team flying
 * across the sky, the countdown, and the two big buttons.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { motion } from 'framer-motion';
import { HOME, STOPS, TAKEOFF, type SantaState } from '@/lib/santa/route';
import { countdownParts, possessive } from './format';
import { BulbLights } from './bulb-lights';
import { useMode } from '@/lib/mode';

interface Props {
  now: number;
  ready: boolean;
  state: SantaState;
  name: string;
  practicing: boolean;
  bedtime: boolean;
  reducedMotion: boolean;
  onPractice: () => void;
  onTrack: () => void;
  onWrite: () => void;
}

const QUIET =
  'rounded-full px-3 py-2 text-base font-semibold text-sky-100 underline decoration-sky-100/40 underline-offset-4 hover:text-white disabled:opacity-70';

const PRIMARY =
  'press inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-[#D7263D] px-9 font-display text-xl font-bold text-white shadow-[0_12px_36px_-8px_rgba(215,38,61,0.9)] ring-4 ring-[#D7263D]/25 transition-colors hover:bg-[#c01f34] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:opacity-70 sm:text-2xl';

export function SantaHero({ now, ready, state, name, practicing, bedtime, reducedMotion, onPractice, onTrack, onWrite }: Props) {
  const cd = countdownParts(TAKEOFF - now);
  const where = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const live = state.phase === 'flying' && !practicing;
  const grown = useMode() === 'grown';

  let headline: string;
  let sub: string;
  if (practicing) {
    headline = 'Practice flight!';
    sub = 'Rudolph is leading the team around the whole world. Watch the globe below.';
  } else if (state.phase === 'preflight') {
    headline = name ? `${name}, Santa takes off soon!` : 'Santa takes off soon!';
    sub = 'The sleigh is packed and the reindeer are warming up!';
  } else if (state.phase === 'flying') {
    headline = 'Santa is flying right now!';
    sub = where ? `Last stop: ${where.name}, ${where.country}. Follow the sleigh on the globe below.` : 'The sleigh just left the North Pole, heading for the first midnight.';
  } else {
    headline = 'Santa is home safe!';
    sub = now < HOME + 86_400_000 * 2 ? 'Every gift is delivered and the reindeer are fast asleep. Merry Christmas!' : 'See you next Christmas Eve. Watch the replay any time.';
  }

  return (
    <section className="relative isolate overflow-hidden bg-[#060B16]" aria-labelledby="santa-title">
      <NextImage
        src={asset('/img/hero-workshop.webp')}
        alt="Santa outside his snowy observatory at the North Pole, looking up at the aurora, with reindeer resting beside the sleigh"
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[50%_70%]"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#060B16]/85 via-[#060B16]/25 to-[#060B16]" />

      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-[30%] -z-10 w-[min(62vw,560px)] sm:top-[34%]"
          initial={{ x: '-70vw', y: 30, rotate: -4 }}
          animate={{ x: ['-70vw', '120vw'], y: [40, -30, 10], rotate: [-4, -8, -2] }}
          transition={{ duration: 16, repeat: Infinity, repeatDelay: 5, ease: 'linear' }}
        >
          <NextImage src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} className="h-auto w-full drop-shadow-[0_0_24px_rgba(255,198,26,0.35)]" />
        </motion.div>
      )}

      <BulbLights className="absolute inset-x-0 top-0 z-10" swags={5} sag={22} />

      <div className="container relative mx-auto px-4 pb-14 pt-20 text-center sm:pb-20 sm:pt-24 lg:pb-28">
        {/* Soft dark pool behind the words so they read over the painting. */}
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[85%] w-[min(100%,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(6,11,22,0.78)_0%,rgba(6,11,22,0.55)_45%,rgba(6,11,22,0)_72%)]" />
        <p className="font-display text-sm font-semibold tracking-wide text-amber-300">
          <span className="hidden sm:inline">{live ? 'Christmas Eve 2026 · ' : state.phase === 'home' ? 'Christmas 2026 · ' : 'Christmas Eve 2026 · '}</span>{live ? 'Live from the sleigh' : state.phase === 'home' ? 'Back at the North Pole' : 'Countdown from the North Pole'}
        </p>
        <h1 id="santa-title" className="mx-auto mt-3 max-w-3xl font-display text-5xl font-bold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] sm:text-6xl lg:text-7xl">
          Sleigh Watch
        </h1>
        <p className="mx-auto mt-4 max-w-2xl font-display text-2xl font-semibold text-amber-200 sm:text-3xl" aria-live="polite">
          {headline}
        </p>
        <p className="mx-auto mt-3 max-w-xl text-balance text-base font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] sm:text-lg">{sub}</p>

        {bedtime && name && !practicing && (
          <div role="status" className="mx-auto mt-6 max-w-md rounded-2xl border border-amber-300/40 bg-[#0b1a3a]/85 px-5 py-4 text-amber-50 backdrop-blur">
            <p className="font-display text-xl font-bold">It&apos;s bedtime, {name}!</p>
            <p className="mt-1 text-sm text-amber-100/85">Santa only stops at houses where everyone is fast asleep. Rudolph will keep watch.</p>
          </div>
        )}

        {state.phase === 'preflight' && !practicing && (
          <div className="mx-auto mt-8 flex max-w-lg justify-center gap-2 sm:gap-4" aria-label={`Takeoff in ${cd.days} days, ${cd.hours} hours, ${cd.minutes} minutes`}>
            {([['days', cd.days], ['hours', cd.hours], ['min', cd.minutes], ['sec', cd.seconds]] as const).map(([label, v]) => (
              <div key={label} className="min-w-[4.2rem] rounded-2xl border border-white/15 bg-[#0b1a3a]/80 px-3 py-3 backdrop-blur sm:min-w-[5.5rem] sm:py-4">
                <div className="font-display text-3xl font-bold tabular-nums text-white sm:text-5xl" aria-hidden="true">{ready ? String(v).padStart(2, '0') : '--'}</div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-sky-200" aria-hidden="true">{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* One obvious thing to press: on the night it is "Find Santa"; before
            it, writing to Santa. Everything else is a quiet link. */}
        <div className="mt-8 flex flex-col items-center justify-center gap-3">
          {live ? (
            <button type="button" onClick={onTrack} className={PRIMARY}>
              Find Santa now
            </button>
          ) : (
            <button type="button" onClick={onWrite} className={PRIMARY}>
              <span aria-hidden="true">✉</span> Write a letter to Santa
            </button>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            {!live && (
              <button type="button" onClick={onPractice} disabled={practicing} className={QUIET}>
                {practicing ? 'Practice flight running…' : state.phase === 'home' ? 'Replay the whole night' : 'Watch a practice flight'}
              </button>
            )}
            {!live && <span aria-hidden="true" className="text-sky-100/50">·</span>}
            <button type="button" onClick={live ? onWrite : onTrack} className={QUIET}>
              {live ? 'Write to Santa' : 'Spin the globe'}
            </button>
          </div>
        </div>
        {grown && name && state.phase === 'preflight' && !practicing && (
          <p className="mt-4 text-sm text-sky-100/80">{possessive(name)} Sleigh Spotter badge is ready below.</p>
        )}
      </div>
    </section>
  );
}
