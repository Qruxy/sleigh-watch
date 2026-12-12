'use client';

/**
 * Sleigh Watch: the whole experience on one page.
 * Everything runs in the browser; the server only sends the page.
 */
import './santa.css';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'framer-motion';
import { santaAt, STOPS, TAKEOFF } from '@/lib/santa/route';
import { useSantaClock } from './use-santa-clock';
import { placeFor, useSpotter } from './use-spotter';
import { SantaHero } from './santa-hero';
import { SantaStatus } from './santa-status';
import { ReindeerRadio } from './reindeer-radio';
import { SpotterCard } from './spotter-card';
import { ReindeerTeam } from './reindeer-team';
import { TonightPlan } from './tonight-plan';
import { GrownUps } from './grown-ups';
import { BulbLights } from './bulb-lights';
import { useMode } from '@/lib/mode';
import { ScoutElfIdeas } from './scout-elf-ideas';
import { AdventDoors } from './advent-doors';
import { Snowfall } from './snowfall';
import { NorthPoleCam } from '@/components/cam/north-pole-cam';
import { LetterWall } from '@/components/wall/letter-wall';
import { SantaMailroom } from '@/components/letters/santa-mailroom';

const SantaGlobe = dynamic(() => import('./santa-globe'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-sky-200/80">Warming up the globe…</div>,
});

/** "USA" reads as "the USA" in a sentence; most countries need no "the". */
function countryName(region: string): string {
  const c = region.split(', ').pop() ?? region;
  return /^(USA|United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Czech|Dominican|Central African|Democratic|Republic|Falkland|Faroe)|Islands$/.test(c) ? `the ${c}` : c;
}

