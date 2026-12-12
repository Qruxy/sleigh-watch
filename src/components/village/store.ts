'use client';

/**
 * Small things the village remembers on this device only (localStorage):
 * whether the tree is lit, how many stars are in the star jar, and which
 * places the child has visited (so Pip can suggest the next one).
 */
import { useSyncExternalStore } from 'react';
import type { PlaceKey, PlateId } from '@/lib/village/layers';
import { PHONE_QUERY } from '@/lib/village/frame';

export const TREE_KEY = 'sleighwatch-tree-v1';
export const STARS_KEY = 'sleighwatch-stars-v1';
export const VISITED_KEY = 'sleighwatch-visited-v1';
const EVENT = 'sleighwatch-village-store';

function get(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function put(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage blocked: this visit only */ }
  mem.set(key, value);
  window.dispatchEvent(new Event(EVENT));
}
const mem = new Map<string, string | null>();
function read(key: string): string | null {
  if (!mem.has(key)) mem.set(key, get(key));
  return mem.get(key) ?? null;
}
function subscribe(fn: () => void) {
  const h = () => { mem.clear(); fn(); };
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', h);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', h); };
}

export function useTreeLit(): boolean {
  return useSyncExternalStore(subscribe, () => read(TREE_KEY) === '1', () => false);
}
export function lightTree() { put(TREE_KEY, '1'); }

export function useStars(): number {
  return useSyncExternalStore(subscribe, () => Math.max(0, Math.min(999, Number(read(STARS_KEY)) || 0)), () => 0);
}
export function addStar(): number {
  const n = Math.min(999, (Number(read(STARS_KEY)) || 0) + 1);
  put(STARS_KEY, String(n));
  return n;
}

export function visited(): PlaceKey[] {
  try {
    const v = JSON.parse(read(VISITED_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? (v.filter((x) => typeof x === 'string') as PlaceKey[]) : [];
  } catch { return []; }
}
export function markVisited(key: string) {
  const v = visited();
  if (v.includes(key as PlaceKey)) return;
  put(VISITED_KEY, JSON.stringify([...v, key].slice(-20)));
}

/** Which plate is showing: the tall one up to a little wider than square, the wide one beyond (frame.ts). */
const PORTRAIT = PHONE_QUERY;
function subscribePlate(fn: () => void) {
  const mq = window.matchMedia(PORTRAIT);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
}
export function usePlate(): PlateId {
  return useSyncExternalStore(subscribePlate, () => (window.matchMedia(PORTRAIT).matches ? 'phone' : 'wide'), () => 'wide');
}
export function currentPlate(): PlateId {
  return window.matchMedia(PORTRAIT).matches ? 'phone' : 'wide';
}

/** The link ids of the places that exist right now (the calendar only before Christmas Eve, the grown-up
 *  rooms only in grown-up mode), published by Places for the header's keyboard list. null: not known yet. */
const ANCHORS_EVENT = 'sleighwatch-place-anchors';
let anchors: ReadonlySet<string> | null = null;
let anchorsSig = '';
export function publishPlaceAnchors(ids: string[]) {
  const sig = [...ids].sort().join(',');
  if (anchors && sig === anchorsSig) return;
  anchorsSig = sig;
  anchors = new Set(ids);
  window.dispatchEvent(new Event(ANCHORS_EVENT));
}
function subscribeAnchors(fn: () => void) {
  window.addEventListener(ANCHORS_EVENT, fn);
  return () => window.removeEventListener(ANCHORS_EVENT, fn);
}
export function usePlaceAnchors(): ReadonlySet<string> | null {
  return useSyncExternalStore(subscribeAnchors, () => anchors, () => null);
}
