'use client';

/** Slim header with section links (a More menu on small screens), and a footer. */
import { BellIcon } from './icons';
import NextImage from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { askGrownUp, setMode, useMode } from '@/lib/mode';
import { ModeSwitch } from './grown-up-gate';
import { SOUND_HINT, setSound, useSound } from '@/lib/sound';

/** The bell button: sounds are off until someone turns them on here. */
function SoundToggle() {
  const on = useSound();
  const [hint, setHint] = useState(false);
  useEffect(() => {
    let t = 0;
    const h = () => { setHint(true); window.clearTimeout(t); t = window.setTimeout(() => setHint(false), 2600); };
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
      className={`press grid h-10 w-10 shrink-0 place-items-center rounded-full border text-lg ${on ? 'border-amber-300/60 bg-amber-300/15 text-amber-200' : 'border-white/15 text-slate-300 hover:bg-white/10'} ${hint && !on ? 'sound-hint' : ''}`}
    >
      <BellIcon off={!on} />
    </button>
  );
}

/** Everything else, for the More menu below the desktop width. Grown-up
 *  entries only show in grown-up mode. */
const MORE = [
  { href: '#advent', label: 'Advent calendar', grown: false },
  { href: '#radio', label: 'Reindeer radio', grown: false },
  { href: '#team', label: 'Meet the reindeer', grown: false },
  { href: '#postmarks', label: 'My postmark book', grown: false },
  { href: '#tonight', label: 'Christmas Eve plan', grown: true },
  { href: '#spotter', label: 'Sleigh Spotter badge', grown: true },
  { href: '#elf-ideas', label: 'Scout elf ideas', grown: true },
  { href: '#grown-ups', label: 'Help and privacy', grown: true },
];

const LINKS = [
  { href: '#track', label: 'Track Santa', short: 'Track', grown: false },
  { href: '#tonight', label: 'Tonight', short: '', grown: true },
  { href: '#write', label: 'Write to Santa', short: 'Write', grown: false },
  { href: '#cam', label: 'North Pole Cam', short: 'Cam', grown: false },
  { href: '#team', label: 'Reindeer', short: '', grown: false },
];

export function SiteHeader() {
  const grown = useMode() === 'grown';
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060B16]/85 backdrop-blur">
      <div className="container flex h-14 min-w-0 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
        <a href="#top" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-base sm:text-lg font-bold text-white sm:text-xl">
          <NextImage src={asset('/img/icon-star.webp')} alt="" width={32} height={32} className="h-8 w-8" />
          {/* Phones keep the star only (the hero carries the big title), so the links and the bell always fit. */}
          <span className="sr-only min-[480px]:not-sr-only">Sleigh Watch</span>
        </a>
        <nav aria-label="Sections" className="flex min-w-0 items-center gap-0 text-sm font-semibold sm:gap-1">
          {LINKS.filter((l) => grown || !l.grown).map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-1.5 py-2 min-[400px]:px-2 sm:px-3 text-slate-200 hover:bg-white/10 hover:text-white ${l.href === '#write' ? 'text-gold' : ''} ${l.short ? '' : 'hidden lg:inline-flex'}`}
            >
              <span className="hidden sm:inline">{l.label}</span>
              <span className="sm:hidden">{l.short}</span>
            </a>
          ))}
          <div ref={menu} className="relative lg:hidden">
            <button type="button" aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen((o) => !o)} className="min-h-[44px] whitespace-nowrap rounded-full px-1.5 py-2 text-slate-200 min-[400px]:px-2 sm:px-3 hover:bg-white/10 hover:text-white">
              More <span aria-hidden="true">▾</span>
            </button>
            {open && (
              <ul id="more-menu" className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#0b1430] py-1 shadow-2xl">
                {MORE.filter((m) => grown || !m.grown).map((m) => (
                  <li key={m.href}>
                    <a href={m.href} onClick={() => setOpen(false)} className="block px-4 py-3 text-base text-slate-100 hover:bg-white/10">{m.label}</a>
                  </li>
                ))}
                <li className="border-t border-white/10">
                  <button type="button" onClick={() => { setOpen(false); if (grown) setMode('kid'); else askGrownUp(); }} className="block w-full px-4 py-3 text-left text-base font-semibold text-amber-200 hover:bg-white/10">
                    {grown ? '★ Back to kid mode' : 'Grown-ups'}
                  </button>
                </li>
              </ul>
            )}
          </div>
          <span className="ml-0.5 shrink-0 sm:ml-1"><SoundToggle /></span>
          <span className="ml-2 hidden lg:inline"><ModeSwitch /></span>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const grown = useMode() === 'grown';
  return (
    <footer className="border-t border-white/10 bg-[#04080f] py-10 text-center text-sm text-slate-400">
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
