'use client';

/**
 * Official Sleigh Spotter: the child's first name and the family's place.
 * Stored only in this browser. Produces the personal arrival time and the
 * printable certificate.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useEffect, useMemo, useState } from 'react';
import { STOPS } from '@/lib/santa/route';
import { cleanName, type Spotter, type Place } from './use-spotter';
import { drawCertificate } from './certificate';
import { dayIn, possessive, timeIn } from './format';

interface Props {
  spotter: Spotter;
  place: Place;
  onSave: (next: Partial<Spotter>) => void;
  onForget: () => void;
  onFlyHome: () => void;
}

const placesSorted = [...STOPS].sort((a, b) => a.name.localeCompare(b.name));

export function SpotterCard({ spotter, place, onSave, onForget, onFlyHome }: Props) {
  const [editing, setEditing] = useState(!spotter.name);
  const [draft, setDraft] = useState(spotter.name);
  const [stopId, setStopId] = useState<string>(spotter.stopId != null ? String(spotter.stopId) : '');
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  const [certBusy, setCertBusy] = useState(false);
  const [certUrl, setCertUrl] = useState<string | null>(null);

  const bedtime = useMemo(() => place.arrival - 3.5 * 3600_000, [place.arrival]);

  const useLocation = () => {
    if (!('geolocation' in navigator)) { setNote('This browser can\'t share a location. Pick the nearest city instead.'); return; }
    setLocating(true);
    setNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        // Rounded to about 10 km: enough for an arrival time, never an address.
        const coords = { lat: Math.round(pos.coords.latitude * 10) / 10, lon: Math.round(pos.coords.longitude * 10) / 10 };
        onSave({ coords, stopId: null, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
        setNote('Got it. Your rough location stays on this device.');
      },
      () => { setLocating(false); setNote('No problem. Pick the nearest city from the list instead.'); },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 3600_000 },
    );
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = cleanName(draft).trim();
    if (!name) { setNote('Type a first name to make the badge.'); return; }
    onSave({ name, ...(stopId ? { stopId: Number(stopId), coords: null } : {}) });
    setEditing(false);
    setNote('');
  };

  const makeCertificate = async () => {
    setCertBusy(true);
    try {
      const blob = await drawCertificate(spotter.name, place.fromDevice ? 'home' : place.label);
      if (certUrl) URL.revokeObjectURL(certUrl);
      setCertUrl(URL.createObjectURL(blob));
    } catch (err) {
      console.error('Certificate failed', err);
      setNote('The certificate could not be drawn in this browser. Try another browser or a computer.');
    } finally {
      setCertBusy(false);
    }
  };

  if (editing) {
    return (
      <section aria-labelledby="spotter-title" className="rounded-3xl border border-amber-300/25 bg-gradient-to-b from-[#13213f] to-card p-5 sm:p-7">
        <div className="flex items-center gap-3">
          <NextImage src={asset('/img/icon-star.webp')} alt="" width={56} height={56} className="h-14 w-14" />
          <div>
            <h2 id="spotter-title" className="font-display text-2xl font-bold text-foreground">Become an Official Sleigh Spotter</h2>
            <p className="text-sm text-muted-foreground">Grown-ups: the name stays on this device. We never see it.</p>
          </div>
        </div>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="spotter-name" className="block text-sm font-semibold text-foreground">Sleigh Spotter&apos;s first name</label>
            <input
              id="spotter-name"
              value={draft}
              onChange={(e) => setDraft(cleanName(e.target.value))}
              autoComplete="off"
              maxLength={20}
              placeholder="e.g. Maya"
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060B16] px-4 py-3 text-lg text-foreground placeholder:text-slate-500 focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
            />
          </div>
          <div>
            <label htmlFor="spotter-place" className="block text-sm font-semibold text-foreground">Where will you be on Christmas Eve?</label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <select
                id="spotter-place"
                value={stopId}
                onChange={(e) => setStopId(e.target.value)}
                className="min-h-[48px] flex-1 rounded-xl border border-white/15 bg-[#060B16] px-3 text-base text-foreground focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/40"
              >
                <option value="">{spotter.coords ? 'Using my location' : 'Pick your town'}</option>
                {placesSorted.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.country}</option>)}
              </select>
              <button type="button" onClick={useLocation} disabled={locating} className="press min-h-[48px] rounded-xl border border-sky-400/40 px-4 text-sm font-semibold text-sky-200 hover:bg-sky-400/10 disabled:opacity-60">
                {locating ? 'Finding you…' : 'Use my location'}
              </button>
            </div>
          </div>
          {note && <p role="status" className="text-sm text-amber-200">{note}</p>}
          <button type="submit" className="press min-h-[52px] w-full rounded-full bg-[#D7263D] text-lg font-bold text-white hover:bg-[#c01f34]">
            Make my Sleigh Spotter badge
          </button>
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="spotter-title" className="flex flex-col rounded-3xl border border-amber-300/30 bg-gradient-to-b from-[#1a2a52] to-card p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <NextImage src={asset('/img/icon-home.webp')} alt="" width={72} height={72} className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Official Sleigh Spotter</p>
          <h2 id="spotter-title" className="font-display text-3xl font-bold text-white">{spotter.name}</h2>
          <p className="mt-2 text-lg leading-snug text-slate-100">
            Santa reaches {place.fromDevice ? `${possessive(spotter.name)} house` : place.label} at about{' '}
            <strong className="text-amber-200">{timeIn(place.arrival, place.timeZone)}</strong> on {dayIn(place.arrival, place.timeZone)}.
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Sleigh rule: lights out by {timeIn(bedtime, place.timeZone)}. Santa skips houses where anyone is still awake!
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <button type="button" onClick={makeCertificate} disabled={certBusy} className="press min-h-[48px] rounded-full bg-amber-300 px-4 font-bold text-[#1b1300] hover:bg-amber-200 disabled:opacity-60">
          {certBusy ? 'Drawing…' : 'Make my certificate'}
        </button>
        <button type="button" onClick={onFlyHome} className="press min-h-[48px] rounded-full border border-sky-400/50 px-4 font-semibold text-sky-100 hover:bg-sky-400/10">
          Zoom to my town
        </button>
        <button type="button" onClick={() => { setDraft(spotter.name); setEditing(true); }} className="press min-h-[48px] rounded-full border border-white/15 px-4 font-semibold text-slate-200 hover:bg-white/5">
          Change
        </button>
      </div>
      {certUrl && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-[#060B16] p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
          <img src={certUrl} alt={`Official Sleigh Spotter certificate for ${spotter.name}`} className="mx-auto max-h-80 w-auto rounded-lg shadow-lg" />
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <a href={certUrl} download={`sky-spotter-${spotter.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`} className="press inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground">
              Download
            </a>
            <button
              type="button"
              onClick={() => {
                const w = window.open('', '_blank');
                if (!w) { setNote('Your browser blocked the print window. Use Download, then print the picture.'); return; }
                w.document.write(`<title>Sleigh Spotter certificate</title><img src="${certUrl}" style="width:100%;max-width:800px;display:block;margin:auto" onload="setTimeout(()=>print(),300)">`);
                w.document.close();
              }}
              className="press inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-5 font-semibold text-foreground"
            >
              Print
            </button>
          </div>
        </div>
      )}
      {note && <p role="status" className="mt-3 text-sm text-amber-200">{note}</p>}
      <SpotterMissions />
      <button type="button" onClick={onForget} className="mt-4 text-xs text-slate-400 underline-offset-4 hover:underline">
        Forget this name on this device
      </button>
    </section>
  );
}

const MISSIONS = [
  { id: 'moon', text: 'Find the Moon and say what shape it is tonight' },
  { id: 'polaris', text: 'Face north and find Polaris, the star Santa steers by' },
  { id: 'planet', text: 'Spot a planet: it shines steady and does not twinkle' },
] as const;
const MISSION_KEY = 'sleighwatch-missions-v1';

/** Three real sky tasks for any clear December night; ticks stay on this device. */
function SpotterMissions() {
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(MISSION_KEY) || '[]');
      if (Array.isArray(v)) setDone(v.filter((x): x is string => typeof x === 'string'));
    } catch {
      // Unreadable or blocked storage: start with nothing ticked.
    }
  }, []);
  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    try {
      localStorage.setItem(MISSION_KEY, JSON.stringify(next));
    } catch {
      // Private mode: ticks last for this visit only, which is fine.
    }
  };
  const all = done.length === MISSIONS.length;
  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-[#060B16]/60 p-4">
      <p className="font-display text-lg font-bold text-white">{all ? 'Mission complete! Rudolph is proud of you.' : 'Sleigh Spotter mission'}</p>
      <p className="text-sm text-slate-300">Any clear night before Christmas. Tips are in Look up tonight, below.</p>
      <ul className="mt-3 space-y-2">
        {MISSIONS.map((m) => {
          const on = done.includes(m.id);
          return (
            <li key={m.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(m.id)}
                className="press flex min-h-[48px] w-full items-center gap-3 rounded-xl px-2 text-left text-base text-slate-100 hover:bg-white/5"
              >
                <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-lg ${on ? 'border-amber-300 bg-amber-300 text-[#1b1300]' : 'border-white/30'}`}>
                  {on ? '★' : ''}
                </span>
                <span className={on ? 'text-amber-100' : undefined}>{m.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