export function SantaPage() {
  const clock = useSantaClock();
  const { spotter, loaded, save, forget } = useSpotter();
  // The server cannot know the visitor's motion setting, so treat motion as on
  // until mounted; otherwise the first client render differs from the HTML.
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reducedMotion = mounted && !!prefersReduced;
  const [follow, setFollow] = useState(true);
  // The first wish from the letter written here, to offer for the Letter Wall.
  const [firstWish, setFirstWish] = useState('');
  useEffect(() => {
    const read = () => {
      try {
        const l = JSON.parse(localStorage.getItem('sleighwatch-letter-v1') ?? 'null') as { wishes?: string[] } | null;
        setFirstWish((l?.wishes ?? []).map((w) => w.trim()).find(Boolean)?.slice(0, 40) ?? '');
      } catch { /* unreadable storage: no wish to offer */ }
    };
    read();
    window.addEventListener('sleighwatch-letter', read);
    return () => window.removeEventListener('sleighwatch-letter', read);
  }, []);
  const [flyHome, setFlyHome] = useState(0);
  const globeRef = useRef<HTMLDivElement>(null);

  const state = useMemo(() => santaAt(clock.now), [clock.now]);
  // What Santa calls out when a child taps the sleigh on the globe.
  const kid = loaded && spotter.name ? spotter.name : '';
  const sayings = useMemo(
    () => [
      'Ho ho ho!',
      kid ? `Hello, ${kid}!` : 'Hello down there!',
      kid ? `Is ${kid} asleep yet?` : 'Are you asleep yet?',
      'Light the way, Rudolph!',
      'Merry Christmas!',
      'Keep looking up!',
    ],
    [kid],
  );
  const place = useMemo(() => placeFor(spotter), [spotter]);
  const homeStopId = place.via?.id ?? null;
  const home = useMemo(() => ({ lat: place.lat, lon: place.lon, label: place.source === 'device' ? 'Home' : place.label }), [place]);
  const region = spotter.home ? spotter.home.region : place.via?.country ?? '';
  const live = clock.ready && !clock.practicing && state.phase !== 'preflight';

  // Bedtime: from 7:30 PM local on Christmas Eve until 6 AM, at the family's place.
  const bedtime = !clock.practicing && clock.now > place.arrival - 4.5 * 3600_000 && clock.now < place.arrival + 6 * 3600_000;

  // From Christmas Eve morning (local) the bedtime plan matters most; before that, the child's own things come first.
  const eveFirst = live || (clock.ready && !clock.practicing && new Date(clock.now).getMonth() === 11 && new Date(clock.now).getDate() >= 24);
  const grown = useMode() === 'grown';
  const tonightBlock = grown && (
      <div className="container mx-auto mt-14 px-4">
        {loaded ? (
          <TonightPlan
            name={spotter.name}
            place={place}
            region={region}
            now={clock.now}
            live={live}
            state={state}
            onPickHome={(h) => save({ home: h })}
          />
        ) : (
          <div className="min-h-[420px] rounded-3xl border border-white/10 bg-card/60" />
        )}
      </div>
  );

  const scrollToGlobe = useCallback(() => {
    globeRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, [reducedMotion]);

  const scrollToWrite = useCallback(() => {
    document.getElementById('write')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, [reducedMotion]);

  const practice = useCallback(() => {
    setFollow(true);
    clock.startPractice();
    scrollToGlobe();
  }, [clock, scrollToGlobe]);

  // Re-follow automatically when a practice flight starts or ends.
  useEffect(() => { setFollow(true); }, [clock.practicing]);

  return (
    <MotionConfig reducedMotion="user">
    <div id="top" className="santa-page min-h-screen bg-[#060B16] pb-20">
      {mounted && !reducedMotion && <Snowfall />}
      <SantaHero
        now={clock.now}
        ready={clock.ready}
        state={state}
        name={loaded ? spotter.name : ''}
        practicing={clock.practicing}
        bedtime={bedtime}
        reducedMotion={reducedMotion}
        onPractice={practice}
        onTrack={scrollToGlobe}
        onWrite={scrollToWrite}
      />

      <section id="track" ref={globeRef} aria-label="Live map" className="scroll-mt-16">
        <div className="relative w-full sm:h-[74vh]">
          <div className="relative h-[58vh] min-h-[380px] sm:absolute sm:inset-0 sm:h-auto">
          <SantaGlobe
            sayings={sayings}
            state={state}
            now={clock.now}
            follow={follow}
            onUserMove={() => setFollow(false)}
            home={loaded ? home : null}
            flyHomeSignal={flyHome}
            fast={clock.practicing}
            running={clock.running}
            reducedMotion={reducedMotion}
          />
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              {live && state.phase === 'flying' && state.lastIndex >= 0 && (
                <p className="rounded-full bg-[#081329]/85 px-5 py-2 text-center font-display text-xl font-bold text-white shadow-lg backdrop-blur sm:text-2xl" aria-live="polite">
                  Santa is over <span className="text-amber-200">{countryName(STOPS[state.lastIndex].country)}</span>!
                </p>
              )}
              {!follow && (
                <button type="button" onClick={() => setFollow(true)} className="press min-h-[44px] rounded-full bg-[#D7263D] px-5 text-sm font-bold text-white shadow-lg hover:bg-[#c01f34]">
                  Follow Santa
                </button>
              )}
              {clock.practicing && (
                <>
                  <span className="rounded-full bg-[#081329]/85 px-4 py-2 text-sm font-semibold text-amber-200 backdrop-blur">
                    Practice flight · {Math.round(clock.practiceProgress * 100)}%
                  </span>
                  <button type="button" onClick={clock.stopPractice} className="press min-h-[44px] rounded-full border border-white/20 bg-[#081329]/85 px-4 text-sm font-semibold text-white backdrop-blur">
                    Stop
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="relative px-3 pb-3 pt-2 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-gradient-to-t sm:from-[#060B16] sm:via-[#060B16]/70 sm:to-transparent sm:px-6 sm:pb-5 sm:pt-10">
            <div className="container mx-auto">
              {/* Times are in the viewer's own zone, so this renders only once the browser clock runs. */}
              {clock.ready ? <SantaStatus state={state} now={clock.now} practicing={clock.practicing} home={loaded ? { label: place.source === 'device' ? 'your house' : place.label, arrival: place.arrival, tz: place.timeZone } : null} /> : <div className="h-[132px] lg:h-[70px]" />}
            </div>
          </div>
        </div>
      </section>

      {/* In December the calendar is the daily reason to visit; on the night itself the plan comes first. */}
      <BulbLights className="mt-6" swags={5} />

      {clock.ready && !live && (
        <div className="container mx-auto mt-6 px-4">
          {/* Real time only: a practice flight or a test clock must not open tomorrow's doors. */}
          <AdventDoors now={clock.practicing ? Date.now() : clock.now} name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />
        </div>
      )}

      {eveFirst && tonightBlock}

      <BulbLights className="mt-12" swags={4} playable={false} />
      <div className="container mx-auto mt-6 px-4">
        <SantaMailroom
          name={loaded ? spotter.name : ''}
          town={place.source === 'device' ? '' : place.label}
          lat={place.lat}
          lon={place.lon}
          reducedMotion={reducedMotion}
          onName={(n) => { if (!spotter.name) save({ name: n }); }}
        />
      </div>

      <BulbLights className="mt-12" swags={4} playable={false} />
      <div className="container mx-auto mt-6 px-4">
        <NorthPoleCam name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />
      </div>

      {!eveFirst && tonightBlock}

      {grown && process.env.NEXT_PUBLIC_WALL_URL && (
        <div className="container mx-auto mt-14 px-4">
          <LetterWall name={loaded ? spotter.name : ''} home={spotter.home} firstWish={firstWish} reducedMotion={reducedMotion} />
        </div>
      )}

      <BulbLights className="mt-12" swags={4} playable={false} />
      <div id="spotter" className={`container mx-auto mt-6 grid scroll-mt-20 gap-6 px-4 ${grown ? 'lg:grid-cols-2 lg:items-start' : 'max-w-3xl'}`}>
        {!grown ? null : loaded ? (
          <SpotterCard
            key={spotter.name ? 'set' : 'new'}
            spotter={spotter}
            place={place}
            onSave={save}
            onForget={forget}
            onFlyHome={() => { setFollow(false); setFlyHome((n) => n + 1); scrollToGlobe(); }}
          />
        ) : (
          <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />
        )}
        {clock.ready ? <ReindeerRadio state={state} name={loaded ? spotter.name : ''} homeStopId={spotter.name ? homeStopId : null} wish={firstWish} reducedMotion={reducedMotion} /> : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
      </div>

      <div className="container mx-auto mt-14 space-y-14 px-4">
        <ReindeerTeam state={clock.ready ? state : santaAt(TAKEOFF - 1)} reducedMotion={reducedMotion} />
        {/* Picked by the visitor's own date, so it waits for the browser clock (no hydration mismatch). */}
        {grown && (clock.ready ? <ScoutElfIdeas now={clock.now} reducedMotion={reducedMotion} /> : <div className="felt min-h-[420px] rounded-3xl" />)}
        {grown && <GrownUps />}
      </div>
    </div>
    </MotionConfig>
  );
}
