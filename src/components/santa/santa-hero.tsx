'use client';

/**
 * Opening scene: Santa's observatory at the North Pole, the team flying
 * across the sky, the countdown, and the two big buttons.
 */
import { SparkleIcon } from '@/components/icons';
import NextImage from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { AnimatePresence, motion } from 'framer-motion';
import { HOME, STOPS, TAKEOFF, type SantaState } from '@/lib/santa/route';
import { possessive } from './format';
import { BulbLights } from './bulb-lights';
import { useMode } from '@/lib/mode';
import { Countdown } from './countdown';
import { SPARKLE_HINT, WorkshopScene } from './workshop-scene';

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

/** Where the painting is anchored: the big hero, and the phone's workshop window. Constants, so the scene never re-measures on a clock tick. */
const HERO_POS: [number, number] = [0.5, 0.7];
const WINDOW_POS: [number, number] = [0.5, 0.8];

/** A big picture button for small fingers: a round picture over a short word. */
function Tile({ onClick, label, pic, disabled }: { onClick: () => void; label: string; pic: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="hero-tile press group flex w-[96px] flex-col items-center gap-1.5 rounded-3xl pb-1 pt-1 text-center disabled:opacity-70 sm:w-[132px]">
      <span className="hero-tile-pic grid h-16 w-16 place-items-center rounded-full sm:h-[72px] sm:w-[72px]">{pic}</span>
      <span className="text-balance font-display text-[15px] font-bold leading-tight text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.9)] sm:whitespace-nowrap sm:text-base">{label}</span>
    </button>
  );
}

/** A round painted picture for a tile (from the gold and enamel icon set). */
function TilePic({ src }: { src: string }) {
  return <NextImage src={asset(src)} alt="" width={80} height={80} className="h-12 w-12 object-contain sm:h-14 sm:w-14" />;
}

const PRIMARY =
  'press inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-[#D7263D] px-9 font-display text-xl font-bold text-white shadow-[0_12px_36px_-8px_rgba(215,38,61,0.9)] ring-4 ring-[#D7263D]/25 transition-colors hover:bg-[#c01f34] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 disabled:opacity-70 sm:text-2xl';

