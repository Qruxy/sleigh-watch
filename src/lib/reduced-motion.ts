'use client';

/**
 * The visitor's reduced-motion setting, live: a change in the system setting while the page is open
 * re-renders every user at once. The server and the first paint assume motion is on, so the HTML and
 * the first client render agree; React re-reads the real value right after hydration.
 */
import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(fn: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
}

export function useReducedMotionLive(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
