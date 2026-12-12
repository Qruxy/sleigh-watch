'use client';

/**
 * The Sky: the inside of the place a child reaches through the moon (or the globe badge).
 * The real globe hangs under the painted aurora sky; around it sit the takeoff countdown,
 * the practice flight's big Pause / Keep flying / Stop buttons and its progress ribbon,
 * the finish card, Wave at Santa, Ride in the sleigh and Santa's status tiles.
 *
 * Layout rule: the globe has its own box, and the map's zoom buttons and credits live in
 * that box's bottom corners. Every chip and button of ours sits outside the box, so nothing
 * can overlap at any screen size (see sky.css for the three layouts).
 */
import './sky.css';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { WaveIcon } from '@/components/icons';
import { asset } from '@/lib/asset';
import { STOPS, TAKEOFF, type SantaState } from '@/lib/santa/route';
import type { SantaClock } from '@/components/santa/use-santa-clock';
import { SantaStatus } from '@/components/santa/santa-status';
import { Countdown } from '@/components/santa/countdown';
import { timeIn } from '@/components/santa/format';
import { GlobeVeil } from './globe-veil';

// While its code loads, the Sky's own veil (below) is already showing: nothing to draw here.
const SantaGlobe = dynamic(() => import('@/components/santa/santa-globe'), { ssr: false, loading: () => null });

export interface SkyProps {
  clock: SantaClock;
  state: SantaState;
  /** The child's name ('' when not set). */
  kid: string;
  sayings: string[];
  /** Home pin on the globe: only a place the family chose (never a guess from the clock). */
  globeHome: { lat: number; lon: number; label: string } | null;
  /** For the status tiles: "your town" until the family picks a place. */
  statusHome: { label: string; arrival: number; tz: string } | null;
  follow: boolean;
  setFollow: (f: boolean) => void;
  flyHome: number;
  reducedMotion: boolean;
  /** The globe (WebGL) starts the first time the Sky opens. */
  started: boolean;
  /** Santa is really flying tonight (not a practice). */
  flyingLive: boolean;
  /** Short "where is Santa" line, for the chip and the no-WebGL picture. */
  whereLine: string;
  waveMsg: { text: string; n: number } | null;
  waveSignal: number;
  waveLine: string;
  onWave: () => void;
  onPractice: () => void;
  onRide: () => void;
  doneCard: boolean;
  closeDone: () => void;
  keptStars: number;
  sectionRef: React.RefObject<HTMLElement>;
}

/** Big round tactile button with a picture and a word under it (Pause, Keep flying, Stop). */
function RoundButton({ onClick, label, tone, children }: { onClick: () => void; label: string; tone: 'gold' | 'ink' | 'red'; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`sky-round sky-round-${tone}`}>
      <span className="sky-round-face" aria-hidden="true">{children}</span>
      <span className="sky-round-label">{label}</span>
    </button>
  );
}

