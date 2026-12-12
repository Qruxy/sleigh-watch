'use client';

/**
 * Sleigh Watch: the whole experience on one page.
 * Everything runs in the browser; the server only sends the page.
 */
import './santa.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { useReducedMotionLive } from '@/lib/reduced-motion';
import { santaAt, STOPS, TAKEOFF } from '@/lib/santa/route';
import { useSantaClock } from './use-santa-clock';
import { placeFor, useSpotter } from './use-spotter';
import { ReindeerRadio } from './reindeer-radio';
import { SpotterCard } from './spotter-card';
import { ReindeerTeam } from './reindeer-team';
import { TonightPlan } from './tonight-plan';
import { GrownUps } from './grown-ups';
import { useMode } from '@/lib/mode';
import { ScoutElfIdeas } from './scout-elf-ideas';
import { AdventDoors } from './advent-doors';
import { NorthPoleCam } from '@/components/cam/north-pole-cam';
import { LetterWall } from '@/components/wall/letter-wall';
import { SantaMailroom } from '@/components/letters/santa-mailroom';
import { AnimatePresence } from 'framer-motion';
import { SkyPlace } from '@/components/sky/sky-place';
import { VillageScene, type Mood } from '@/components/village/village-scene';
import { Places, type Place } from '@/components/village/places';
import { useStars } from '@/components/village/store';
import { PostmarkBook, PostmarkToast } from './postmark-book';
import { RideAlong } from './ride-along';
import { goTo } from '@/lib/goto';
import { asset } from '@/lib/asset';
import { award } from '@/lib/postmarks';
import { play } from '@/lib/sound';
import { shortIn } from './format';
import { sleepsLeft } from './countdown';
import '@/components/sky/stable-band.css';

/** "USA" reads as "the USA" in a sentence; most countries need no "the". */
function countryName(region: string): string {
  const c = region.split(', ').pop() ?? region;
  return /^(USA|United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Czech|Dominican|Central African|Democratic|Republic|Falkland|Faroe)|Islands$/.test(c) ? `the ${c}` : c;
}

