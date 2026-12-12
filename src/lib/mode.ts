'use client';

/**
 * Kid mode (the default) shows only the magic; grown-up mode adds the elf
 * ideas, bedtime plans, settings, privacy and money. The choice is kept on
 * this device. Grown-up mode is behind a small check a young child cannot
 * pass (see GrownUpGate).
 */
import { useSyncExternalStore } from 'react';

export type Mode = 'kid' | 'grown';
const KEY = 'sleighwatch-mode-v1';
const EVENT = 'sleighwatch-mode';

function read(): Mode {
  try { return localStorage.getItem(KEY) === 'grown' ? 'grown' : 'kid'; } catch { return 'kid'; }
}

export function setMode(m: Mode) {
  try { localStorage.setItem(KEY, m); } catch { /* storage blocked: this visit only */ }
  memo = m;
  window.dispatchEvent(new Event(EVENT));
}

let memo: Mode | null = null;
function subscribe(fn: () => void) {
  const on = () => { memo = read(); fn(); };
  window.addEventListener(EVENT, on);
  window.addEventListener('storage', on);
  return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
}

/** The current mode. The server and first paint are always kid mode. */
export function useMode(): Mode {
  return useSyncExternalStore(subscribe, () => (memo ??= read()), () => 'kid');
}

/** Ask for the grown-up check; the gate listens for this. */
export function askGrownUp(then?: string) {
  window.dispatchEvent(new CustomEvent('sleighwatch-gate', { detail: then ?? null }));
}
