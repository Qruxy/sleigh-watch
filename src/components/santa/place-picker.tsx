'use client';

/**
 * Where will you be on Christmas Eve? Either this device's location (rounded
 * to about 1 km, kept on the device) or a town typed by hand. Town search runs
 * against small files shipped with the site (public/towns), so nothing typed
 * here goes to a search service.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { homeFromDevice, type Home } from './use-spotter';

type Row = [name: string, region: string, lat: number, lon: number, tz: number, pop: number];

const norm = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

const cache = new Map<string, Promise<Row[]>>();
let zones: Promise<string[]> | null = null;

/** A town list, cached; a failed download is forgotten so the next keystroke tries again. */
function bucket(key: string): Promise<Row[]> {
  if (!cache.has(key)) {
    const p = fetch(asset(`/towns/${key}.json`)).then((r) => {
      if (r.status === 404) return [] as Row[]; // no towns start with these letters
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<Row[]>;
    });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}
function zoneList(): Promise<string[]> {
  if (!zones) {
    zones = fetch(asset('/towns/_zones.json')).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    zones.catch(() => { zones = null; });
  }
  return zones;
}

export function PlacePicker({ onPick, autoFocus, allowLocate = true }: { onPick: (home: Home) => void; autoFocus?: boolean; allowLocate?: boolean }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  const id = useId();
  const listId = `${id}-list`;
  const seq = useRef(0);

  useEffect(() => {
    const [town, region = ''] = q.split(',');
    const nq = norm(town);
    const nr = norm(region);
    if (nq.length < 2) { setRows([]); return; }
    const mine = ++seq.current;
    bucket(nq.slice(0, 2)).catch(() => {
      if (mine === seq.current) setNote('Could not load the town list. Check the internet and try again.');
      return [] as Row[];
    }).then((all) => {
      if (mine !== seq.current) return;
      const hits = all.filter((r) => norm(r[0]).startsWith(nq) && (!nr || norm(r[1]).startsWith(nr) || norm(r[1]).includes(nr)));
      setRows(hits.slice(0, 8));
      setActive(0);
      setOpen(true);
    });
  }, [q]);

  const pick = async (r: Row) => {
    let tz = 'UTC';
    try { tz = (await zoneList())[r[4]] ?? 'UTC'; } catch {
      setNote('Could not load the town list. Check the internet and try again.');
      return;
    }
    onPick({ label: r[0], region: r[1], lat: r[2], lon: r[3], tz, source: 'search' });
    setQ(`${r[0]}, ${r[1]}`);
    setOpen(false);
    setNote('');
  };

  const locate = () => {
    if (!('geolocation' in navigator)) { setNote('This browser can’t share a location. Type your town instead.'); return; }
    setLocating(true);
    setNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onPick(homeFromDevice(pos.coords.latitude, pos.coords.longitude));
        setNote('Found you! Your location stays on this device.');
      },
      () => { setLocating(false); setNote('No problem. Type your town instead.'); },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 600_000 },
    );
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !rows.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % rows.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + rows.length) % rows.length); }
    else if (e.key === 'Enter') { e.preventDefault(); void pick(rows[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <input
            type="text"
            role="combobox"
            aria-expanded={open && rows.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && rows.length ? `${id}-${active}` : undefined}
            aria-label="Type your town"
            placeholder="Type your town…"
            autoComplete="off"
            autoFocus={autoFocus}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            onFocus={() => rows.length && setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
            className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#060B16] px-4 text-base text-foreground placeholder:text-slate-500 focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
          />
          {open && q.length >= 2 && (
            <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-white/15 bg-[#0b1630] p-1 shadow-2xl">
              {rows.length === 0 ? (
                <li className="px-3 py-2.5 text-sm text-slate-300">No town by that name yet. Try the nearest bigger town.</li>
              ) : rows.map((r, i) => (
                <li
                  key={`${r[0]}-${r[2]}-${r[3]}`}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); void pick(r); }}
                  onMouseEnter={() => setActive(i)}
                  className={`cursor-pointer rounded-lg px-3 py-2.5 ${i === active ? 'bg-amber-300/15 text-white' : 'text-slate-200'}`}
                >
                  <span className="font-semibold">{r[0]}</span>
                  <span className="text-slate-400">, {r[1]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {allowLocate && <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-sky-400/40 px-4 text-sm font-semibold text-sky-100 hover:bg-sky-400/10 disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7.5" /></svg>
          {locating ? 'Finding you…' : 'Use my location'}
        </button>}
      </div>
      {note && <p role="status" className="mt-2 text-sm text-amber-200">{note}</p>}
    </div>
  );
}
