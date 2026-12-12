'use client';

/**
 * Ambient life laid over the painting, never darkening it: bulbs twinkling on
 * the real roofs and the tree, window glows, lamp flicker, chimney smoke, the
 * aurora shimmer, twinkling stars and falling snow. When the tree star is
 * touched, a ripple runs outward from that point: each bulb flares as the
 * wave reaches it and the windows wake one after another.
 * Both plates' lights are rendered; CSS shows the ones for the plate in view.
 */
import { memo, useMemo } from 'react';
import * as L from '@/lib/village/layers';

export interface Ripple {
  n: number;
  plate: L.PlateId;
  /** Where the wave starts, % of that plate. */
  origin: L.Pt;
  palette: number;
}

/** Light colours cycle with each touch, so it is never the same twice. */
export const PALETTES = [
  ['#ffd76a', '#ffe9a8', '#ffc24a'],
  ['#ff5a5a', '#5de38a', '#ffd76a'],
  ['#8fd3ff', '#ffffff', '#c7b8ff'],
  ['#ff7ac8', '#ffd76a', '#6ee7ff', '#9dff8a'],
];

/** Stable pseudo-random numbers, so the server and the browser agree. */
const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;

interface Props {
  lit: boolean;
  ripple: Ripple | null;
  bedtime: boolean;
  reducedMotion: boolean;
  /** Sky twinkles to leave out on this screen, as "plate:i,j" (a word, button or the moon is there). */
  starsOff?: string;
}

function PlateLights({ plate, lit, ripple }: { plate: L.PlateId; lit: boolean; ripple: Ripple | null }) {
  const dots = useMemo(() => {
    const roof = L.ROOFS[plate].flatMap((line) => L.along(line, L.DOT_STEP[plate], L.ASPECT[plate]));
    return [...L.treeDots(plate), ...roof];
  }, [plate]);
  const mine = ripple && ripple.plate === plate ? ripple : null;
  const palette = PALETTES[(mine?.palette ?? 0) % PALETTES.length];
  // Delay grows with distance from the touch: about 9 ms per % of the plate height.
  const delay = (p: L.Pt) => (mine ? Math.round(L.plateDistance(plate, p, mine.origin) * 9) : 0);
  const dotSize = plate === 'wide' ? 0.009 : 0.02;
  return (
    <div key={mine ? `r${mine.n}` : 'still'} className={`v-amb ${plate === 'wide' ? 'only-wide' : 'only-phone'} ${lit ? 'v-lit' : ''} ${mine ? 'v-ripple' : ''}`}>
      {L.WINDOWS[plate].map((w, i) => (
        <i
          key={`w${i}`}
          className="v-win"
          style={{ left: `${w.x - w.w / 2}%`, top: `${w.y - w.h / 2}%`, width: `${w.w}%`, height: `${w.h}%`, ['--td' as string]: `${-rnd(i, 3) * 5}s`, ['--d' as string]: `${delay(w)}ms` }}
        />
      ))}
      {L.LAMPS[plate].map((p, i) => (
        <i key={`l${i}`} className="v-lamp" style={{ left: `${p.x}%`, top: `${p.y}%`, ['--td' as string]: `${-rnd(i, 5) * 3.4}s` }} />
      ))}
      {dots.map((p, i) => (
        <i
          key={`d${i}`}
          className="v-dot"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            ['--dot' as string]: String(dotSize),
            ['--c' as string]: palette[i % palette.length],
            ['--tw' as string]: `${2.2 + rnd(i, 1) * 2.4}s`,
            ['--td' as string]: `${-rnd(i, 2) * 4}s`,
            ['--d' as string]: `${delay(p)}ms`,
          }}
        />
      ))}
      <i className="v-star-halo" style={{ left: `${L.STAR[plate].x}%`, top: `${L.STAR[plate].y}%` }} />
    </div>
  );
}

function PlateSky({ plate, starsOff }: { plate: L.PlateId; starsOff: string }) {
  const a = L.AURORA[plate];
  const [offPlate, list] = starsOff.split(':');
  const off = new Set(offPlate === plate && list ? list.split(',').map(Number) : []);
  return (
    <div className={`v-amb ${plate === 'wide' ? 'only-wide' : 'only-phone'}`}>
      <i className="v-aurora" style={{ left: `${a.x - a.w / 2}%`, top: `${a.y - a.h / 2}%`, width: `${a.w}%`, height: `${a.h}%` }} />
      {/* Each twinkle sits on a star painted into the sky. Where a word or button is over it on this screen,
          the twinkle stays out and the painted star under it is softened (v-star-hush), so nothing sparkles
          through a label. */}
      {L.SKY_STARS[plate].map((p, i) => off.has(i) ? null : (
        <i key={i} className="v-star" style={{ left: `${p.x}%`, top: `${p.y}%`, ['--td' as string]: `${-rnd(i, 7) * 3.6}s` }} />
      ))}
      {L.SMOKE[plate].map((p, i) => (
        <span key={i} className="v-smoke" style={{ left: `${p.x}%`, top: `${p.y}%` }}><i style={{ animationDelay: `${-rnd(i, 9) * 7}s` }} /><i /><i /></span>
      ))}
    </div>
  );
}

/** The painted stars under a word or button on this screen, softened (shown with or without motion). */
function PlateHush({ plate, starsOff }: { plate: L.PlateId; starsOff: string }) {
  const [offPlate, list] = starsOff.split(':');
  if (offPlate !== plate || !list) return null;
  return (
    <div className={`v-amb ${plate === 'wide' ? 'only-wide' : 'only-phone'}`}>
      {list.split(',').map(Number).map((i) => {
        const p = L.SKY_STARS[plate][i];
        return p ? <i key={i} className="v-star-hush" style={{ left: `${p.x}%`, top: `${p.y}%` }} /> : null;
      })}
    </div>
  );
}

/** Lights and sky life inside the plate (moves with it). Re-rendered only when its props change. */
export const Ambient = memo(function Ambient({ lit, ripple, bedtime, reducedMotion, starsOff = '' }: Props) {
  return (
    <div aria-hidden="true" className="v-amb">
      {!reducedMotion && !bedtime && <><PlateSky plate="wide" starsOff={starsOff} /><PlateSky plate="phone" starsOff={starsOff} /></>}
      <PlateHush plate="wide" starsOff={starsOff} />
      <PlateHush plate="phone" starsOff={starsOff} />
      <PlateLights plate="wide" lit={lit} ripple={ripple} />
      <PlateLights plate="phone" lit={lit} ripple={ripple} />
    </div>
  );
});

/** Falling snow over the whole stage, at two depths. */
export function Snow() {
  return (
    <div aria-hidden="true" className="v-amb" style={{ zIndex: 6 }}>
      <i className="v-snow far" />
      <i className="v-snow near" />
    </div>
  );
}
