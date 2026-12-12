'use client';

/**
 * Postmarks: a stamp in the child's North Pole postmark book for each thing
 * they really did here (sent a letter, fed the reindeer, found the hidden
 * stars ...). Kept in this browser only, with the day it was earned.
 */
import { useSyncExternalStore } from 'react';

export interface PostmarkDef {
  id: string;
  title: string;
  /** What the child did, for the book and the keepsake. */
  did: string;
  /** A small drawing in the middle of the stamp: an SVG path in a 24 x 24 box. */
  mark: string;
  ink: string;
}

export const POSTMARKS: PostmarkDef[] = [
  { id: 'letter', title: 'Letter Sent', did: 'Wrote a letter to Santa', mark: 'M3 6h18v12H3z M3 6l9 7 9-7', ink: '#b3122b' },
  { id: 'stars', title: 'Star Finder', did: 'Found every hidden sparkle in the North Pole village', mark: 'M12 2.5l2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7z', ink: '#a06a00' },
  { id: 'stable', title: 'Stable Helper', did: 'Fed all nine reindeer their favourite snacks', mark: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z', ink: '#7a3b12' },
  { id: 'wave', title: 'Wave Hello', did: 'Waved at Santa and he waved back', mark: 'M7 21c-2-2-3-5-2.5-8l1-4c.3-1 1.6-.8 1.5.3L7 12l2.2-7c.3-1 1.8-.7 1.6.4L9.8 11l2.6-7.3c.4-1 1.8-.6 1.6.5l-1.6 7 2.5-5.5c.5-1 1.9-.4 1.6.6l-2.4 7.7 1.8-1.7c1-.9 2.3.4 1.5 1.4L13.6 21c-1.9 2-5 2-6.6 0z', ink: '#1d4f91' },
  { id: 'practice', title: 'Test Pilot', did: 'Flew a whole practice flight around the world', mark: 'M2 15c3 2 8 2 12 0l6-4 M5 15l-1 4h14l2-4 M9 11l3-6 3 6', ink: '#12613a' },
  { id: 'advent', title: 'Door Opener', did: 'Opened a door on the North Pole calendar', mark: 'M12 2v20 M3.3 7l17.4 10 M3.3 17l17.4-10 M9.5 3.8L12 6l2.5-2.2 M9.5 20.2L12 18l2.5 2.2', ink: '#5b2a86' },
  { id: 'cam', title: 'On Camera', did: 'Caught Santa reading a letter on the North Pole Cam', mark: 'M3 8h13v9H3z M16 11l5-3v9l-5-3 M7 5.5h5', ink: '#8b1426' },
];

const KEY = 'sleighwatch-postmarks-v1';
const EVENT = 'sleighwatch-postmark';
export const POSTMARK_NEW = 'sleighwatch-postmark-new';

type Book = Record<string, string>;
let memo: Book | null = null;
const EMPTY: Book = {};

function read(): Book {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    if (!v || typeof v !== 'object') return {};
    const out: Book = {};
    for (const p of POSTMARKS) {
      const d = (v as Record<string, unknown>)[p.id];
      if (typeof d === 'string') out[p.id] = d.slice(0, 10);
    }
    return out;
  } catch {
    return {};
  }
}

/** Stamp the book once per postmark; tells the page so it can celebrate. */
export function award(id: string) {
  if (!POSTMARKS.some((p) => p.id === id)) return;
  const book = (memo ??= read());
  if (book[id]) return;
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  memo = { ...book, [id]: day };
  try { localStorage.setItem(KEY, JSON.stringify(memo)); } catch { /* storage blocked: the stamp lasts this visit */ }
  window.dispatchEvent(new Event(EVENT));
  window.dispatchEvent(new CustomEvent(POSTMARK_NEW, { detail: id }));
}

export function clearPostmarks() {
  memo = {};
  try { localStorage.removeItem(KEY); } catch { /* nothing stored */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(fn: () => void) {
  const h = () => { memo = read(); fn(); };
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', h);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', h); };
}

export function usePostmarks(): Book {
  return useSyncExternalStore(subscribe, () => (memo ??= read()), () => EMPTY);
}
