'use client';

/**
 * The sky board over the village, one small handcrafted thing per mood:
 *   December     "13 sleeps until Christmas" with one little sleeping moon per
 *                sleep (countable without reading, in neat balanced rows), and a
 *                brass-rimmed plaque with the exact takeoff countdown (days,
 *                hours, minutes) and the takeoff time in the viewer's own zone.
 *   Christmas Eve "Santa is flying!" with a live light.
 *   After        "Santa is home safe!"
 *   Bedtime      the goodnight card (small, so the sky stays the sky).
 */
import { forwardRef, useEffect, useState } from 'react';
import { TAKEOFF } from '@/lib/santa/route';
import { countdownParts, timeIn } from '@/components/santa/format';
import { rowsOf } from '@/lib/village/frame';

function SleepyMoon({ i }: { i: number }) {
  const id = `sm${i}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="70%" stopColor="#ffd76a" />
          <stop offset="100%" stopColor="#d9962a" />
        </radialGradient>
      </defs>
      {/* A crescent: a disc with a bite taken out. */}
      <path d="M15.5 3.2A9 9 0 1 0 20.8 16 7.4 7.4 0 0 1 15.5 3.2Z" fill={`url(#${id})`} stroke="#8a5a12" strokeWidth="0.8" />
      {/* A closed, sleeping eye and a rosy cheek. */}
      <path d="M8.2 12.6q1.5 1.3 3 0" fill="none" stroke="#6b3a06" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="8.6" cy="15" r="1.1" fill="#ff9a8a" opacity="0.7" />
    </svg>
  );
}

/** The page's clock, pinned by ?t= (and ticking with &run=1) like the tracker's; minutes are enough here. */
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('t');
    const at = t ? Date.parse(t) : NaN;
    const since = Date.now();
    const read = () => (Number.isFinite(at) ? (q.get('run') === '1' ? at + (Date.now() - since) : at) : Date.now());
    setNow(read());
    const id = window.setInterval(() => setNow(read()), 10_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function Plaque() {
  const now = useNow();
  if (now === null || now >= TAKEOFF) return null;
  const cd = countdownParts(TAKEOFF - now);
  const at = timeIn(TAKEOFF);
  const tiles = [[cd.days, cd.days === 1 ? 'day' : 'days'], [cd.hours, cd.hours === 1 ? 'hour' : 'hours'], [cd.minutes, 'min']] as const;
  return (
    <div
      className="v-plaque"
      role="timer"
      aria-label={`Santa's sleigh takes off in ${cd.days} days, ${cd.hours} hours and ${cd.minutes} minutes: Christmas Eve at ${at}, your time`}
    >
      <span className="v-plaque-bolt l" aria-hidden="true" />
      <span className="v-plaque-bolt r" aria-hidden="true" />
      <span className="v-plaque-head" aria-hidden="true">Sleigh takeoff in</span>
      <span className="v-plaque-tiles" aria-hidden="true">
        {tiles.map(([v, label]) => (
          <span key={label} className="v-plaque-tile"><b>{v}</b><i>{label}</i></span>
        ))}
      </span>
      {/* Two pieces that never break inside: 'Christmas Eve ·' and '4:40 AM your time', centred on any line. */}
      <span className="v-plaque-when" aria-hidden="true"><span>Christmas Eve ·</span> <span>{at.replace(/ /g, '\u00a0')} <small>your time</small></span></span>
    </div>
  );
}

interface Props {
  mood: 'december' | 'eve' | 'after';
  sleeps: number | null;
  bedtime: boolean;
  name: string;
  /** Short landscape: one compact line. */
  short: boolean;
  /** Little room: the words sit beside the number on two lines. */
  narrow?: boolean;
  /** Moons per row the board has room for. */
  perRow: number;
  style?: React.CSSProperties;
}

export const SkyBoard = forwardRef<HTMLDivElement, Props>(function SkyBoard({ mood, sleeps, bedtime, name, short, narrow, perRow, style }, ref) {
  let body: React.ReactNode = null;
  if (bedtime) {
    body = (
      <div role="status" className="v-goodnight">
        <p className="v-goodnight-title"><span aria-hidden="true">☾ </span>{name ? `It's bedtime, ${name}!` : "It's bedtime!"}</p>
        <p>Santa only stops at houses where everyone is fast asleep. Rudolph will keep watch.</p>
      </div>
    );
  } else if (mood === 'eve') {
    body = (
      <div className="v-mood-plaque eve" role="status">
        <span className="v-live" aria-hidden="true"><i />Live</span>
        <p className="v-mood-title">Santa is flying!</p>
        <p className="v-mood-sub">Touch the sky to find him</p>
      </div>
    );
  } else if (mood === 'after') {
    body = (
      <div className="v-mood-plaque after">
        <p className="v-mood-title">Santa is home safe!</p>
        <p className="v-mood-sub">Fly the whole night again with the sleigh</p>
      </div>
    );
  } else if (sleeps !== null && sleeps > 0) {
    const label = `${sleeps} ${sleeps === 1 ? 'sleep' : 'sleeps'} until Christmas`;
    const rows = rowsOf(Math.min(sleeps, 25), perRow);
    let k = 0;
    body = (
      <>
        <div className="v-sleeps" role="img" aria-label={label}>
          <p className="v-sleeps-line" aria-hidden="true">
            <span className="v-sleeps-n">{sleeps}</span>
            <span className="v-sleeps-words">{sleeps === 1 ? 'sleep' : 'sleeps'} until Christmas</span>
          </p>
          <span className="v-sleeps-rows" aria-hidden="true">
            {rows.map((n, r) => (
              <span key={r} className="v-sleeps-row">
                {Array.from({ length: n }, () => { k += 1; return <SleepyMoon key={k} i={k} />; })}
              </span>
            ))}
          </span>
        </div>
        <Plaque />
      </>
    );
  }
  return (
    <div ref={ref} className={`v-board ${short ? 'short' : ''} ${narrow ? 'narrow' : ''}`} style={style}>
      {body}
    </div>
  );
});
