'use client';

/**
 * The tracker's clock. Real time by default; a practice flight replays the
 * whole night in PRACTICE_SECONDS; `?t=2026-12-25T05:30:00Z` pins the clock
 * (for testing and for screenshots), `&run=1` lets a pinned clock tick.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { HOME, TAKEOFF } from '@/lib/santa/route';

export const PRACTICE_SECONDS = 90;

export interface SantaClock {
  now: number;
  /** False on the server render and the first client render (clock not started). */
  ready: boolean;
  practicing: boolean;
  /** True when the clock moves with real time (not pinned to one instant). */
  running: boolean;
  /** 0..1 progress through a practice flight. */
  practiceProgress: number;
  /** A practice flight is held still so a child can look around. */
  paused: boolean;
  /** The last practice flight flew all the way home (cleared by the next start). */
  practiceDone: boolean;
  startPractice: () => void;
  stopPractice: () => void;
  pausePractice: () => void;
  resumePractice: () => void;
}

function readPinned(): { at: number; run: boolean } | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  const t = q.get('t');
  if (!t) return null;
  const at = Date.parse(t);
  return Number.isFinite(at) ? { at, run: q.get('run') === '1' } : null;
}

export function useSantaClock(): SantaClock {
  // A fixed start keeps the server HTML and the first client render identical
  // (no hydration mismatch); the real time arrives in the effect below.
  const [now, setNow] = useState(TAKEOFF - 13 * 86_400_000);
  const [ready, setReady] = useState(false);
  const [practiceStart, setPracticeStart] = useState<number | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [practiceDone, setPracticeDone] = useState(false);
  const pinned = useRef<{ at: number; run: boolean; since: number } | null>(null);

  useEffect(() => {
    const p = readPinned();
    if (p) {
      pinned.current = { ...p, since: Date.now() };
      setNow(p.at);
    }
  }, []);

  useEffect(() => {
    let raf = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const realNow = () => {
      const p = pinned.current;
      if (!p) return Date.now();
      return p.run ? p.at + (Date.now() - p.since) : p.at;
    };
    if (practiceStart !== null && pausedAt !== null) {
      // Held still: nothing ticks.
    } else if (practiceStart !== null) {
      const tick = () => {
        const f = Math.min(1, (performance.now() - practiceStart) / (PRACTICE_SECONDS * 1000));
        setNow(TAKEOFF + (HOME - TAKEOFF) * f);
        if (f < 1) raf = requestAnimationFrame(tick);
        else { setPracticeStart(null); setPracticeDone(true); }
      };
      raf = requestAnimationFrame(tick);
    } else {
      setNow(realNow());
      setReady(true);
      timer = setInterval(() => setNow(realNow()), 1000);
    }
    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearInterval(timer);
    };
  }, [practiceStart, pausedAt]);

  const startPractice = useCallback(() => { setPausedAt(null); setPracticeDone(false); setPracticeStart(performance.now()); }, []);
  const stopPractice = useCallback(() => { setPausedAt(null); setPracticeStart(null); }, []);
  const pausePractice = useCallback(() => setPausedAt((p) => p ?? performance.now()), []);
  const resumePractice = useCallback(() => {
    if (pausedAt === null) return;
    // Shift the start by the time spent paused, so the flight carries on from the same spot.
    const held = performance.now() - pausedAt;
    setPracticeStart((s) => (s === null ? s : s + held));
    setPausedAt(null);
  }, [pausedAt]);

  return {
    now,
    ready,
    practicing: practiceStart !== null,
    paused: practiceStart !== null && pausedAt !== null,
    practiceDone,
    pausePractice,
    resumePractice,
    running: !pinned.current || pinned.current.run,
    practiceProgress: practiceStart !== null ? (now - TAKEOFF) / (HOME - TAKEOFF) : 0,
    startPractice,
    stopPractice,
  };
}
