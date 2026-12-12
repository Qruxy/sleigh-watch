'use client';

/** Town searches run on this device. No part of the typed text enters a URL. */
import { useEffect, useId, useMemo, useState } from 'react';
import { asset } from '@/lib/asset';
import { homeFromDevice, type Home } from './use-spotter';
import './lodge.css';

type Row = [name: string, region: string, lat: number, lon: number, tz: number, pop: number];

const norm = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

interface TownIndex {
  zones: string[];
  groups: Record<string, Row[]>;
}

let cached: Promise<TownIndex> | undefined;
function townIndex(): Promise<TownIndex> {
  if (!cached) {
    cached = fetch(asset('/towns/index.json')).then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<TownIndex>;
    });
    cached.catch(() => { cached = undefined; });
  }
  return cached;
}

/** tone 'paper': dark ink on the lodge's parchment; 'night' (default): light text on a dark board. */
export function PlacePicker({ onPick, autoFocus, allowLocate = true, tone = 'night' }: { onPick: (home: Home) => void; autoFocus?: boolean; allowLocate?: boolean; tone?: 'night' | 'paper' }) {
  const paper = tone === 'paper';
  const [q, setQ] = useState('');
  const [index, setIndex] = useState<TownIndex | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  const id = useId();
  const listId = `${id}-list`;

  useEffect(() => {
    if (!open || index) return;
    let current = true;
    townIndex().then((data) => {
      if (current) setIndex(data);
    }, () => {
      if (!current) return;
      setOpen(false);
      setNote('Could not load the town list. Check your connection and try typing again.');
    });
    return () => { current = false; };
  }, [open, index]);

  // Derive matches from the current input. A slow download cannot restore
  // results for text that was changed or a menu that was dismissed.
  const rows = useMemo(() => {
    if (!open || !index) return [];
    const [town, region = ''] = q.split(',');
    const nq = norm(town);
    const nr = norm(region);
    const group = index.groups[nq.slice(0, 2)] ?? [];
    return group.filter((r) => norm(r[0]).startsWith(nq) && (!nr || norm(r[1]).includes(nr))).slice(0, 8);
  }, [q, open, index]);

  const search = (value: string) => {
    setQ(value);
    setActive(0);
    setOpen(norm(value.split(',')[0]).length >= 2);
    setNote('');
  };

  const pick = (r: Row) => {
    if (!index) return;
    const tz = index.zones[r[4]];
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
      { timeout: 12_000, maximumAge: 600_000 },
    );
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || !rows.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % rows.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + rows.length) % rows.length); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(rows[active]); }
  };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative flex-1">
          <input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && rows.length ? `${id}-${active}` : undefined}
            aria-label="Type your town"
            placeholder="Type your town…"
            autoComplete="off"
            autoFocus={autoFocus}
            value={q}
            onChange={(e) => search(e.target.value)}
            onKeyDown={onKey}
            onFocus={() => q && search(q)}
            onBlur={() => setOpen(false)}
            className={paper ? 'lodge-input' : 'min-h-[52px] w-full rounded-xl border-2 border-[#c9a46a]/60 bg-[#120b06] px-4 text-base text-white placeholder:text-[#b59a78] focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/60'}
          />
          {open && (
            <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border-2 border-[#c9a46a] bg-[#fffaf0] p-1 text-[#2a1606] shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
              {!index ? (
                <li role="status" className="px-3 py-3 font-bold text-[#6b4526]">Opening the town book…</li>
              ) : rows.length === 0 ? (
                <li className="px-3 py-3 text-base text-[#6b4526]">No town by that name yet. Try the nearest bigger town.</li>
              ) : rows.map((r, i) => (
                <li
                  key={`${r[0]}-${r[2]}-${r[3]}`}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(r); }}
                  onMouseEnter={() => setActive(i)}
                  className={`min-h-[48px] cursor-pointer rounded-lg px-3 py-3 text-base ${i === active ? 'bg-[#f3c86a] text-[#2a1606]' : ''}`}
                >
                  <span className="font-semibold">{r[0]}</span>
                  <span className="text-[#6b4526]">, {r[1]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {allowLocate && <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="lodge-btn wood small shrink-0"
        >
          <img src={asset('/img/icon-home-128.webp')} alt="" width={64} height={64} />
          {locating ? 'Finding you…' : 'Use my location'}
        </button>}
      </div>
      {note && <p role="status" className={`mt-2 text-base font-semibold ${paper ? 'text-[#8c0c20]' : 'text-amber-200'}`}>{note}</p>}
    </div>
  );
}
