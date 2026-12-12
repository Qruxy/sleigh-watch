'use client';

/**
 * The Letter Wall: first names, towns and one wish each, from families who
 * chose to share. Off unless NEXT_PUBLIC_WALL_URL points at the wall worker
 * (wall/ in this repo). A grown-up must tick the box; the elves (a person)
 * check every letter before it appears.
 */
import NextImage from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { asset } from '@/lib/asset';
import { PlacePicker } from '@/components/santa/place-picker';
import type { Home } from '@/components/santa/use-spotter';
import '@/components/santa/lodge.css';

const WALL_URL = (process.env.NEXT_PUBLIC_WALL_URL ?? '').replace(/\/$/, '');
const TINTS = ['#fff4d6', '#ffe9e4', '#e9f6ec', '#e8f0ff', '#fff0f6'];
const ROT = [-2.5, 1.5, -1, 2.2, -1.8, 0.8];

interface WallLetter { id: number; name: string; town: string; region: string; wish: string }

export function LetterWall({ name, home, firstWish, reducedMotion }: { name: string; home: Home | null; firstWish: string; reducedMotion: boolean }) {
  const [letters, setLetters] = useState<WallLetter[] | null>(null);
  const [form, setForm] = useState(false);
  const [n, setN] = useState(name);
  const [place, setPlace] = useState<Home | null>(home?.source === 'search' ? home : null);
  const [wish, setWish] = useState(firstWish);
  const [grownup, setGrownup] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [msg, setMsg] = useState('');
  const [paused, setPaused] = useState(false);
  const still = reducedMotion || paused;

  useEffect(() => { setN(name); }, [name]);
  useEffect(() => { setWish(firstWish); }, [firstWish]);

  useEffect(() => {
    if (!WALL_URL) return;
    let live = true;
    fetch(`${WALL_URL}/letters`).then((r) => r.json()).then((d) => { if (live) setLetters(d.letters ?? []); }).catch(() => { if (live) setLetters([]); });
    return () => { live = false; };
  }, []);

  const rows = useMemo(() => {
    const list = letters ?? [];
    const a = list.filter((_, i) => i % 2 === 0), b = list.filter((_, i) => i % 2 === 1);
    return [a, b].filter((r) => r.length);
  }, [letters]);

  if (!WALL_URL) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    if (!place) return setMsg('Pick your town from the list (it shows on the wall instead of an address).');
    if (!grownup) return setMsg('A grown-up needs to tick the box first.');
    setState('busy');
    try {
      const r = await fetch(`${WALL_URL}/letters`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: n.trim(), town: place.label, region: place.region, wish: wish.trim(), grownup }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setState('idle'); return setMsg(d.error || 'The elves could not pin that one. Please try again.'); }
      setState('sent');
    } catch {
      setState('idle');
      setMsg('Could not reach the North Pole. Check the internet connection and try again.');
    }
  };

  return (
    <section id="wall" aria-labelledby="wall-title" className="lodge-frame scroll-mt-20">
      <div className="lodge-cork overflow-hidden !px-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
        <div className="lodge-paper lodge-banner flex items-center gap-4">
          <NextImage src={asset('/img/icon-wall.webp')} alt="" width={64} height={64} className="h-14 w-14" />
          <div>
            <h2 id="wall-title" className="font-display text-2xl font-bold sm:text-3xl">The Letter Wall</h2>
            <p className="soft text-base">Wishes pinned up by families all over the world.</p>
          </div>
        </div>
        {!form && state !== 'sent' && (
          <button type="button" onClick={() => setForm(true)} className="lodge-btn">
            <img src={asset('/img/v7/enamel-letter.webp')} alt="" width={200} height={151} />
            Pin a wish to the wall
          </button>
        )}
      </div>

      {rows.length > 0 && !reducedMotion && (
        <div className="mt-4 flex justify-end px-5 sm:px-8">
          <button type="button" onClick={() => setPaused((x) => !x)} aria-pressed={paused} className="lodge-tab">
            {paused ? '▶ Let the wishes drift' : '❚❚ Hold the wishes still'}
          </button>
        </div>
      )}
      {rows.length ? (
        <div className="mt-3 space-y-4" aria-label="Wishes on the wall">
          {rows.map((row, r) => (
            <div key={r} className={`wall-row relative ${still ? 'overflow-x-auto' : 'overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]'}`}>
              <ul className={`flex w-max gap-4 px-4 py-3 ${still ? '' : r % 2 ? 'wall-drift-rev' : 'wall-drift'}`} style={{ animationDuration: `${Math.max(30, row.length * 7)}s` }}>
                {[...row, ...(still ? [] : row)].map((l, i) => (
                  <li
                    key={`${l.id}-${i}`}
                    aria-hidden={i >= row.length ? 'true' : undefined}
                    className="relative w-52 shrink-0 rounded-md px-4 pb-4 pt-6 font-hand text-[#2b1a0c] shadow-[0_8px_18px_rgba(0,0,0,0.45)]"
                    style={{ background: TINTS[l.id % TINTS.length], transform: `rotate(${ROT[l.id % ROT.length]}deg)` }}
                  >
                    <span aria-hidden="true" className="absolute left-1/2 top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#c8102e] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.25)]" />
                    <p className="text-xl leading-tight">{l.wish}</p>
                    <p className="mt-2 text-base text-[#6b4a2b]">{l.name}, {l.town}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="lodge-paper mx-5 mt-6 px-5 py-4 text-center text-lg sm:mx-8">{letters === null ? 'Fetching the wall…' : 'The wall is fresh and empty. Be the first to pin a wish!'}</p>
      )}

      {state === 'sent' ? (
        <p role="status" className="lodge-paper mx-5 mt-6 p-4 text-center text-lg font-semibold text-[#1f6b3a] sm:mx-8">
          Sent to the elves! They read every wish before it goes up, so it will appear soon.
        </p>
      ) : form && (
        <form onSubmit={submit} className="lodge-paper mx-5 mt-6 grid gap-4 p-5 sm:mx-8 md:grid-cols-2">
          <label className="block">
            <span className="text-base font-bold">First name only</span>
            <input value={n} onChange={(e) => setN(e.target.value.replace(/[^\p{L}'-]/gu, '').slice(0, 14))} maxLength={14} required className="lodge-input mt-1.5" />
          </label>
          <label className="block">
            <span className="text-base font-bold">One wish (up to 40 letters)</span>
            <input value={wish} onChange={(e) => setWish(e.target.value.slice(0, 40))} maxLength={40} required className="lodge-input mt-1.5" />
          </label>
          <div className="md:col-span-2">
            <p className="text-base font-bold">Town</p>
            <div className="mt-1.5">
              {place ? (
                <p className="flex min-h-[52px] items-center justify-between rounded-xl border-2 border-[#c9a46a] bg-[#fffaf0] px-4">
                  <span>{place.label}, <span className="soft">{place.region}</span></span>
                  <button type="button" onClick={() => setPlace(null)} className="lodge-link min-h-[48px] px-2">Change</button>
                </p>
              ) : <PlacePicker tone="paper" allowLocate={false} onPick={(h) => setPlace(h.source === 'search' ? h : null)} />}
            </div>
          </div>
          <label className="flex min-h-[48px] cursor-pointer items-start gap-3 md:col-span-2">
            <input type="checkbox" checked={grownup} onChange={(e) => setGrownup(e.target.checked)} className="lodge-focus mt-0.5 h-7 w-7 shrink-0 accent-[#b3122b]" />
            <span className="text-base">
              I am a grown-up, and it is OK to show this first name, town and wish to everyone on Sleigh Watch. Nothing else is sent.
            </span>
          </label>
          {msg && <p role="alert" className="font-semibold text-[#8c0c20] md:col-span-2">{msg}</p>}
          <div className="flex flex-wrap gap-3 md:col-span-2">
            <button type="submit" disabled={state === 'busy'} className="lodge-btn red plain">
              {state === 'busy' ? 'Pinning…' : 'Pin it to the wall'}
            </button>
            <button type="button" onClick={() => setForm(false)} className="lodge-btn wood plain">Not now</button>
          </div>
        </form>
      )}
      </div>
    </section>
  );
}
