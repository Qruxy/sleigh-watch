'use client';

/** A slim header over the village (wordmark, bell, grown-up switch), and a footer. */
import { BellIcon } from './icons';
import { useEffect, useState } from 'react';
import { askGrownUp, useMode } from '@/lib/mode';
import { Wordmark } from './village/wordmark';
import { usePlaceAnchors } from './village/store';
import { ModeSwitch } from './grown-up-gate';
import { SOUND_HINT, setSound, useSound } from '@/lib/sound';

/** When the last 'turn the sound on?' hint fired: a bell that mounts just after it (the room header of a
 *  place that a tap opened) still shows the hint for what is left of it. */
let lastHint = 0;
if (typeof window !== 'undefined') window.addEventListener(SOUND_HINT, () => { lastHint = Date.now(); });

/** The bell button: sounds are off until someone turns them on here. */
export function SoundToggle() {
  const on = useSound();
  const [hint, setHint] = useState(false);
  useEffect(() => {
    let t = 0;
    const h = () => { setHint(true); window.clearTimeout(t); t = window.setTimeout(() => setHint(false), 2600); };
    const age = Date.now() - lastHint;
    if (age < 2400) { setHint(true); t = window.setTimeout(() => setHint(false), 2600 - age); }
    window.addEventListener(SOUND_HINT, h);
    return () => { window.removeEventListener(SOUND_HINT, h); window.clearTimeout(t); };
  }, []);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? 'Bells and sound effects on. Turn them off' : 'Bells and sound effects off. Turn them on'}
      title={on ? 'Bells and sound effects: on (voices always play when you tap them)' : 'Bells and sound effects: off'}
      onClick={() => setSound(!on)}
      className={`press grid h-11 w-11 shrink-0 place-items-center rounded-full border text-lg backdrop-blur-sm ${on ? 'border-amber-300/70 bg-amber-300/25 text-amber-100' : 'border-white/25 bg-[#060B16]/45 text-slate-100 hover:bg-[#060B16]/65'} ${hint && !on ? 'sound-hint' : ''}`}
    >
      <BellIcon off={!on} />
    </button>
  );
}

/** Every place, for screen readers and keyboards (the village itself is the menu for everyone else).
 *  Grown-up entries only show in grown-up mode. */
const PLACES = [
  { href: '#track', label: 'Track Santa on the globe', grown: false },
  { href: '#write', label: 'Write to Santa (Post Office)', grown: false },
  { href: '#team', label: 'Meet the reindeer (Stable)', grown: false },
  { href: '#advent', label: 'Advent calendar', grown: false },
  { href: '#cam', label: 'North Pole Cam', grown: false },
  { href: '#radio', label: 'Reindeer radio', grown: false },
  { href: '#postmarks', label: 'My postmark book', grown: false },
  { href: '#tonight', label: 'Christmas Eve plan', grown: true },
  { href: '#spotter', label: 'Sleigh Spotter badge', grown: true },
  { href: '#elf-ideas', label: 'Scout elf ideas', grown: true },
  { href: '#grown-ups', label: 'Help and privacy', grown: true },
];

/** A slim header that floats over the painting: the wordmark, the bell and the grown-up switch. */
export function SiteHeader() {
  const grown = useMode() === 'grown';
  // Only the places that exist now (before the village has said, the full list, as the server renders it).
  const have = usePlaceAnchors();
  return (
    <header className="site-head pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="site-head-row flex h-14 min-w-0 items-center justify-between gap-2 px-2 sm:h-16 sm:px-4">
        <a href="#top" className="site-wordmark pointer-events-auto -ml-1 block shrink-0 rounded-xl transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
          <Wordmark className="h-11 w-auto sm:h-[52px]" />
        </a>
        {/* Hidden until a keyboard reaches it, then shown as a small list under the header (WCAG 2.4.7);
            on a short screen (a phone on its side) it fits in two columns and scrolls if it must. */}
        <nav aria-label="Places" className="site-places sr-only focus-within:not-sr-only focus-within:pointer-events-auto focus-within:fixed focus-within:left-2 focus-within:top-16 focus-within:z-50 focus-within:rounded-2xl focus-within:border focus-within:border-amber-300/50 focus-within:bg-[#081329]/95 focus-within:p-3 focus-within:shadow-2xl sm:focus-within:top-[72px]">
          <ul className="site-places-list">
            {PLACES.filter((l) => (grown || !l.grown) && (!have || have.has(l.href.slice(1)))).map((l) => (
              <li key={l.href}>
                <a href={l.href} className="block rounded-lg px-3 py-1.5 text-sm font-semibold text-white focus-visible:bg-amber-300 focus-visible:text-[#1b1300] focus-visible:outline-none">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-controls pointer-events-auto flex shrink-0 items-center gap-2">
          <SoundToggle />
          <ModeSwitch />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const grown = useMode() === 'grown';
  return (
    <footer data-behind-place className="border-t border-white/10 bg-[#04080f] py-10 text-center text-sm text-slate-400">
      <p className="font-display text-base text-slate-200">Sleigh Watch · Christmas Eve 2026</p>
      <p className="mx-auto mt-2 max-w-xl px-4">
        A free family site. Nothing a child types leaves this device. Globe imagery: NASA Blue Marble via GIBS. Map data:
        OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. Towns: GeoNames (CC BY 4.0).
      </p>
      <p className="mt-2">
        {grown
          ? <a href="#grown-ups" className="underline underline-offset-4 hover:text-white">Help and privacy</a>
          : <button type="button" onClick={() => askGrownUp('#grown-ups')} className="underline underline-offset-4 hover:text-white">For grown-ups</button>}
      </p>
    </footer>
  );
}
