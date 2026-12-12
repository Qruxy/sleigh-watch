'use client';

/**
 * Go to a part of the page by its id. Every place in the North Pole Village
 * (the Sky with the globe, the Post Office, the Stable ...) opens over the
 * village, so the village opens the right place first and glides into it
 * from `origin` (a point on the screen, the spot the child tapped);
 * anything else simply scrolls.
 */
export const GOTO_EVENT = 'sleighwatch-goto';

export interface GotoDetail {
  id: string;
  /** Set by the village when it opened a place for this id. */
  handled: boolean;
  /** Where on the screen the glide starts (client pixels). */
  origin?: { x: number; y: number };
  /** Extra: the child's kept star rides along into the Sky. */
  trail?: boolean;
}

function smooth(): ScrollBehavior {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  } catch {
    return 'auto';
  }
}

export function goTo(id: string, opts: { origin?: { x: number; y: number }; trail?: boolean } = {}) {
  const clean = id.replace(/^#/, '');
  if (!clean) return;
  const detail: GotoDetail = { id: clean, handled: false, ...opts };
  window.dispatchEvent(new CustomEvent<GotoDetail>(GOTO_EVENT, { detail }));
  if (!detail.handled) document.getElementById(clean)?.scrollIntoView({ behavior: smooth(), block: 'start' });
}
