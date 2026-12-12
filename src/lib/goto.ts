'use client';

/**
 * Go to a part of the page by its id. Places inside the North Pole Village
 * live in rooms that are shown one at a time, so the village opens the right
 * room first; anything else (the globe, the top) simply scrolls.
 */
export const GOTO_EVENT = 'sleighwatch-goto';

export interface GotoDetail {
  id: string;
  /** Set by the village when it opened a room for this id. */
  handled: boolean;
}

function smooth(): ScrollBehavior {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  } catch {
    return 'auto';
  }
}

export function goTo(id: string) {
  const clean = id.replace(/^#/, '');
  if (!clean) return;
  const detail: GotoDetail = { id: clean, handled: false };
  window.dispatchEvent(new CustomEvent<GotoDetail>(GOTO_EVENT, { detail }));
  if (!detail.handled) document.getElementById(clean)?.scrollIntoView({ behavior: smooth(), block: 'start' });
}
