/**
 * Character voices. Fixed lines (advent doors, reindeer radio) play clips
 * recorded ahead of time in each character's own voice (public/voice,
 * made by stages/02b_voices). Anything else, like a child's own letter,
 * may use only a voice the browser identifies as local. A script plays line by line and tells
 * listeners which line is being read, so the page can highlight it.
 */
import CLIPS from './voice-clips.json';
import { asset } from './asset';

export type Role = 'santa' | 'elf' | 'reindeer' | 'narrator';
export interface Line { who: Role; text: string }

const STYLE: Record<Role, { pitch: number; rate: number; prefer: RegExp; gender: 'male' | 'female' | 'any' }> = {
  santa: { pitch: 0.55, rate: 0.84, prefer: /daniel|arthur|fred|aaron|alex|guy|davis|christopher|ryan|george|uk english male|male/i, gender: 'male' },
  elf: { pitch: 1.75, rate: 1.12, prefer: /samantha|karen|tessa|moira|aria|jenny|ana|zira|libby|sonia|female|us english/i, gender: 'female' },
  reindeer: { pitch: 1.1, rate: 1.0, prefer: /samantha|karen|serena|aria|jenny|female/i, gender: 'female' },
  narrator: { pitch: 1, rate: 0.95, prefer: /natural|enhanced|premium|google|samantha|daniel/i, gender: 'any' },
};

const FEMALE = /samantha|karen|tessa|moira|serena|victoria|fiona|aria|jenny|ana|zira|libby|sonia|female|kate|susan|allison|ava|nicky/i;

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && (('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) || 'Audio' in window);
}

/* ---------- recorded clips ---------- */

const RECORDED = CLIPS as Record<string, string>;
const KEYS = Object.keys(RECORDED).sort((a, b) => b.length - a.length);
const norm = (t: string) => t.replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim();

/** The recorded clip for a line: the exact line, or a recorded line it begins
 *  with (a radio line that adds the child's name at the end). */
export function clipFor(text: string): string | null {
  const t = norm(text);
  if (typeof RECORDED[t] === 'string') return RECORDED[t];
  const k = KEYS.find((k) => t.startsWith(k) || t.startsWith(k.replace(/[.!?]$/, '')));
  return k ? RECORDED[k] : null;
}

let playing: HTMLAudioElement | null = null;
function playClip(id: string): Promise<boolean> {
  return new Promise((resolve) => {
    const a = new Audio(asset(`/voice/${id}.m4a`));
    playing = a;
    a.onended = () => resolve(true);
    a.onerror = () => resolve(false);
    a.play().catch(() => resolve(false));
  });
}

/* ---------- device speech ---------- */

function english(): SpeechSynthesisVoice[] {
  // Some browsers offer both online and installed voices in the same list.
  // Unknown service type is never sufficient for reading a child's letter.
  return window.speechSynthesis.getVoices().filter((v) => v.localService === true && /^en(?:[-_]|$)/i.test(v.lang));
}

function voiceFor(role: Role): SpeechSynthesisVoice | undefined {
  const all = english();
  if (!all.length) return undefined;
  const s = STYLE[role];
  const good = (v: SpeechSynthesisVoice) => /natural|enhanced|premium|neural/i.test(v.name);
  const byName = all.filter((v) => s.prefer.test(v.name));
  const byGender = s.gender === 'any' ? all : all.filter((v) => (s.gender === 'female') === FEMALE.test(v.name));
  return byName.find(good) ?? byName[0] ?? byGender.find(good) ?? byGender[0] ?? all[0];
}

let voicesWait: Promise<void> | null = null;
function voicesReady(): Promise<void> {
  if (!voicesWait) {
    voicesWait = new Promise((resolve) => {
      if (window.speechSynthesis.getVoices().length) return resolve();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => resolve(), { once: true });
      window.setTimeout(resolve, 1200);
    });
  }
  return voicesWait;
}

function sayOnDevice(line: Line): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    // An unspecified voice can select the browser's remote default.
    const v = voiceFor(line.who);
    if (!v) { resolve(false); return; }
    const u = new SpeechSynthesisUtterance(line.text.replace(/[“”"]/g, ''));
    const s = STYLE[line.who];
    u.voice = v;
    u.lang = v.lang;
    u.pitch = s.pitch;
    u.rate = s.rate;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    window.speechSynthesis.speak(u);
  });
}

/* ---------- playing a script ---------- */

type Listener = (state: { id: string | null; line: number }) => void;
const listeners = new Set<Listener>();
let current: { id: string } | null = null;
let token = 0;
export function onSpeech(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function emit(id: string | null, line: number) { for (const l of listeners) l({ id, line }); }

export function stopSpeaking() {
  token++;
  current = null;
  if (playing) { playing.pause(); playing = null; }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  emit(null, -1);
}

export function speakingId(): string | null { return current?.id ?? null; }

/** Play a script; `id` names it so a button can show Stop while it plays. Call from a tap. */
export async function speak(id: string, lines: Line[]): Promise<'unavailable' | void> {
  if (!canSpeak()) return 'unavailable';
  stopSpeaking();
  const mine = ++token;
  current = { id };
  emit(id, -1);
  try {
    for (let i = 0; i < lines.length; i++) {
      if (token !== mine) return;
      emit(id, i);
      const clip = clipFor(lines[i].text);
      const played = clip && 'Audio' in window && await playClip(clip);
      if (!played && token === mine) {
        if (!('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window)) return 'unavailable';
        await voicesReady();
        if (token !== mine) return;
        const read = await sayOnDevice(lines[i]);
        if (!read && token === mine) return 'unavailable';
      }
      if (token === mine && i < lines.length - 1 && lines[i + 1].who !== lines[i].who) await new Promise((r) => setTimeout(r, 250));
    }
  } catch {
    if (token === mine) return 'unavailable';
  } finally {
    if (token === mine) { current = null; emit(null, -1); }
  }
}