export function SantaPage() {
  const clock = useSantaClock();
  const { spotter, loaded, save, forget } = useSpotter();
  // Live reduced-motion setting (motion on for the server and first paint, so the HTML matches).
  const reducedMotion = useReducedMotionLive();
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
  const globeRef = useRef<HTMLElement>(null);
  const stars = useStars();
  // The place open over the village (null: the village itself).
  const [placeOpen, setPlaceOpen] = useState<string | null>(null);
  const villageBox = useRef<HTMLDivElement>(null);
  // The globe (WebGL) starts the first time the Sky opens, then stays, so the village never pays for it.
  const [skySeen, setSkySeen] = useState(false);
  // It starts just after the glide into the Sky has played (the map's first build is heavy and would stall
  // the glide), and its code is fetched while the village is idle, so the globe is ready sooner.
  useEffect(() => {
    if (placeOpen !== 'track' || skySeen) return;
    const t = window.setTimeout(() => setSkySeen(true), 650);
    return () => window.clearTimeout(t);
  }, [placeOpen, skySeen]);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const get = () => {
      void import('@/components/santa/santa-globe').catch(() => { /* fetched again when the Sky opens */ });
      // The veil pictures the Sky shows while the globe warms up, and its painted sky (the launch curtain shows it
      // the instant the moon is tapped), so they are there at once.
      for (const v of ['sky-veil-flight', 'sky-veil-pole', window.innerWidth > 800 ? 'flight-sky-1600' : 'flight-sky-800']) { const i = new Image(); i.decoding = 'async'; i.src = asset(`/img/v7/${v}.webp`); }
    };
    const t = window.setTimeout(() => { if (w.requestIdleCallback) w.requestIdleCallback(get, { timeout: 4000 }); else get(); }, 2500);
    return () => window.clearTimeout(t);
  }, []);
  // Everything behind an open place (the village and the footer) is out of reach for Tab and screen readers.
  useEffect(() => {
    const els = [villageBox.current, ...Array.from(document.querySelectorAll<HTMLElement>('[data-behind-place]'))];
    for (const el of els) {
      if (!el) continue;
      if (placeOpen) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    }
  }, [placeOpen]);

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
  // Until the family picks a town, the place is only a guess from the device clock (a UTC browser
  // guesses "Gao"): it never shows as the child's home. No named place, no home pin, no radio stop.
  const guessed = place.source === 'guess';
  const homeStopId = guessed ? null : place.via?.id ?? null;
  const home = useMemo(
    () => (place.source === 'guess' ? null : { lat: place.lat, lon: place.lon, label: place.source === 'device' ? 'Home' : place.label }),
    [place],
  );
  const region = spotter.home ? spotter.home.region : '';
  const live = clock.ready && !clock.practicing && state.phase !== 'preflight';
  const flyingLive = live && state.phase === 'flying';
  const here = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const homeLabel = place.source === 'device' ? 'your house' : guessed ? 'your town' : place.label;

  // Bedtime: from 7:30 PM local on Christmas Eve until 6 AM, at the family's place.
  const bedtime = !clock.practicing && clock.now > place.arrival - 4.5 * 3600_000 && clock.now < place.arrival + 6 * 3600_000;

  const grown = useMode() === 'grown';

  // The globe lives in the Sky place: open it (gliding from `origin` when the child touched something).
  const scrollToGlobe = useCallback((origin?: { x: number; y: number }, trail = false) => goTo('track', { origin, trail }), []);

  const practice = useCallback((origin?: { x: number; y: number }) => {
    setFollow(true);
    clock.startPractice();
    play('whoosh');
    scrollToGlobe(origin, stars > 0);
  }, [clock, scrollToGlobe, stars]);

  // Re-follow automatically when a practice flight starts or ends.
  useEffect(() => { setFollow(true); }, [clock.practicing]);
  // A whole practice flight earns the Test Pilot postmark.
  const [doneCard, setDoneCard] = useState(false);
  const skyOpen = useRef(false);
  skyOpen.current = placeOpen === 'track';
  useEffect(() => {
    if (!clock.practiceDone) return;
    // The card only opens where it can be seen: a flight that ends after the child went Home just earns the postmark.
    setDoneCard(skyOpen.current);
    play('jingle');
    award('practice');
  }, [clock.practiceDone]);
  useEffect(() => { if (clock.practicing) setDoneCard(false); }, [clock.practicing]);

  // Wave at Santa: he waves back on the globe, by name; the count stays on this device.
  const [waveSignal, setWaveSignal] = useState(0);
  const [waveMsg, setWaveMsg] = useState<{ text: string; n: number } | null>(null);
  // A new practice flight starts with no answer from an earlier wave on screen.
  useEffect(() => { if (clock.practicing) setWaveMsg(null); }, [clock.practicing]);
  const wave = (): number => {
    let n = 1;
    try { n = (Number(localStorage.getItem('sleighwatch-waves-v1')) || 0) + 1; localStorage.setItem('sleighwatch-waves-v1', String(n)); } catch { /* counted for this visit */ }
    // A wave from the village (Santa tapped at home) is counted, jingles and earns its postmark, but Santa's
    // answer on the globe belongs to the Sky: it is never queued for a later flight.
    if (!skyOpen.current) {
      play('jingle');
      award('wave');
      return n;
    }
    let text: string;
    // Short, so the whole line fits on a phone's first screen under Wave and Ride.
    if (clock.practicing) text = `Santa waved back${here ? ` over ${here.name}` : ' from the sleigh'}!`;
    else if (state.phase === 'preflight') text = `Santa waved back from his sleigh at the North Pole!${clock.ready && sleepsLeft(clock.now) > 0 ? ` ${sleepsLeft(clock.now)} more ${sleepsLeft(clock.now) === 1 ? 'sleep' : 'sleeps'} until Christmas morning.` : ''}`;
    else if (state.phase === 'flying') text = `Santa waved back from over ${here ? countryName(here.country) : 'the Arctic'}!${place.arrival > clock.now ? ` He is ${shortIn(place.arrival - clock.now)} from ${homeLabel}.` : ''}`;
    else text = 'Santa waved from his armchair at the North Pole. Ho ho ho!';
    setWaveMsg({ text: `${text} Wave number\u00a0${n}${kid ? `, ${kid}` : ''}.`, n });
    setFollow(true);
    // The answer is Santa himself on the globe: the finish card steps aside so nothing covers him.
    setDoneCard(false);
    // On a phone the globe may have scrolled up out of sight under the buttons: bring it back, so the child
    // sees Santa wave from the sleigh.
    const boxEl = skyOpen.current ? document.querySelector<HTMLElement>('#track .sky-globe-box') : null;
    const r = boxEl?.getBoundingClientRect();
    if (boxEl && r && r.top < 30 && r.bottom < window.innerHeight * 0.6) boxEl.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
    else if (boxEl) {
      // A short phone: the line Santa sends back lands under Wave and Ride, below the fold. Scroll just enough
      // to show it whole, never so far that the globe's top (where Santa waves) goes under the room header.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const msg = document.querySelector<HTMLElement>('#track .sky-wave-msg');
        const panel = boxEl.closest<HTMLElement>('[data-place-panel]');
        if (!msg || !panel) return;
        const m = msg.getBoundingClientRect();
        const over = m.bottom - (window.innerHeight - 8);
        if (over <= 0) return;
        const roomTop = parseFloat(getComputedStyle(panel).getPropertyValue('--room-top')) || 58;
        const room = boxEl.getBoundingClientRect().top - roomTop;
        const by = Math.min(over, Math.max(0, room));
        if (by > 0) panel.scrollBy({ top: by, behavior: reducedMotion ? 'auto' : 'smooth' });
      }));
    }
    setWaveSignal((s) => s + 1);
    play('jingle');
    award('wave');
    return n;
  };
  // Santa's picture does the waving, so the bubble only says hello (no '*waves*').
  const waveLine = kid ? `I see you, ${kid}!` : 'I see you waving!';

  const [riding, setRiding] = useState(false);
  const rideWhere = state.phase === 'flying' && here ? `Over ${here.name}, ${here.country.split(', ').pop()}` : state.phase === 'home' ? 'Home over the North Pole' : 'A test ride over the North Pole village';

  // The places around the village. Grown-up places appear only in grown-up mode.
  const adventOn = clock.ready && !live;
  const rooms: Place[] = [];
  const art = (small: string, large = small, pos?: string) => ({ small, large, pos });
  rooms.push({
    key: 'track', label: 'The Sky', icon: '/img/v7/enamel-globe.webp', anchors: ['track'], full: true,
    art: art('/img/v7/flight-sky-800.webp', '/img/v7/flight-sky-1600.webp', 'center 30%'),
    node: null as React.ReactNode, // filled in below, once the globe section is built
  });
  if (adventOn) rooms.push({
    key: 'advent', label: 'Advent Calendar', icon: '/img/v7/enamel-star.webp', anchors: ['advent'], art: art('/img/workshop-village.webp'),
    node: <AdventDoors now={clock.practicing ? Date.now() : clock.now} name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />,
  });
  if (grown) rooms.push({
    key: 'tonight', label: 'Christmas Eve', icon: '/img/icon-moon.webp', anchors: ['tonight', 'spotter'], art: art('/img/dusk-village.webp'),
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
              onFlyHome={() => {
                // The globe flies only to a real home (the device's place or a picked town), never to a guess:
                // with no town chosen the Sky just opens (and no request waits for a town picked later).
                if (home) { setFollow(false); setFlyHome((n) => n + 1); }
                scrollToGlobe();
              }}
            />
          ) : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
        </div>
      </div>
    ),
  });
  rooms.push({
    key: 'write', label: 'Post Office', icon: '/img/v7/enamel-letter.webp', anchors: ['write', 'postmarks'],
    art: art('/img/v7/post-office-800.webp', '/img/v7/post-office-1600.webp', 'center 30%'),
    node: (
      <>
        <SantaMailroom
          name={loaded ? spotter.name : ''}
          town={place.source === 'search' ? place.label : ''}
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
    key: 'cam', label: 'Camera Room', icon: '/img/v7/enamel-camera.webp', anchors: ['cam'], art: art('/img/hero-workshop.webp'),
    node: <NorthPoleCam name={loaded ? spotter.name : ''} reducedMotion={reducedMotion} />,
  });
  rooms.push({
    key: 'radio', label: flyingLive ? 'Radio Hut · Live' : 'Radio Hut', icon: '/img/v7/enamel-radio.webp', anchors: ['radio'],
    art: art('/img/v7/radio-window-800.webp', '/img/v7/radio-window-1600.webp', 'center 40%'),
    node: (
      <div className="mx-auto max-w-3xl">
        {clock.ready ? <ReindeerRadio state={state} name={loaded ? spotter.name : ''} homeStopId={spotter.name ? homeStopId : null} wish={firstWish} reducedMotion={reducedMotion} /> : <div className="min-h-[320px] rounded-3xl border border-white/10 bg-card/60" />}
      </div>
    ),
  });
  // The Stable's band is a short warm strip (stable-band.css), not the stable painting: the stalls right below
  // already show it, and a second copy read as 200 px of empty stalls before the team.
  rooms.push({
    key: 'team', label: 'Stable', icon: '/img/v7/enamel-deer.webp', anchors: ['team'], art: art('/img/v7/enamel-deer.webp'),
    node: <ReindeerTeam state={clock.ready ? state : santaAt(TAKEOFF - 1)} reducedMotion={reducedMotion} />,
  });
  if (grown) rooms.push({
    key: 'grown', label: 'Grown-ups Lodge', icon: '/img/v7/enamel-book.webp', anchors: ['grown-corner', 'elf-ideas', 'wall', 'grown-ups'], art: art('/img/dusk-village.webp'),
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
  const mood: Mood = flyingLive ? 'eve' : clock.ready && !clock.practicing && state.phase === 'home' ? 'after' : 'december';
  const sleeps = clock.ready && !clock.practicing && state.phase === 'preflight' ? sleepsLeft(clock.now) : null;
  const today = new Date(clock.now);
  const adventDay = adventOn && today.getMonth() === 11 && today.getDate() <= 24 ? today.getDate() : null;
  // The moon / "Fly with Santa" / "Find Santa": the flight begins on the tap itself. The village plays its own
  // sleigh-off-the-moon flourish and calls onSky about a second later; the Sky does not wait for it: a painted
  // sky curtain shows in the very next frame while the Sky opens over it, and the village's late call is a no-op.
  const skyTapAt = useRef(0);
  const [launch, setLaunch] = useState(0);
  useEffect(() => {
    if (!launch) return;
    const t = window.setTimeout(() => setLaunch(0), 1400);
    return () => window.clearTimeout(t);
  }, [launch]);
  const startSky = (origin: { x: number; y: number }) => {
    if (flyingLive) scrollToGlobe(origin);
    else practice(origin);
  };
  const onSky = (origin: { x: number; y: number }) => {
    if (performance.now() - skyTapAt.current < 2500) return; // already started on the tap
    startSky(origin);
  };
  const startSkyRef = useRef(startSky);
  startSkyRef.current = startSky;
  useEffect(() => {
    const SKY_DOOR = /^(The moon|Fly with Santa|Find Santa|Replay the night|The night sky)/;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || document.documentElement.dataset.place) return;
      const b = (e.target as Element | null)?.closest?.('button');
      if (!b || !SKY_DOOR.test(b.getAttribute('aria-label') ?? '') || !villageBox.current?.contains(b)) return;
      skyTapAt.current = performance.now();
      setLaunch((n) => n + 1);
      const r = b.getBoundingClientRect();
      startSkyRef.current({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const whereLine = clock.practicing || flyingLive
    ? (here ? `Santa is over ${countryName(here.country)}!` : 'Santa just took off!')
    : state.phase === 'home' ? 'Santa is home at the North Pole.' : 'Santa is at the North Pole, getting ready.';
  rooms[0].node = (
    <SkyPlace
      clock={clock}
      state={state}
      kid={kid}
      sayings={sayings}
      globeHome={loaded ? home : null}
      statusHome={loaded ? { label: homeLabel, arrival: place.arrival, tz: place.timeZone } : null}
      follow={follow}
      setFollow={setFollow}
      flyHome={flyHome}
      reducedMotion={reducedMotion}
      started={skySeen}
      flyingLive={flyingLive}
      whereLine={whereLine}
      waveMsg={waveMsg}
      waveSignal={waveSignal}
      waveLine={waveLine}
      onWave={wave}
      onPractice={() => practice()}
      onRide={() => setRiding(true)}
      doneCard={doneCard}
      closeDone={() => setDoneCard(false)}
      keptStars={stars}
      sectionRef={globeRef}
    />
  );

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
    <div id="top" className="santa-page bg-[#060B16]">
      <div ref={villageBox}>
        <VillageScene
          name={loaded ? spotter.name : ''}
          mood={mood}
          sleeps={sleeps}
          bedtime={bedtime}
          reducedMotion={reducedMotion}
          grown={grown}
          places={rooms.map((r) => r.key)}
          adventDay={adventDay}
          away={placeOpen !== null}
          onWave={wave}
          onSky={onSky}
        />
      </div>

      {/* The launch curtain: the painted night sky the instant the moon is tapped, with the sleigh streaking up,
          while the Sky opens over it (it sits just under the place panels and is gone in about a second). */}
      {launch > 0 && (
        <div key={launch} className="sky-launch" data-calm={reducedMotion ? '1' : undefined} aria-hidden="true">
          <img
            src={asset('/img/v7/flight-sky-1600.webp')}
            srcSet={`${asset('/img/v7/flight-sky-800.webp')} 800w, ${asset('/img/v7/flight-sky-1600.webp')} 1600w`}
            sizes="100vw"
            alt=""
          />
          {!reducedMotion && <span className="sky-launch-sleigh" />}
        </div>
      )}

      <Places places={rooms} reducedMotion={reducedMotion} onChange={setPlaceOpen} />

      <PostmarkToast />
      <AnimatePresence>
        {riding && <RideAlong name={kid} where={rideWhere} reducedMotion={reducedMotion} onClose={() => setRiding(false)} />}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
