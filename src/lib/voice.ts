/**
 * Character voices: Santa (deep, slow, warm), elves (high and quick) and
 * reindeer (bright), using the browser's own speech, so nothing is sent
 * anywhere; how it sounds depends on the voices the device has. A script plays line by line and tells
 * listeners which line is being read, so the page can highlight it.
 */
export type Role = 'santa' | 'elf' | 'reindeer' | 'narrator';
export interface Line { who: Role; text: string }

const STYLE: Record<Role, { pitch: number; rate: number; prefer: RegExp; gender: 'male' | 'female' | 'any' }> = {
  santa: { pitch: 0.55, rate: 0.84, prefer: /daniel|arthur|fred|aaron|alex|guy|davis|christopher|ryan|george|uk english male|male/i, gender: 'male' },
  elf: { pitch: 1.75, rate: 1.12, prefer: /samantha|karen|tessa|moira|aria|jenny|ana|zira|libby|sonia|female|us english/i, gender: 'female' },
  reindeer: { pitch: 1.35, rate: 1.02, prefer: /samantha|karen|serena|aria|jenny|female/i, gender: 'female' },
  narrator: { pitch: 1, rate: 0.95, prefer: /natural|enhanced|premium|google|samantha|daniel/i, gender: 'any' },
};

const FEMALE = /samantha|karen|tessa|moira|serena|victoria|fiona|aria|jenny|ana|zira|libby|sonia|female|kate|susan|allison|ava|nicky/i;

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/* ---------- device speech ---------- */

function english(): SpeechSynthesisVoice[] {
  return window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
}

function voiceFor(role: Role): SpeechSynthesisVoice | undefined {
  const all = english();
  if (!all.length) return undefined;
  const s = STYLE[role];
  const good = (v: SpeechSynthesisVoice) => /natural|enhanced|premium|neural|online/i.test(v.name);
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

function sayOnDevice(line: Line): Promise<void> {
  return new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(line.text.replace(/[“”"]/g, ''));
    const s = STYLE[line.who];
    const v = voiceFor(line.who);
    if (v) u.voice = v;
    u.lang = v?.lang ?? 'en-US';
    u.pitch = s.pitch;
    u.rate = s.rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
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
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  emit(null, -1);
}

export function speakingId(): string | null { return current?.id ?? null; }

/** Play a script; `id` names it so a button can show Stop while it plays. Call from a tap. */
export async function speak(id: string, lines: Line[]): Promise<void> {
  if (!canSpeak()) return;
  stopSpeaking();
  const mine = ++token;
  current = { id };
  emit(id, -1);
  await voicesReady();
  for (let i = 0; i < lines.length; i++) {
    if (token !== mine) return;
    emit(id, i);
    await sayOnDevice(lines[i]);
    if (token === mine && i < lines.length - 1 && lines[i + 1].who !== lines[i].who) await new Promise((r) => setTimeout(r, 250));
  }
  if (token === mine) { current = null; emit(null, -1); }
}
