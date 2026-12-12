'use client';

/**
 * Official Sleigh Spotter: the child's first name and the family's place.
 * Stored only in this browser. Produces the personal arrival time and the
 * printable certificate.
 */
import { asset } from '@/lib/asset';
import { useEffect, useMemo, useState } from 'react';
import { cleanName, type Home, type Spotter, type Place } from './use-spotter';
import { PlacePicker } from './place-picker';
import { bedtimesFor } from './tonight-plan';
import { drawCertificate } from './certificate';
import { dayIn, possessive, timeIn } from './format';
import { play } from '@/lib/sound';
import { Burst, Medal } from './lodge';
import './lodge.css';

/** When a badge was last made here: the card remounts on save (new key), so this outlives it. */
let mintedAt = 0;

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
  // The badge was just made here: it is minted with a shine (not on every visit).
  const [fresh, setFresh] = useState(() => Date.now() - mintedAt < 4000);

  // The same bedtime the Christmas Eve plan shows for ages 6 to 8.
  const bedtime = useMemo(() => bedtimesFor(place)[1].at, [place]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = cleanName(draft).trim();
    if (!name) { setNote('Type a first name to make the badge.'); return; }
    onSave({ name, ...(home ? { home } : {}) });
    setEditing(false);
    mintedAt = Date.now();
    setFresh(true);
    play('sparkle');
    setNote('');
  };

  const makeCertificate = async () => {
    setCertBusy(true);
    try {
      // A guessed place (from the device clock) is never printed as the family's town.
      const blob = await drawCertificate(spotter.name, place.source === 'device' ? 'home' : place.source === 'guess' ? 'your town' : place.label);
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
      <section aria-labelledby="spotter-title" className="lodge-frame mt-6">
        <div className="lodge-paper px-5 pb-6 pt-9 sm:px-8">
          <span className="lodge-pinhead" aria-hidden="true" />
          <div className="flex items-center gap-4">
            <Medal small />
            <div className="min-w-0">
              <h2 id="spotter-title" className="font-display text-2xl font-bold leading-tight sm:text-3xl">Become an Official Sleigh Spotter</h2>
              <p className="soft mt-1 text-base">Grown-ups: the name stays on this device. We never see it.</p>
            </div>
          </div>
          <form onSubmit={submit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="spotter-name" className="block text-base font-bold">Sleigh Spotter&apos;s first name</label>
              <input
                id="spotter-name"
                value={draft}
                onChange={(e) => setDraft(cleanName(e.target.value))}
                autoComplete="off"
                maxLength={20}
                placeholder="e.g. Maya"
                className="lodge-input mt-1.5 text-lg"
              />
            </div>
            <div>
              <p className="block text-base font-bold">Where will you be on Christmas Eve? <span className="soft font-normal">(optional)</span></p>
              <div className="mt-1.5">
                <PlacePicker tone="paper" onPick={(h) => setHome(h)} />
                {home && <p className="mt-2 text-base font-semibold text-[#1f6b3a]">✓ {home.source === 'device' ? 'Home, on this device' : `${home.label}, ${home.region}`}</p>}
              </div>
            </div>
            {note && <p role="status" className="text-base font-semibold text-[#8c0c20]">{note}</p>}
            <button type="submit" className="lodge-btn red w-full">
              <img src={asset('/img/v7/enamel-star.webp')} alt="" width={200} height={192} />
              Make my Sleigh Spotter badge
            </button>
          </form>
        </div>
      </section>
    );
  }

  const where = place.source === 'device' ? `${possessive(spotter.name)} house` : place.source === 'guess' ? 'your town' : place.label;
  // The globe zooms only to a real home (this device, or a town the family chose), never to a guess.
  const hasHome = place.source !== 'guess';
  return (
    <section aria-labelledby="spotter-title" className="mt-6 space-y-8">
      <div className="lodge-frame gold">
        <div className="lodge-paper px-5 pb-6 pt-7 sm:px-8">
          <span className={`lodge-shine ${fresh ? '' : 'hidden'}`} aria-hidden="true" />
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
            <Medal minted={fresh} />
            <div className="min-w-0">
              <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-[#8c0c20]">Official Sleigh Spotter</p>
              <h2 id="spotter-title" className="font-display text-4xl font-bold leading-tight">{spotter.name}</h2>
              <p className="mt-2 text-lg leading-snug">
                Santa reaches {where} at about{' '}
                <strong className="text-[#8c0c20]">{timeIn(place.arrival, place.timeZone)}</strong> on {dayIn(place.arrival, place.timeZone)}.
              </p>
              <p className="soft mt-2 text-base">
                Bedtime on Christmas Eve: <b className="text-[#3a1d0b]">{timeIn(bedtime, place.timeZone)}</b>.{' '}
                <a href="#tonight" className="lodge-link">See tonight&apos;s plan</a>
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
            <button type="button" onClick={makeCertificate} disabled={certBusy} className="lodge-btn">
              <img src={asset('/img/certificate-frame.webp')} alt="" width={64} height={90} />
              {certBusy ? 'Drawing…' : 'My certificate'}
            </button>
            {hasHome && (
              <button type="button" onClick={onFlyHome} className="lodge-btn wood">
                <img src={asset('/img/icon-telescope.webp')} alt="" width={64} height={64} />
                Zoom to my town
              </button>
            )}
            <button type="button" onClick={() => { setDraft(spotter.name); setEditing(true); }} className="lodge-btn wood">
              <img src={asset('/img/icon-home-128.webp')} alt="" width={64} height={64} />
              Edit name or town
            </button>
          </div>
          {certUrl && (
            <div className="mt-6 rounded-xl border-2 border-dashed border-[#c9a46a] bg-[#fffaf0]/70 p-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
              <img src={certUrl} alt={`Official Sleigh Spotter certificate for ${spotter.name}`} className="mx-auto max-h-80 w-auto rounded-lg shadow-lg" />
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <a href={certUrl} download={`sleigh-spotter-${spotter.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`} className="lodge-btn red plain">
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
                  className="lodge-btn wood plain"
                >
                  Print
                </button>
              </div>
            </div>
          )}
          {note && <p role="status" className="mt-3 text-base font-semibold text-[#8c0c20]">{note}</p>}
        </div>
      </div>
      <SpotterMissions name={spotter.name} />
      <div className="text-center">
        <button type="button" onClick={onForget} className="lodge-focus min-h-[48px] rounded-lg px-3 text-sm text-[#e9d3ad] underline underline-offset-4 hover:text-white">
          Forget this name on this device
        </button>
      </div>
    </section>
  );
}

const MISSIONS = [
  { id: 'letter', text: 'Write Santa a letter (he writes back!)', icon: '/img/v7/enamel-letter.webp' },
  { id: 'snack', text: 'Leave a snack for the reindeer: find each one’s favourite in the Stable', icon: '/img/v7/enamel-deer.webp' },
  { id: 'sleep', text: 'Be fast asleep before the sleigh reaches your town', icon: '/img/icon-moon.webp' },
] as const;
const MISSION_KEY = 'sleighwatch-missions-v2';

/** Three Christmas Eve jobs on the lodge chalkboard; a gold star stamps into each box. Ticks stay on this device. */
function SpotterMissions({ name }: { name: string }) {
  const [done, setDone] = useState<string[]>([]);
  const [just, setJust] = useState<string | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(MISSION_KEY) || '[]');
      if (Array.isArray(v)) setDone(v.filter((x): x is string => typeof x === 'string'));
    } catch {
      // Unreadable or blocked storage: start with nothing ticked.
    }
  }, []);
  const toggle = (id: string) => {
    const on = !done.includes(id);
    const next = on ? [...done, id] : done.filter((x) => x !== id);
    setDone(next);
    setJust(on ? id : null);
    if (on) play(next.length === MISSIONS.length ? 'sparkle' : 'stamp');
    try {
      localStorage.setItem(MISSION_KEY, JSON.stringify(next));
    } catch {
      // Private mode: ticks last for this visit only, which is fine.
    }
  };
  const all = done.length === MISSIONS.length;
  return (
    <div className="lodge-frame">
      <div className="lodge-chalk">
        {all ? (
          <div className={`lodge-done-banner ${just ? 'lodge-minted' : ''}`}>
            <span className="lodge-nose shrink-0" aria-hidden="true">
              <img src={asset('/img/reindeer-rudolph.webp')} alt="" width={160} height={160} />
            </span>
            <p className="font-display text-2xl font-bold text-[#ffe7a8]">Mission complete! Rudolph is proud of you.</p>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <img src={asset('/img/icon-checklist.webp')} alt="" width={64} height={64} className="h-12 w-12 shrink-0" />
            <p className="font-display text-2xl font-bold">Sleigh Spotter jobs</p>
          </div>
        )}
        <p className="hand mt-1 text-xl text-[#e7e2cf]">Three jobs for Christmas Eve{name ? `, ${name}` : ''}. Tick them off as you go.</p>
        <ul className="mt-3 space-y-1">
          {MISSIONS.map((m) => {
            const on = done.includes(m.id);
            return (
              <li key={m.id}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(m.id)} className="lodge-job">
                  <span className="lodge-box" aria-hidden="true">
                    {on && (
                      <svg viewBox="0 0 24 24" className={just === m.id ? 'lodge-stamp' : undefined}><path d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.5 6.9L12 17l-6.1 3.5 1.5-6.9L2.1 8.9l7-.7z" fill="#ffd76a" stroke="#fff6cf" strokeWidth="1" /></svg>
                    )}
                    {on && just === m.id && <Burst />}
                  </span>
                  <img src={asset(m.icon)} alt="" width={64} height={64} className="ic" />
                  <span className={on ? 'text-[#ffe7a8] line-through decoration-[#ffd76a]/60' : undefined}>{m.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
