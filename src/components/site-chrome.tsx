'use client';

/** Slim header with section links (a More menu on small screens), and a footer. */
import NextImage from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';

/** Everything else, for the More menu below the desktop width. */
const MORE = [
  { href: '#advent', label: 'Advent calendar' },
  { href: '#tonight', label: 'Christmas Eve plan' },
  { href: '#team', label: 'Meet the reindeer' },
  { href: '#elf-ideas', label: 'Scout elf ideas' },
  { href: '#grown-ups', label: 'For grown-ups' },
];

const LINKS = [
  { href: '#track', label: 'Track Santa', short: 'Track' },
  { href: '#tonight', label: 'Tonight', short: '' },
  { href: '#write', label: 'Write to Santa', short: 'Write' },
  { href: '#cam', label: 'North Pole Cam', short: 'Cam' },
  { href: '#team', label: 'Reindeer', short: '' },
];

export function SiteHeader() {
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
      <div className="container flex h-14 items-center justify-between gap-3 px-4">
        <a href="#top" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-base sm:text-lg font-bold text-white sm:text-xl">
          <NextImage src={asset('/img/icon-star.webp')} alt="" width={32} height={32} className="h-8 w-8" />
          {/* The narrowest phones keep the star only, so the section links never clip. */}
          <span className="sr-only min-[380px]:not-sr-only">Sleigh Watch</span>
        </a>
        <nav aria-label="Sections" className="flex items-center gap-0.5 text-sm font-semibold sm:gap-1">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`whitespace-nowrap rounded-full px-2 py-2 sm:px-3 text-slate-200 hover:bg-white/10 hover:text-white ${l.href === '#write' ? 'text-gold' : ''} ${l.short ? '' : 'hidden lg:inline-block'}`}
            >
              <span className="hidden sm:inline">{l.label}</span>
              <span className="sm:hidden">{l.short}</span>
            </a>
          ))}
          <div ref={menu} className="relative lg:hidden">
            <button type="button" aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen((o) => !o)} className="whitespace-nowrap rounded-full px-2 py-2 text-slate-200 sm:px-3 hover:bg-white/10 hover:text-white">
              More <span aria-hidden="true">▾</span>
            </button>
            {open && (
              <ul id="more-menu" className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#0b1430] py-1 shadow-2xl">
                {MORE.map((m) => (
                  <li key={m.href}>
                    <a href={m.href} onClick={() => setOpen(false)} className="block px-4 py-3 text-base text-slate-100 hover:bg-white/10">{m.label}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#04080f] py-10 text-center text-sm text-slate-400">
      <p className="font-display text-base text-slate-200">Sleigh Watch · Christmas Eve 2026</p>
      <p className="mx-auto mt-2 max-w-xl px-4">
        A free family site. Nothing a child types leaves this device. Globe imagery: NASA Blue Marble via GIBS. Map data:
        OpenFreeMap, OpenMapTiles and OpenStreetMap contributors. Towns: GeoNames (CC BY 4.0).
      </p>
      <p className="mt-2"><a href="#grown-ups" className="underline underline-offset-4 hover:text-white">For grown-ups</a></p>
    </footer>
  );
}
