'use client';

/**
 * Official Sleigh Spotter: the child's first name and the family's place.
 * Stored only in this browser. Produces the personal arrival time and the
 * printable certificate.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useEffect, useMemo, useState } from 'react';
import { cleanName, type Home, type Spotter, type Place } from './use-spotter';
import { PlacePicker } from './place-picker';
import { bedtimesFor } from './tonight-plan';
import { drawCertificate } from './certificate';
import { dayIn, possessive, timeIn } from './format';

interface Props {
  spotter: Spotter;
  place: Place;
  onSave: (next: Partial<Spotter>) => void;
  onForget: () => void;
  onFlyHome: () => void;
}

export function SpotterCard({ spotter, place, onSave, onForget, onFlyHome }: Props) {
  const [editing, setEditing] = useState(!spotter.name);
  const [draft, setDraft] = useState(spotter.name);
  const [home, setHome] = useState<Home | null>(null);
  const [note, setNote] = useState('');
  const [certBusy, setCertBusy] = useState(false);
  const [certUrl, setCertUrl] = useState<string | null>(null);

  // The same bedtime the Christmas Eve plan shows for ages 6 to 8.
  const bedtime = useMemo(() => bedtimesFor(place)[1].at, [place]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = cleanName(draft).trim();
    if (!name) { setNote('Type a first name to make the badge.'); return; }
    onSave({ name, ...(home ? { home } : {}) });
    setEditing(false);
    setNote('');
  };

  const makeCertificate = async () => {
    setCertBusy(true);
    try {
      const blob = await drawCertificate(spotter.name, place.source === 'device' ? 'home' : place.label);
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
            <p className="block text-sm font-semibold text-foreground">Where will you be on Christmas Eve? <span className="font-normal text-slate-400">(optional)</span></p>
            <div className="mt-1.5">
              <PlacePicker onPick={(h) => setHome(h)} />
              {home && <p className="mt-2 text-sm text-emerald-200">✓ {home.source === 'device' ? 'Home, on this device' : `${home.label}, ${home.region}`}</p>}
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
    <section aria-labelledby="spotter-title" className="badge-card relative flex flex-col rounded-3xl p-5 sm:p-7">
      <div className="flex items-start gap-4">
        <NextImage src={asset('/img/icon-home.webp')} alt="" width={72} height={72} className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Official Sleigh Spotter</p>
          <h2 id="spotter-title" className="font-display text-3xl font-bold text-white">{spotter.name}</h2>
          <p className="mt-2 text-lg leading-snug text-slate-100">
            Santa reaches {place.source === 'device' ? `${possessive(spotter.name)} house` : place.label} at about{' '}
            <strong className="text-amber-200">{timeIn(place.arrival, place.timeZone)}</strong> on {dayIn(place.arrival, place.timeZone)}.
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Bedtime on Christmas Eve: {timeIn(bedtime, place.timeZone)}. <a href="#tonight" className="font-semibold text-indigo-200 underline underline-offset-4">See tonight&apos;s plan</a>
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <button type="button" onClick={makeCertificate} disabled={certBusy} className="press min-h-[48px] rounded-full bg-amber-300 px-4 font-bold text-[#1b1300] hover:bg-amber-200 disabled:opacity-60">
          {certBusy ? 'Drawing…' : 'My certificate'}
        </button>
        <button type="button" onClick={onFlyHome} className="press min-h-[48px] rounded-full border border-sky-400/50 px-4 font-semibold text-sky-100 hover:bg-sky-400/10">
          Zoom to my town
        </button>
        <button type="button" onClick={() => { setDraft(spotter.name); setEditing(true); }} className="press min-h-[48px] rounded-full border border-white/15 px-4 font-semibold text-slate-200 hover:bg-white/5">
          Edit name or town
        </button>
      </div>
      {certUrl && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-[#060B16] p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
          <img src={certUrl} alt={`Official Sleigh Spotter certificate for ${spotter.name}`} className="mx-auto max-h-80 w-auto rounded-lg shadow-lg" />
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <a href={certUrl} download={`sleigh-spotter-${spotter.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`} className="press inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground">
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
  { id: 'letter', text: 'Write Santa a letter (he writes back!)' },
  { id: 'snack', text: 'Leave a snack for the reindeer: find each one’s favourite below' },
  { id: 'sleep', text: 'Be fast asleep before the sleigh reaches your town' },
] as const;
const MISSION_KEY = 'sleighwatch-missions-v2';

/** Three Christmas Eve jobs; ticks stay on this device. */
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
      <p className="font-display text-lg font-bold text-white">{all ? 'Mission complete! Rudolph is proud of you.' : 'Sleigh Spotter jobs'}</p>
      <p className="text-sm text-slate-300">Three jobs for Christmas Eve. Tick them off as you go.</p>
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