const PauseIcon = () => <svg viewBox="0 0 24 24" width="30" height="30"><rect x="5" y="4" width="5" height="16" rx="1.6" fill="currentColor" /><rect x="14" y="4" width="5" height="16" rx="1.6" fill="currentColor" /></svg>;
const PlayIcon = () => <svg viewBox="0 0 24 24" width="30" height="30"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" /></svg>;
const StopIcon = () => <svg viewBox="0 0 24 24" width="26" height="26"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" /></svg>;
const StarIcon = ({ size = 18 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.5 6.9L12 17l-6.1 3.5 1.5-6.9L2.1 8.9l7-.7z" fill="#ffd76a" stroke="#fff6cf" strokeWidth="1" /></svg>;

/** The flight veil picture shows the sleigh's first stretch, down to the South Pacific (stops 0-24, Kiritimati to Noumea). */
const VEIL_PACIFIC_STOPS = 25;

export function SkyPlace(p: SkyProps) {
  const { clock, state } = p;
  const preflight = clock.ready && state.phase === 'preflight' && !clock.practicing;
  const homePhase = clock.ready && state.phase === 'home' && !clock.practicing;
  const pct = Math.round(clock.practiceProgress * 100);

  // The flight strip above the globe: practice progress with its buttons, the live chip, or a quiet line.
  let strip: React.ReactNode = null;
  if (clock.practicing) {
    strip = (
      <div className="sky-practice">
        <div className="sky-ribbon" data-sky-chip data-toast-avoid>
          <p className="sky-ribbon-top">
            <span className="sky-badge">Practice</span>
            <span className="sky-ribbon-words">Not the real night</span>
            <span className="sky-ribbon-pct tabular-nums">{pct}%</span>
          </p>
          <span className="sky-track" aria-hidden="true">
            <span className="sky-track-fill" style={{ width: `${pct}%` }} />
            <span className="sky-track-sleigh" style={{ left: `${pct}%` }} />
          </span>
          {clock.paused && <p className="sky-ribbon-note">Paused. Look around, then Keep flying.</p>}
        </div>
        <div className="sky-practice-buttons">
          {clock.paused
            ? <RoundButton onClick={clock.resumePractice} label="Keep flying" tone="gold"><PlayIcon /></RoundButton>
            : <RoundButton onClick={clock.pausePractice} label="Pause" tone="gold"><PauseIcon /></RoundButton>}
          <RoundButton onClick={clock.stopPractice} label="Stop" tone="ink"><StopIcon /></RoundButton>
        </div>
      </div>
    );
  } else if (p.flyingLive) {
    strip = (
      <div className="sky-live" data-sky-chip data-toast-avoid aria-live="polite">
        <span className="sky-live-badge"><span aria-hidden="true" className="cam-rec mr-1 inline-block h-1.5 w-1.5 rounded-full bg-white align-middle" />Live</span>
        <span>{p.whereLine}</span>
      </div>
    );
  } else if (homePhase) {
    strip = <p className="sky-quiet" data-sky-chip>Home safe at the North Pole · fly the whole night again any time</p>;
  }

  // The veil (a picture of this same globe, with the sleigh) stays until the real globe has its pictures,
  // then the globe fades in over it and the veil goes.
  const [painted, setPainted] = useState(false);
  const [veilGone, setVeilGone] = useState(false);
  useEffect(() => {
    if (!painted) return;
    const t = window.setTimeout(() => setVeilGone(true), 700);
    return () => window.clearTimeout(t);
  }, [painted]);
  const veilFlying = clock.practicing || p.flyingLive;
  // The flight veil picture is the first hour over the Pacific (pole to Noumea): later in the night a plain Earth.
  const veilFirstHour = state.phase !== 'flying' || state.lastIndex < VEIL_PACIFIC_STOPS;
  // Chosen once each time the veil starts showing a flight (the Sky opens, or a flight starts under it), never
  // swapped mid-flight: on a slow device a practice can pass Noumea before the globe has painted.
  const [veilPick, setVeilPick] = useState({ started: p.started, flying: veilFlying, neutral: !veilFirstHour });
  if (veilPick.started !== p.started || veilPick.flying !== veilFlying) setVeilPick({ started: p.started, flying: veilFlying, neutral: !veilFirstHour });

  // Each wave pops the answer line again without remounting it (the live region must stay the same element).
  const waveMsgEl = useRef<HTMLParagraphElement>(null);
  const waveN = p.waveMsg?.n ?? 0;
  useEffect(() => {
    const el = waveMsgEl.current;
    if (!el || !waveN) return;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }, [waveN]);

  // On phones the finish card is a ribbon on the globe box's bottom edge: the map's zoom buttons and credits step
  // up over it by its real height (sky.css reads --sky-done-h), so they are never under it at any width.
  const boxRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const doneShown = p.doneCard && !clock.practicing;
  useEffect(() => {
    const boxEl = boxRef.current;
    const card = doneRef.current;
    if (!doneShown || !boxEl || !card) return;
    const set = () => boxEl.style.setProperty('--sky-done-h', `${Math.ceil(card.offsetHeight)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(card);
    return () => { ro.disconnect(); boxEl.style.removeProperty('--sky-done-h'); };
  }, [doneShown]);

  const practiceLabel = homePhase ? 'Replay the night' : 'Practice flight';
  const canPractice = clock.ready && !clock.practicing && !p.flyingLive;

  return (
    <section id="track" ref={p.sectionRef} aria-label="Live map" className="sky-stage" data-phase={clock.practicing ? 'practice' : p.flyingLive ? 'live' : state.phase} data-done={p.doneCard ? '1' : undefined}>
      {/* The painted sky: the aurora above, the village valley and clouds below. Scaled, never stretched. */}
      <div className="sky-art" aria-hidden="true">
        <img
          src={asset('/img/v7/flight-sky-1600.webp')}
          srcSet={`${asset('/img/v7/flight-sky-800.webp')} 800w, ${asset('/img/v7/flight-sky-1600.webp')} 1600w`}
          sizes="100vw"
          alt=""
          decoding="async"
        />
        <span className="sky-art-shade" />
        {!p.reducedMotion && <span className="sky-twinkle" />}
      </div>

      <div className="sky-left">
        {preflight && <Countdown compact now={clock.now} to={TAKEOFF} ready={clock.ready} name={p.kid} />}
        {strip}
        {!p.follow && (
          <button type="button" onClick={() => p.setFollow(true)} className="sky-follow press">
            <img src={asset('/img/sleigh-marker-160.webp')} alt="" width={40} height={40} />
            Follow Santa
          </button>
        )}
      </div>

      {/* The postmark badge may rest on the open sky over the globe, never on Santa's wave answer (its room counts
          as a control: .sky-santa-wave-zone in santa-globe.tsx) nor on the finish card's words and buttons. */}
      <div className="sky-globe-box" ref={boxRef}>
        {!veilGone && <GlobeVeil flying={veilFlying} neutral={veilPick.neutral} />}
        {p.started && (
          <SantaGlobe
            sayings={p.sayings}
            state={state}
            now={clock.now}
            follow={p.follow}
            onUserMove={() => p.setFollow(false)}
            home={p.globeHome}
            flyHomeSignal={p.flyHome}
            fast={clock.practicing}
            running={clock.running}
            reducedMotion={p.reducedMotion}
            waveSignal={p.waveSignal}
            waveLine={p.waveLine}
            waveSays={false}
            keptStars={p.keptStars}
            fallbackLine={p.whereLine}
            onPainted={() => setPainted(true)}
          />
        )}

        <AnimatePresence>
          {doneShown && (
            <motion.div
              ref={doneRef}
              role="status"
              className="sky-done"
              initial={{ opacity: 0, y: 18, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={p.reducedMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 260, damping: 20 }}
            >
              {!p.reducedMotion && (
                <span className="sky-done-burst" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 36}deg` }} />)}
                </span>
              )}
              <img className="sky-done-sleigh" src={asset('/img/v7/enamel-sleigh.webp')} alt="" width={200} height={140} />
              <div className="sky-done-words">
                <p className="sky-done-title">Practice complete!</p>
                <p className="sky-done-text">The team visited all {STOPS.length.toLocaleString('en-US')} towns in 90 seconds{p.kid ? `, ${p.kid}` : ''}. The real flight leaves the North Pole at {timeIn(TAKEOFF)} on Christmas Eve.</p>
                <p className="sky-done-stamp"><StarIcon /> Test Pilot postmark earned</p>
              </div>
              <div className="sky-done-buttons">
                <button type="button" onClick={p.onPractice} className="sky-pill sky-pill-red press">Fly it again</button>
                {/* On phones the card is a slim ribbon and the Sky's own Ride button sits just under the globe. */}
                <button type="button" onClick={p.onRide} className="sky-pill sky-pill-gold sky-done-ride press">Ride in the sleigh</button>
                <button type="button" onClick={p.closeDone} className="sky-done-close">Close</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="sky-deck">
        {/* First live region in the Sky: what Santa said back to the child's wave. */}
        {/* One live region that stays mounted (screen readers announce its new text); only its pop replays. */}
        <p aria-live="polite" ref={waveMsgEl} className={`sky-wave-msg ${p.waveMsg ? '' : 'sr-only'}`}>{p.waveMsg?.text ?? ''}</p>
        {clock.ready && (
          <div className="sky-deck-buttons">
            <button type="button" onClick={p.onWave} className="sky-pill sky-pill-gold sky-wave press">
              <span aria-hidden="true" key={p.waveMsg?.n ?? 0} className="wave-hand inline-block shrink-0"><WaveIcon className="h-9 w-9" /></span>
              <span className="sky-pill-words">Wave at Santa</span>
            </button>
            <button type="button" onClick={p.onRide} className="sky-pill sky-pill-ink sky-ride press">
              <img src={asset('/img/v7/enamel-sleigh.webp')} alt="" width={48} height={34} className="shrink-0" />
              <span className="sky-pill-words">Ride in the sleigh</span>
            </button>
            {canPractice && (
              <button type="button" onClick={p.onPractice} className="sky-pill sky-pill-ink sky-pill-small press">
                <img src={asset('/img/v7/enamel-star.webp')} alt="" width={34} height={34} />
                {practiceLabel}
              </button>
            )}
          </div>
        )}
        {p.keptStars > 0 && clock.ready && (
          <p className="sky-kept"><StarIcon size={16} /> {p.keptStars === 1 ? 'Your star from the jar rides with Santa.' : `A star from your jar of ${p.keptStars} rides with Santa.`}</p>
        )}
      </div>

      <div className="sky-right">
        {/* Times are in the viewer's own zone, so this renders only once the browser clock runs. */}
        {clock.ready ? (
          <SantaStatus state={state} now={clock.now} practicing={clock.practicing} home={p.statusHome} />
        ) : <div className="h-[132px]" />}
      </div>
    </section>
  );
}
