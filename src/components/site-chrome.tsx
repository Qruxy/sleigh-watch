/** Slim header with section links, and a footer. */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';

const LINKS = [
  { href: '#track', label: 'Track Santa', short: 'Track' },
  { href: '#write', label: 'Write to Santa', short: 'Write' },
  { href: '#team', label: 'Reindeer', short: '' },
  { href: '#look-up', label: 'Look up', short: '' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060B16]/85 backdrop-blur">
      <div className="container flex h-14 items-center justify-between gap-3 px-4">
        <a href="#top" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg font-bold text-white sm:text-xl">
          <NextImage src={asset('/img/icon-star.webp')} alt="" width={32} height={32} className="h-8 w-8" />
          Sleigh Watch
        </a>
        <nav aria-label="Sections" className="flex items-center gap-0.5 text-sm font-semibold sm:gap-1">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`whitespace-nowrap rounded-full px-3 py-2 text-slate-200 hover:bg-white/10 hover:text-white ${l.href === '#write' ? 'text-gold' : ''} ${l.href === '#team' || l.href === '#look-up' ? 'hidden md:inline-block' : ''}`}
            >
              <span className="hidden sm:inline">{l.label}</span>
              <span className="sm:hidden">{l.short}</span>
            </a>
          ))}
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
        OpenFreeMap, OpenMapTiles and OpenStreetMap contributors.
      </p>
      <p className="mt-2"><a href="#grown-ups" className="underline underline-offset-4 hover:text-white">For grown-ups</a></p>
    </footer>
  );
}
