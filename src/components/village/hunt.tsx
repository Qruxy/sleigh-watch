'use client';

/**
 * The hidden-sparkles hunt (kept from the shipped workshop): touch the star jar
 * and five sparkles hide in the painted village (the Post Office sign, the flag,
 * the chimney, the horseshoe, the reindeer on the stable roof). Each one found
 * chimes, says something, and flies into the star jar; finding them all stamps
 * the Star Finder postmark. Found ones are remembered for this visit
 * (sessionStorage sleighwatch-sparkles-v1), as before.
 */
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { HUNT, type Pt } from '@/lib/village/layers';

export const FOUND_KEY = 'sleighwatch-sparkles-v1';

export function useHunt() {
  const [on, setOn] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(FOUND_KEY) ?? '[]') as unknown;
      if (Array.isArray(v)) setFound(v.filter((x): x is string => typeof x === 'string' && HUNT.some((h) => h.id === x)));
    } catch { /* nothing found yet */ }
  }, []);
  const save = (next: string[]) => {
    setFound(next);
    try { if (next.length) sessionStorage.setItem(FOUND_KEY, JSON.stringify(next)); else sessionStorage.removeItem(FOUND_KEY); } catch { /* this view only */ }
  };
  const done = found.length >= HUNT.length;
  /** The jar was touched: start (or, when every sparkle was found, hide them all again). */
  const start = useCallback(() => {
    setOn(true);
    setFound((f) => {
      if (f.length < HUNT.length) return f;
      try { sessionStorage.removeItem(FOUND_KEY); } catch { /* fine */ }
      return [];
    });
  }, []);
  /** Returns true when this was the last one. */
  const find = (id: string): 'new' | 'last' | 'again' => {
    if (found.includes(id)) return 'again';
    const next = [...found, id];
    save(next);
    return next.length >= HUNT.length ? 'last' : 'new';
  };
  const again = () => { save([]); setOn(true); };
  const stop = () => setOn(false);
  return { on, found, done, start, find, again, stop };
}

/** One hidden sparkle: a real button, at least 48 px, on a painted detail (`at`: plate %, from the village layout). */
export function Sparkle({ i, at: p, got, size, onTap }: { id: string; i: number; at: Pt; got: boolean; size: number; onTap: (e: React.MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <button
      type="button"
      data-hot
      className={`v-sparkle ${got ? 'got' : ''}`}
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, animationDelay: `${(i * 0.7) % 3}s`, zIndex: 6 }}
      aria-label={got ? `Sparkle ${i + 1}, found` : `Hidden sparkle ${i + 1}`}
      onClick={onTap}
    >
      <i className="v-sparkle-glint" aria-hidden="true" />
    </button>
  );
}

/** The hunt's own little board, in the sky board's place while hunting. */
export const HuntBoard = forwardRef<HTMLDivElement, { found: number; total: number; said: string | null; onAgain: () => void; onStop: () => void; style?: React.CSSProperties; short: boolean; narrow?: boolean }>(
  function HuntBoard({ found, total, said, onAgain, onStop, style, short, narrow }, ref) {
    const done = found >= total;
    // 'Hide them again' disappears once pressed: focus moves on to the button that stays ('Stop looking').
    const stopBtn = useRef<HTMLButtonElement>(null);
    const again = () => {
      onAgain();
      requestAnimationFrame(() => stopBtn.current?.focus({ preventScroll: true }));
    };
    return (
      <div ref={ref} className={`v-board ${short ? 'short' : ''} ${narrow ? 'narrow' : ''}`} style={style}>
        <div className="v-hunt" role="status">
          <p className="v-hunt-title">{done ? 'You found every sparkle!' : 'Find the hidden sparkles!'}</p>
          <p className="v-hunt-dots" aria-label={`${found} of ${total} hidden sparkles found`}>
            {Array.from({ length: total }, (_, i) => <i key={i} className={i < found ? 'got' : ''} aria-hidden="true" />)}
            <span aria-hidden="true">{found} of {total}</span>
          </p>
          {said && <p className="v-hunt-said">{said}</p>}
          <span className="v-hunt-actions">
            {done && <button type="button" className="v-hunt-btn gold" onClick={again}>Hide them again</button>}
            <button ref={stopBtn} type="button" className="v-hunt-btn" onClick={onStop}>{done ? 'Done' : 'Stop looking'}</button>
          </span>
        </div>
      </div>
    );
  },
);
