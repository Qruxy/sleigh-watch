'use client';

/**
 * Soft sounds, made on the device with Web Audio (no files, nothing loaded).
 * Off until a grown-up or child switches them on with the bell button; the
 * choice is kept on this device. Nothing ever plays by itself: every sound
 * answers a tap, a wave or a flight the child started.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'sleighwatch-sound-v1';
const EVENT = 'sleighwatch-sound';

let on: boolean | null = null;
function read(): boolean {
  try { return localStorage.getItem(KEY) === 'on'; } catch { return false; }
}
export function soundOn(): boolean { return (on ??= read()); }

export function setSound(next: boolean) {
  on = next;
  try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* storage blocked: this visit only */ }
  window.dispatchEvent(new Event(EVENT));
  if (next) play('chime', 784);
}

function subscribe(fn: () => void) {
  const h = () => { on = read(); fn(); };
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', h);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', h); };
}

export function useSound(): boolean {
  return useSyncExternalStore(subscribe, soundOn, () => false);
}

/** Asked when a sound was wanted but sound is off; the bell button listens and glows once. */
export const SOUND_HINT = 'sleighwatch-sound-hint';

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function bell(c: AudioContext, freq: number, at: number, level = 0.16, length = 1.4) {
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(level, at + 0.008);
  out.gain.exponentialRampToValueAtTime(0.0001, at + length);
  out.connect(c.destination);
  // A bell: the note plus quieter, slightly inharmonic overtones.
  for (const [mult, lv] of [[1, 1], [2.76, 0.35], [5.4, 0.12], [8.93, 0.05]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    g.gain.value = lv;
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + length + 0.05);
  }
}

/** A short burst of filtered noise: a puff, a whoosh or a munch. */
function noise(c: AudioContext, at: number, dur: number, from: number, to: number, level: number, q = 0.8) {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + dur * 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(at);
  src.stop(at + dur);
}

export type SoundKind = 'chime' | 'jingle' | 'whoosh' | 'munch' | 'stamp' | 'sparkle' | 'nope';

/**
 * Play one sound if sound is on. `freq` tunes chimes. Returns false when
 * sound is off (callers may hint at the bell button).
 */
export function play(kind: SoundKind, freq = 880): boolean {
  if (!soundOn()) {
    window.dispatchEvent(new Event(SOUND_HINT));
    return false;
  }
  const c = audio();
  if (!c) return false;
  const t = c.currentTime + 0.01;
  switch (kind) {
    case 'chime':
      bell(c, freq, t);
      break;
    case 'sparkle':
      [1, 1.25, 1.5, 2].forEach((m, i) => bell(c, freq * m, t + i * 0.07, 0.08, 0.9));
      break;
    case 'jingle':
      // Sleigh bells: a cluster of small, bright, slightly detuned bells, shaken twice.
      for (let shake = 0; shake < 2; shake++) {
        for (let i = 0; i < 6; i++) bell(c, 2100 + Math.random() * 900, t + shake * 0.22 + Math.random() * 0.06, 0.035, 0.35);
        noise(c, t + shake * 0.22, 0.12, 6000, 9000, 0.03, 2);
      }
      break;
    case 'whoosh':
      noise(c, t, 0.9, 300, 2400, 0.12, 0.7);
      break;
    case 'munch':
      for (let i = 0; i < 3; i++) noise(c, t + i * 0.13, 0.08, 900, 500, 0.14, 1.4);
      break;
    case 'stamp':
      noise(c, t, 0.12, 200, 90, 0.35, 0.6);
      bell(c, 1568, t + 0.12, 0.06, 0.6);
      break;
    case 'nope':
      bell(c, 330, t, 0.07, 0.4);
      bell(c, 294, t + 0.14, 0.07, 0.5);
      break;
  }
  return true;
}
