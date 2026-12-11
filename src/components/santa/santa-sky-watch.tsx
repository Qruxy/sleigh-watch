'use client';

/**
 * Sleigh Watch: the whole experience on one page.
 * Everything runs in the browser; the server only sends the page.
 */
import './santa.css';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'framer-motion';
import { santaAt, nearestStop, TAKEOFF } from '@/lib/santa/route';
import { useSantaClock } from './use-santa-clock';
import { placeFor, useSpotter } from './use-spotter';
import { SantaHero } from './santa-hero';
import { SantaStatus } from './santa-status';
import { ReindeerRadio } from './reindeer-radio';
import { SpotterCard } from './spotter-card';
import { ReindeerTeam } from './reindeer-team';
import { LookUpTonight } from './look-up-tonight';
import { GrownUps } from './grown-ups';
import { SantaMailroom } from '@/components/letters/santa-mailroom';

const SantaGlobe = dynamic(() => import('./santa-globe'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-sky-200/80">Warming up the globe…</div>,
});

export function SantaSkyWatch() {
  const clock = useSantaClock();
  const { spotter, loaded, save, forget } = useSpotter();
  // The server cannot know the visitor's motion setting, so treat motion as on
  // until mounted; otherwise the first client render differs from the HTML.
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reducedMotion = mounted && !!prefersReduced;
  const [follow, setFollow] = useState(true);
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
  const homeStopId = useMemo(() => nearestStop(place.lat, place.lon).id, [place.lat, place.lon]);
  const home = useMemo(() => ({ lat: place.lat, lon: place.lon, label: place.fromDevice ? 'Home' : place.label }), [place]);

  // Bedtime: from 7:30 PM local on Christmas Eve until 6 AM, at the family's place.
  const bedtime = !clock.practicing && clock.now > place.arrival - 4.5 * 3600_000 && clock.now < place.arrival + 6 * 3600_000;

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
        <div className="relative h-[68vh] min-h-[420px] w-full sm:h-[74vh]">
          <SantaGlobe
            sayings={sayings}
            state={state}
            now={clock.now}
            follow={follow}
            onUserMove={() => setFollow(false)}
            home={loaded ? home : null}
            flyHomeSignal={flyHome}
            fast={clock.practicing}
            reducedMotion={reducedMotion}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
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
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060B16] via-[#060B16]/70 to-transparent px-3 pb-3 pt-10 sm:px-6 sm:pb-5">
            <div className="container mx-auto">
              {/* Times are in the viewer's own zone, so this renders only once the browser clock runs. */}
              {clock.ready ? <SantaStatus state={state} now={clock.now} practicing={clock.practicing} /> : <div className="h-[132px] lg:h-[70px]" />}
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto mt-10 px-4">
        <SantaMailroom
          name={loaded ? spotter.name : ''}
          town={place.fromDevice ? '' : place.label}
          lat={place.lat}
          lon={place.lon}
          reducedMotion={reducedMotion}
          onName={(n) => { if (!spotter.name) save({ name: n }); }}
        />
      </div>

      <div id="spotter" className="container mx-auto mt-14 grid scroll-mt-20 gap-6 px-4 lg:grid-cols-2">
        {loaded ? (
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
        {clock.ready ? <ReindeerRadio state={state} name={loaded ? spotter.name : ''} homeStopId={spotter.name ? homeStopId : null} reducedMotion={reducedMotion} /> : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
      </div>

      <div className="container mx-auto mt-6 space-y-6 px-4">
        <LookUpTonight place={place} name={loaded ? spotter.name : ''} />
        <ReindeerTeam state={clock.ready ? state : santaAt(TAKEOFF - 1)} reducedMotion={reducedMotion} />
        <GrownUps />
      </div>
    </div>
    </MotionConfig>
  );
}
