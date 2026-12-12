'use client';

/**
 * Sleigh Watch: the whole experience on one page.
 * Everything runs in the browser; the server only sends the page.
 */
import { WaveIcon } from '@/components/icons';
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
import { AnimatePresence, motion } from 'framer-motion';
import { Village, type Room } from './village';
import { PostmarkBook, PostmarkToast } from './postmark-book';
import { RideAlong } from './ride-along';
import { goTo } from '@/lib/goto';
import { award } from '@/lib/postmarks';
import { play } from '@/lib/sound';
import { shortIn, timeIn } from './format';
import { sleepsLeft } from './countdown';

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
  const flyingLive = live && state.phase === 'flying';
  const here = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const homeLabel = place.source === 'device' ? 'your house' : place.label;

  // Bedtime: from 7:30 PM local on Christmas Eve until 6 AM, at the family's place.
  const bedtime = !clock.practicing && clock.now > place.arrival - 4.5 * 3600_000 && clock.now < place.arrival + 6 * 3600_000;

  // From Christmas Eve morning (local) the bedtime plan matters most; before that, the child's own things come first.
  const eveFirst = live || (clock.ready && !clock.practicing && new Date(clock.now).getMonth() === 11 && new Date(clock.now).getDate() >= 24);
  const grown = useMode() === 'grown';

  // Scroll after the click's re-render has laid out (a practice flight reshapes the hero), then make
  // sure it arrived: a smooth scroll can be cut short by that reflow on a phone.
  const scrollToGlobe = useCallback(() => {
    const go = (smooth: boolean) => globeRef.current?.scrollIntoView({ behavior: smooth && !reducedMotion ? 'smooth' : 'auto', block: 'start' });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      go(true);
      window.setTimeout(() => {
        const top = globeRef.current?.getBoundingClientRect().top ?? 0;
        if (Math.abs(top - 64) > 80) go(false); // the section keeps 64 px under the header
      }, reducedMotion ? 50 : 900);
    }));
  }, [reducedMotion]);

  const practice = useCallback(() => {
    setFollow(true);
    clock.startPractice();
    play('whoosh');
    scrollToGlobe();
  }, [clock, scrollToGlobe]);

  // Re-follow automatically when a practice flight starts or ends.
  useEffect(() => { setFollow(true); }, [clock.practicing]);
  // A whole practice flight earns the Test Pilot postmark.
  const [doneCard, setDoneCard] = useState(false);
  useEffect(() => {
    if (!clock.practiceDone) return;
    setDoneCard(true);
    play('jingle');
    award('practice');
  }, [clock.practiceDone]);
  useEffect(() => { if (clock.practicing) setDoneCard(false); }, [clock.practicing]);

  // Wave at Santa: he waves back on the globe, by name; the count stays on this device.
  const [waveSignal, setWaveSignal] = useState(0);
  const [waveMsg, setWaveMsg] = useState<{ text: string; n: number } | null>(null);
  const wave = () => {
    let n = 1;
    try { n = (Number(localStorage.getItem('sleighwatch-waves-v1')) || 0) + 1; localStorage.setItem('sleighwatch-waves-v1', String(n)); } catch { /* counted for this visit */ }
    let text: string;
    if (clock.practicing) text = `Santa waved back from the practice flight${here ? ` over ${here.name}` : ''}!`;
    else if (state.phase === 'preflight') text = `Santa waved back from the workshop window!${clock.ready && sleepsLeft(clock.now) > 0 ? ` ${sleepsLeft(clock.now)} more ${sleepsLeft(clock.now) === 1 ? 'sleep' : 'sleeps'} until Christmas morning.` : ''}`;
    else if (state.phase === 'flying') text = `Santa waved back from over ${here ? countryName(here.country) : 'the Arctic'}!${place.arrival > clock.now ? ` He is ${shortIn(place.arrival - clock.now)} from ${homeLabel}.` : ''}`;
    else text = 'Santa waved from his armchair at the North Pole. Ho ho ho!';
    setWaveMsg({ text: `${text} That's wave number ${n}${kid ? `, ${kid}` : ''}.`, n });
    setFollow(true);
    setWaveSignal((s) => s + 1);
    play('jingle');
    award('wave');
  };
  const waveLine = kid ? `I see you, ${kid}! *waves*` : 'I see you waving! *waves*';

  const [riding, setRiding] = useState(false);
  const rideWhere = state.phase === 'flying' && here ? `Over ${here.name}, ${here.country.split(', ').pop()}` : state.phase === 'home' ? 'Home over the North Pole' : 'A test ride over the North Pole village';

  // The village: one place at a time. Grown-up places appear only in grown-up mode.
  const adventOn = clock.ready && !live;
  const rooms: Room[] = [];
  if (adventOn) rooms.push({
    key: 'advent', label: 'Calendar', doing: 'Open a door', icon: 'icon-gift', anchors: ['advent'],
    node: <AdventDoors now={clock.practicing ? Date.now() : clock.now} name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />,
  });
  if (grown) rooms.push({
    key: 'tonight', label: 'Christmas Eve', doing: 'Plan and badge', icon: 'icon-moon', anchors: ['tonight', 'spotter'],
    node: (
      <div className="space-y-6">
        {loaded ? (
          <TonightPlan name={spotter.name} place={place} region={region} now={clock.now} live={live} state={state} onPickHome={(h) => save({ home: h })} />
        ) : <div className="min-h-[420px] rounded-3xl border border-white/10 bg-card/60" />}
        <div id="spotter" className="mx-auto max-w-3xl">
          {loaded ? (
            <SpotterCard
              key={spotter.name ? 'set' : 'new'}
              spotter={spotter}
              place={place}
              onSave={save}
              onForget={forget}
              onFlyHome={() => { setFollow(false); setFlyHome((n) => n + 1); scrollToGlobe(); }}
            />
          ) : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
        </div>
      </div>
    ),
  });
  rooms.push({
    key: 'write', label: 'Post Office', doing: 'Write to Santa', icon: 'icon-letter', anchors: ['write', 'postmarks'],
    node: (
      <>
        <SantaMailroom
          name={loaded ? spotter.name : ''}
          town={place.source === 'device' ? '' : place.label}
          lat={place.lat}
          lon={place.lon}
          reducedMotion={reducedMotion}
          onName={(n) => { if (!spotter.name) save({ name: n }); }}
        />
        <PostmarkBook name={loaded ? spotter.name : ''} />
      </>
    ),
  });
  rooms.push({
    key: 'cam', label: 'Camera Room', doing: 'North Pole Cam', icon: 'icon-camera', anchors: ['cam'],
    node: <NorthPoleCam name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />,
  });
  rooms.push({
    key: 'radio', label: 'Radio Hut', doing: 'Reindeer radio', icon: 'icon-radio', anchors: ['radio'], flag: flyingLive ? 'Live' : undefined,
    node: (
      <div className="mx-auto max-w-3xl">
        {clock.ready ? <ReindeerRadio state={state} name={loaded ? spotter.name : ''} homeStopId={spotter.name ? homeStopId : null} wish={firstWish} reducedMotion={reducedMotion} /> : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
      </div>
    ),
  });
  rooms.push({
    key: 'team', label: 'Stable', doing: 'Feed the reindeer', icon: 'reindeer-rudolph', anchors: ['team'],
    node: <ReindeerTeam state={clock.ready ? state : santaAt(TAKEOFF - 1)} reducedMotion={reducedMotion} />,
  });
  if (grown) rooms.push({
    key: 'grown', label: 'Grown-ups', doing: 'Ideas and help', icon: 'icon-checklist', anchors: ['grown-corner', 'elf-ideas', 'wall', 'grown-ups'],
    node: (
      <div id="grown-corner" className="space-y-14">
        {clock.ready ? <ScoutElfIdeas now={clock.now} reducedMotion={reducedMotion} /> : <div className="felt min-h-[420px] rounded-3xl" />}
        {process.env.NEXT_PUBLIC_WALL_URL && (
          <div id="wall"><LetterWall name={loaded ? spotter.name : ''} home={spotter.home} firstWish={firstWish} reducedMotion={reducedMotion} /></div>
        )}
        <GrownUps />
      </div>
    ),
  });
  // Which place is open first: the plan on the night (grown-ups), the radio while Santa flies,
  // the calendar in December, otherwise the post office.
  const firstRoom = eveFirst && grown ? 'tonight' : flyingLive ? 'radio' : adventOn ? 'advent' : 'write';

  let stateChip: React.ReactNode;
  if (clock.practicing) {
    stateChip = (
      <div className="flex w-[min(260px,100%)] flex-col gap-1.5 rounded-2xl bg-[#081329]/90 px-4 py-2 backdrop-blur">
        <p className="flex items-center justify-between gap-3 text-sm font-bold text-amber-200">
          <span><span className="mr-1.5 rounded bg-amber-300 px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#1b1300]">Practice</span> Not the real night</span>
          <span className="tabular-nums text-white">{Math.round(clock.practiceProgress * 100)}%</span>
        </p>
        <span className="h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
          <span className="block h-full rounded-full bg-gradient-to-r from-amber-300 to-[#D7263D]" style={{ width: `${clock.practiceProgress * 100}%` }} />
        </span>
        {clock.paused && <p className="text-xs text-slate-300">Paused. Tap the sleigh, or spin the globe with two fingers.</p>}
      </div>
    );
  } else if (flyingLive) {
    stateChip = (
      <p className="flex items-center gap-2 rounded-full bg-[#081329]/85 px-4 py-2 text-center font-display text-lg font-bold text-white shadow-lg backdrop-blur sm:text-2xl" aria-live="polite">
        <span className="rounded bg-[#D7263D] px-1.5 py-0.5 font-sans text-[11px] font-extrabold uppercase tracking-wide"><span aria-hidden="true" className="cam-rec mr-1 inline-block h-1.5 w-1.5 rounded-full bg-white align-middle" />Live</span>
        {here ? <>Santa is over <span className="text-amber-200">{countryName(here.country)}</span>!</> : 'Santa just took off!'}
      </p>
    );
  } else if (clock.ready && state.phase === 'preflight') {
    stateChip = <p className="rounded-full bg-[#081329]/80 px-4 py-1.5 text-sm font-semibold text-sky-100 backdrop-blur">Parked at the North Pole · takes off {timeIn(TAKEOFF)} on Christmas Eve</p>;
  } else if (clock.ready && state.phase === 'home') {
    stateChip = <p className="rounded-full bg-[#081329]/80 px-4 py-1.5 text-sm font-semibold text-sky-100 backdrop-blur">Home safe at the North Pole · replay the night any time</p>;
  }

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
        onWrite={() => goTo('write')}
      />

      <section id="track" ref={globeRef} aria-label="Live map" className="scroll-mt-16">
        <div className="relative w-full sm:h-[74vh] sm:min-h-[560px]">
          <div className="relative h-[50vh] min-h-[340px] sm:absolute sm:inset-0 sm:h-auto">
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
            waveSignal={waveSignal}
            waveLine={waveLine}
          />
          </div>
          {/* Inset from both top corners, where the map keeps its info and zoom buttons. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center px-12 py-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              {stateChip}
              {clock.practicing && (
                <>
                  <button type="button" onClick={clock.paused ? clock.resumePractice : clock.pausePractice} className="press min-h-[44px] rounded-full bg-amber-300 px-4 text-sm font-bold text-[#1b1300]">
                    {clock.paused ? 'Keep flying' : 'Pause'}
                  </button>
                  <button type="button" onClick={clock.stopPractice} className="press min-h-[44px] rounded-full border border-white/20 bg-[#081329]/85 px-4 text-sm font-semibold text-white backdrop-blur">
                    Stop
                  </button>
                </>
              )}
              {!follow && (
                <button type="button" onClick={() => setFollow(true)} className="press min-h-[44px] rounded-full bg-[#D7263D] px-5 text-sm font-bold text-white shadow-lg hover:bg-[#c01f34]">
                  Follow Santa
                </button>
              )}
            </div>
          </div>

          <AnimatePresence>
            {doneCard && !clock.practicing && (
              <motion.div
                role="status"
                className="absolute inset-x-3 top-16 z-10 mx-auto max-w-md rounded-3xl border border-amber-300/50 bg-[#0b1a3a]/95 p-5 text-center shadow-2xl backdrop-blur sm:top-20"
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                <p className="font-display text-2xl font-bold text-white">Practice complete!</p>
                <p className="mt-1 text-slate-200">The team visited all {STOPS.length.toLocaleString('en-US')} towns in 90 seconds. The real flight leaves the North Pole at {timeIn(TAKEOFF)} on Christmas Eve.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={practice} className="press min-h-[48px] rounded-full bg-[#D7263D] px-5 font-bold text-white">Fly it again</button>
                  <button type="button" onClick={() => setRiding(true)} className="press min-h-[48px] rounded-full bg-amber-300 px-5 font-bold text-[#1b1300]">Ride in the sleigh</button>
                  <button type="button" onClick={() => setDoneCard(false)} className="min-h-[48px] px-3 font-semibold text-slate-300 underline underline-offset-4">Close</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative px-3 pb-3 pt-2 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-gradient-to-t sm:from-[#060B16] sm:via-[#060B16]/70 sm:to-transparent sm:px-6 sm:pb-5 sm:pt-10">
            <div className="container mx-auto">
              {clock.ready && (
                <div className="mb-2 flex flex-wrap items-center justify-center gap-2 sm:mb-3 sm:justify-start">
                  <button type="button" onClick={wave} className="press wave-btn inline-flex min-h-[52px] items-center gap-2 rounded-full bg-amber-300 px-5 font-display text-lg font-bold text-[#1b1300] shadow-[0_0_26px_-6px_rgba(252,211,77,0.85)] hover:bg-amber-200">
                    <span aria-hidden="true" key={waveMsg?.n ?? 0} className="wave-hand inline-block"><WaveIcon /></span> Wave at Santa
                  </button>
                  <button type="button" onClick={() => setRiding(true)} className="press inline-flex min-h-[52px] items-center gap-2 rounded-full border border-white/25 bg-[#081329]/80 px-5 font-display text-lg font-bold text-white backdrop-blur hover:bg-[#0d1d3d]">
                    Ride in the sleigh
                  </button>
                  <p aria-live="polite" className={`basis-full text-center text-sm font-semibold text-amber-100 sm:basis-auto sm:text-left sm:text-base ${waveMsg ? '' : 'sr-only'}`}>{waveMsg?.text ?? ''}</p>
                </div>
              )}
              {/* Times are in the viewer's own zone, so this renders only once the browser clock runs. */}
              {clock.ready ? <SantaStatus state={state} now={clock.now} practicing={clock.practicing} home={loaded ? { label: homeLabel, arrival: place.arrival, tz: place.timeZone } : null} /> : <div className="h-[132px] lg:h-[70px]" />}
            </div>
          </div>
        </div>
      </section>

      <BulbLights className="mt-6" swags={5} />

      <Village rooms={rooms} initial={firstRoom} name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />

      <PostmarkToast />
      <AnimatePresence>
        {riding && <RideAlong name={kid} where={rideWhere} reducedMotion={reducedMotion} onClose={() => setRiding(false)} />}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
