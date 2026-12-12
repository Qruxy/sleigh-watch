'use client';

/**
 * A string of old-fashioned C9 Christmas bulbs hanging in swags. They
 * twinkle on their own; a tap makes one flash and (with sounds on) ring a
 * bell note, so a child can play the string like a xylophone.
 */
import { useRef } from 'react';
import { play } from '@/lib/sound';

const COLORS = ['#ff3b47', '#ffc61a', '#2fe07a', '#3fa9ff', '#ff8a1f'] as const;
// A pentatonic scale, so any run of taps sounds like a tune.
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

interface Props {
  /** How many swags the wire hangs in. */
  swags?: number;
  /** Bulbs per swag. */
  per?: number;
  /** Height of the sag in px. */
  sag?: number;
  className?: string;
  /** Let children tap the bulbs (off for purely decorative strings). */
  playable?: boolean;
}

export function BulbLights({ swags = 4, per = 5, sag = 26, className = '', playable = true }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const top = 6;
  // Wire path in a 1000-wide box; bulbs sit at fractions along it.
  const W = 1000;
  const H = top + sag + 4;
  let d = `M0 ${top}`;
  for (let s = 0; s < swags; s++) {
    const x0 = (s / swags) * W;
    const x1 = ((s + 1) / swags) * W;
    d += ` Q${(x0 + x1) / 2} ${top + sag * 2} ${x1} ${top}`;
  }
  const bulbs: { x: number; y: number; tilt: number; i: number }[] = [];
  let i = 0;
  for (let s = 0; s < swags; s++) {
    for (let k = 0; k < per; k++) {
      const u = (k + 0.5) / per; // position inside the swag
      const x = (s + u) / swags;
      const y = top + sag * 4 * u * (1 - u); // the quadratic's curve, exactly
      const slope = sag * 4 * (1 - 2 * u) / (W / swags);
      bulbs.push({ x, y, tilt: Math.atan(slope) * (180 / Math.PI) * 0.6, i: i++ });
    }
  }

  const flash = (el: HTMLElement, n: number) => {
    el.classList.remove('bulb-flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('bulb-flash');
    play('chime', NOTES[n % NOTES.length]);
  };

  return (
    <div ref={root} className={`bulb-string pointer-events-none relative w-full select-none ${className}`} style={{ height: H + 34 }} aria-hidden={!playable}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[var(--h)] w-full overflow-visible" style={{ ['--h' as string]: `${H}px` }}>
        <path d={d} fill="none" stroke="#1d3324" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d={d} fill="none" stroke="#3c5c44" strokeWidth="1" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" opacity="0.7" />
      </svg>
      {bulbs.map((b) => {
        const color = COLORS[b.i % COLORS.length];
        const hideOnPhone = b.i % 2 === 1 ? 'max-sm:hidden' : '';
        const Tag = playable ? 'button' : 'span';
        return (
          <Tag
            key={b.i}
            {...(playable ? { type: 'button' as const, 'aria-label': `Ring bell ${(b.i % NOTES.length) + 1}`, onClick: (e: React.MouseEvent<HTMLElement>) => flash(e.currentTarget, b.i) } : {})}
            className={`bulb pointer-events-auto absolute -translate-x-1/2 ${hideOnPhone} ${playable ? 'cursor-pointer' : ''}`}
            style={{ left: `${b.x * 100}%`, top: b.y - 2, ['--c' as string]: color, ['--delay' as string]: `${(b.i * 0.37) % 2.6}s`, transform: `translateX(-50%) rotate(${b.tilt}deg)` }}
          >
            <span className="bulb-cap" />
            <span className="bulb-glass" />
          </Tag>
        );
      })}
    </div>
  );
}
