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
    <section id="wall" aria-labelledby="wall-title" className="scroll-mt-20 overflow-hidden rounded-3xl border border-amber-200/15 bg-[radial-gradient(ellipse_at_top,#3a2412_0%,#1d1209_55%,#120b06_100%)] py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-4">
          <NextImage src={asset('/img/icon-wall.webp')} alt="" width={64} height={64} className="h-14 w-14" />
          <div>
            <h2 id="wall-title" className="font-display text-2xl font-bold text-white sm:text-3xl">The Letter Wall</h2>
            <p className="text-base text-amber-100/80">Wishes pinned up by families all over the world.</p>
          </div>
        </div>
        {!form && state !== 'sent' && (
          <button type="button" onClick={() => setForm(true)} className="press min-h-[48px] rounded-full bg-amber-300 px-5 font-bold text-[#1b1300] hover:bg-amber-200">
            Pin a wish to the wall
          </button>
        )}
      </div>

      {rows.length > 0 && !reducedMotion && (
        <div className="mt-4 flex justify-end px-5 sm:px-8">
          <button type="button" onClick={() => setPaused((x) => !x)} aria-pressed={paused} className="press min-h-[40px] rounded-full border border-amber-100/25 px-4 text-sm font-semibold text-amber-100 hover:bg-white/5">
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
        <p className="mt-6 px-5 text-center text-lg text-amber-100/80 sm:px-8">{letters === null ? 'Fetching the wall…' : 'The wall is fresh and empty. Be the first to pin a wish!'}</p>
      )}

      {state === 'sent' ? (
        <p role="status" className="mx-5 mt-6 rounded-2xl bg-emerald-400/10 p-4 text-center text-lg text-emerald-100 sm:mx-8">
          Sent to the elves! They read every wish before it goes up, so it will appear soon.
        </p>
      ) : form && (
        <form onSubmit={submit} className="mx-5 mt-6 grid gap-4 rounded-2xl border border-white/10 bg-black/25 p-5 sm:mx-8 md:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold text-amber-100">First name only</span>
            <input value={n} onChange={(e) => setN(e.target.value.replace(/[^\p{L}'-]/gu, '').slice(0, 14))} maxLength={14} required className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-[#120b06] px-4 text-base text-white focus:border-amber-300 focus:outline-none" />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-amber-100">One wish (up to 40 letters)</span>
            <input value={wish} onChange={(e) => setWish(e.target.value.slice(0, 40))} maxLength={40} required className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-[#120b06] px-4 text-base text-white focus:border-amber-300 focus:outline-none" />
          </label>
          <div className="md:col-span-2">
            <p className="text-sm font-semibold text-amber-100">Town</p>
            <div className="mt-1.5">
              {place ? (
                <p className="flex min-h-[48px] items-center justify-between rounded-xl border border-white/15 bg-[#120b06] px-4 text-white">
                  <span>{place.label}, <span className="text-slate-400">{place.region}</span></span>
                  <button type="button" onClick={() => setPlace(null)} className="text-sm font-semibold text-amber-200 underline">Change</button>
                </p>
              ) : <PlacePicker allowLocate={false} onPick={(h) => setPlace(h.source === 'search' ? h : null)} />}
            </div>
          </div>
          <label className="flex items-start gap-3 md:col-span-2">
            <input type="checkbox" checked={grownup} onChange={(e) => setGrownup(e.target.checked)} className="mt-1 h-5 w-5 accent-amber-300" />
            <span className="text-sm text-slate-200">
              I am a grown-up, and it is OK to show this first name, town and wish to everyone on Sleigh Watch. Nothing else is sent.
            </span>
          </label>
          {msg && <p role="alert" className="text-amber-200 md:col-span-2">{msg}</p>}
          <div className="flex flex-wrap gap-3 md:col-span-2">
            <button type="submit" disabled={state === 'busy'} className="press min-h-[52px] rounded-full bg-[#D7263D] px-6 text-lg font-bold text-white hover:bg-[#c01f34] disabled:opacity-60">
              {state === 'busy' ? 'Pinning…' : 'Pin it to the wall'}
            </button>
            <button type="button" onClick={() => setForm(false)} className="press min-h-[52px] rounded-full border border-white/20 px-6 font-semibold text-slate-200">Not now</button>
          </div>
        </form>
      )}
    </section>
  );
}