export function SantaHero({ now, ready, state, name, practicing, bedtime, reducedMotion, onPractice, onTrack, onWrite }: Props) {
  const where = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const live = state.phase === 'flying' && !practicing;
  const grown = useMode() === 'grown';
  const words = useRef<HTMLDivElement>(null);
  // Wide screens hide the sparkles in the big picture; phones get a picture window under the buttons.
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const avoid = useCallback(() => Array.from(words.current?.querySelectorAll<HTMLElement>('[data-solid]') ?? []), []);
  const [swoop, setSwoop] = useState(0);
  const celebrate = useCallback(() => setSwoop((n) => n + 1), []);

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
    <>
    <section className="relative isolate overflow-hidden bg-[#060B16]" aria-labelledby="santa-title">
      <div className="absolute inset-0 -z-20">
        <WorkshopScene
          className="h-full w-full"
          pos={HERO_POS}
          avoid={avoid}
          name={name}
          reducedMotion={reducedMotion}
          game={wide === true}
          onFoundAll={celebrate}
          priority
          alt="Santa's snowy workshop at the North Pole under the aurora, with the sleigh packed with toys and Rudolph resting in the snow"
        />
      </div>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#060B16]/85 via-[#060B16]/20 to-[#060B16]/90" />

      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-[9%] -z-10 w-[min(40vw,300px)] sm:top-[7%]"
          initial={{ x: '-70vw', y: 30, rotate: -4 }}
          animate={{ x: ['-70vw', '120vw'], y: [30, -10, 20], rotate: [-4, -8, -2] }}
          transition={{ duration: 16, repeat: Infinity, repeatDelay: 5, ease: 'linear' }}
        >
          <NextImage src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} className="h-auto w-full drop-shadow-[0_0_24px_rgba(255,198,26,0.35)]" />
        </motion.div>
      )}

      <AnimatePresence>
        {swoop > 0 && (
          <motion.div
            key={swoop}
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-[22%] z-50 flex w-[min(80vw,640px)] flex-col items-center"
            initial={{ x: '-90vw', y: 60, rotate: -6, opacity: 1 }}
            animate={reducedMotion ? { x: '20vw', y: 0, rotate: 0 } : { x: ['-90vw', '30vw', '130vw'], y: [60, -10, -80], rotate: [-6, -10, -14] }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 4.2, ease: 'easeInOut' }}
            onAnimationComplete={() => window.setTimeout(() => setSwoop(0), reducedMotion ? 2500 : 0)}
          >
            <span className="mb-2 rounded-full bg-[#fff8e1] px-5 py-2 font-display text-xl font-bold text-[#8b1426] shadow-xl">Star Finder! Thank you{name ? `, ${name}` : ''}!</span>
            <NextImage src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} className="h-auto w-full drop-shadow-[0_0_30px_rgba(255,214,92,0.8)]" />
          </motion.div>
        )}
      </AnimatePresence>

      <BulbLights className="absolute inset-x-0 top-0 z-10" swags={5} sag={22} />

      <div ref={words} className="pointer-events-none container relative mx-auto px-4 pb-10 pt-20 text-center sm:pb-20 sm:pt-20 lg:pb-24">
        {/* Soft dark pool behind the words so they read over the painting. */}
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[85%] w-[min(100%,760px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(6,11,22,0.78)_0%,rgba(6,11,22,0.55)_45%,rgba(6,11,22,0)_72%)]" />
        <p data-solid className="mx-auto w-fit font-display text-sm font-semibold tracking-wide text-amber-300">
          <span className="hidden sm:inline">{live ? 'Christmas Eve 2026 · ' : state.phase === 'home' ? 'Christmas 2026 · ' : 'Christmas Eve 2026 · '}</span>{live ? 'Live from the sleigh' : state.phase === 'home' ? 'Back at the North Pole' : 'Countdown from the North Pole'}
        </p>
        <h1 id="santa-title" data-solid className="mx-auto mt-3 w-fit max-w-3xl font-display text-[3.4rem] font-bold leading-[0.95] tracking-tight text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.7)] sm:text-7xl lg:text-8xl">
          Sleigh <span className="text-amber-200">Watch</span>
        </h1>
        <p data-solid className="mx-auto mt-4 w-fit max-w-2xl font-display text-2xl font-semibold text-amber-100 sm:text-3xl" aria-live="polite">
          {headline}
        </p>
        <p data-solid className="mx-auto mt-2 w-fit max-w-xl text-balance text-base font-medium text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] sm:text-lg">{sub}</p>

        {bedtime && name && !practicing && (
          <div data-solid role="status" className="mx-auto mt-6 max-w-md rounded-2xl border border-amber-300/40 bg-[#0b1a3a]/85 px-5 py-4 text-amber-50 backdrop-blur">
            <p className="font-display text-xl font-bold">It&apos;s bedtime, {name}!</p>
            <p className="mt-1 text-sm text-amber-100/85">Santa only stops at houses where everyone is fast asleep. Rudolph will keep watch.</p>
          </div>
        )}

        {state.phase === 'preflight' && !practicing && (
          <div data-solid className="mx-auto w-fit">
            <Countdown now={now} to={TAKEOFF} ready={ready} name={name} />
          </div>
        )}

        {/* One obvious thing to press: on the night it is "Find Santa"; before
            it, writing to Santa. Everything else is a quiet link. */}
        <div data-solid className="pointer-events-auto mx-auto mt-7 flex w-fit flex-col items-center justify-center gap-3">
          {live ? (
            <button type="button" onClick={onTrack} className={PRIMARY}>
              <span aria-hidden="true" className="cam-rec h-3 w-3 rounded-full bg-white" /> Find Santa now
            </button>
          ) : (
            <button type="button" onClick={onWrite} className={PRIMARY}>
              <span aria-hidden="true">✉</span> Write a letter to Santa
            </button>
          )}
          <div className="mt-1 flex flex-wrap items-start justify-center gap-x-4 gap-y-3 sm:gap-5">
            {!live && (
              <Tile
                onClick={onPractice}
                disabled={practicing}
                label={practicing ? 'Flying…' : state.phase === 'home' ? 'Replay the night' : 'Practice flight'}
                pic={<NextImage src={asset('/img/sleigh-marker-160.webp')} alt="" width={80} height={80} className="h-11 w-11 object-contain sm:h-12 sm:w-12" />}
              />
            )}
            <Tile onClick={onTrack} label={live ? 'Find Santa' : 'Spin the globe'} pic={<TilePic src="/img/icon-globe-160.webp" />} />
            {live ? (
              <Tile onClick={onWrite} label="Write to Santa" pic={<NextImage src={asset('/img/icon-letter.webp')} alt="" width={80} height={80} className="h-11 w-11 object-contain" />} />
            ) : (
              <Tile
                onClick={() => {
                  if (wide) window.dispatchEvent(new Event(SPARKLE_HINT));
                  else document.getElementById('workshop-window')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
                }}
                label="Find sparkles"
                pic={<TilePic src="/img/icon-sparkles-160.webp" />}
              />
            )}
          </div>
        </div>
        {grown && name && state.phase === 'preflight' && !practicing && (
          <p className="mt-4 text-sm text-sky-100/80">{possessive(name)} Sleigh Spotter badge is ready in the Christmas Eve room.</p>
        )}
      </div>
    </section>
    {wide === false && (
      <div id="workshop-window" className="relative scroll-mt-20">
        <p className="relative z-[1] -mb-1 px-4 pt-4 text-center font-display text-lg font-bold text-amber-100">Peek into the workshop <SparkleIcon className="inline h-5 w-5 text-amber-300" /></p>
        <WorkshopScene
          className="mt-2 h-[78vw] max-h-[420px] w-full"
          pos={WINDOW_POS}
          name={name}
          reducedMotion={reducedMotion}
          game
          onFoundAll={celebrate}
        />
      </div>
    )}
    </>
  );
}
