'use client';

/**
 * What the family can really see on Christmas Eve 2026 from where they live:
 * sunset, the Moon, bright planets and Polaris. Computed with
 * astronomy-engine for their location; nothing is sent anywhere.
 */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { useMemo } from 'react';
import { christmasEveSky } from '@/lib/santa/sky';
import { zoneOffsetMinutes } from '@/lib/santa/route';
import type { Place } from './use-spotter';
import { timeIn } from './format';

const PLANET_NOTE: Record<string, string> = {
  Venus: 'the brightest point of light in the whole sky',
  Jupiter: 'a steady, bright cream-coloured light',
  Mars: 'a little orange-red light',
  Saturn: 'a soft golden light (a telescope shows its rings!)',
  Mercury: 'a small pinkish light close to the horizon',
};

export function LookUpTonight({ place, name }: { place: Place; name: string }) {
  const sky = useMemo(() => {
    const noonUtc = Date.parse('2026-12-24T12:00:00Z') - zoneOffsetMinutes(place.timeZone, Date.parse('2026-12-24T12:00:00Z')) * 60_000;
    return christmasEveSky(place.lat, place.lon, noonUtc);
  }, [place.lat, place.lon, place.timeZone]);
  const tz = place.timeZone;
  const where = place.fromDevice ? 'where you live' : place.label;

  return (
    <section id="look-up" aria-labelledby="lookup-title" className="scroll-mt-20 rounded-3xl border border-sky-400/20 bg-gradient-to-b from-[#0b1d3f] to-card p-5 sm:p-7">
      <div className="flex items-center gap-3">
        <NextImage src={asset('/img/icon-telescope.webp')} alt="" width={60} height={60} className="h-14 w-14" />
        <div>
          <h2 id="lookup-title" className="font-display text-3xl font-bold text-foreground">Look up on Christmas Eve</h2>
          <p className="text-sm text-muted-foreground">The real sky {where}, worked out for your spot on Earth{name ? ` for ${name}` : ''}.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#081329] p-4">
          <NextImage src={asset('/img/icon-moon.webp')} alt="" width={56} height={56} className="h-12 w-12" />
          <h3 className="mt-2 font-display text-xl font-bold text-white">A {sky.moon.name}</h3>
          <p className="mt-1 text-sm text-slate-300">
            {sky.moon.percent}% lit{sky.moon.rise ? `, rising around ${timeIn(sky.moon.rise, tz)}` : ''}.{' '}
            {sky.moon.percent > 90 ? 'Bright moonlight helps the reindeer see every rooftop!' : 'Look for it low in the sky.'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#081329] p-4">
          <NextImage src={asset('/img/icon-star.webp')} alt="" width={56} height={56} className="h-12 w-12" />
          <h3 className="mt-2 font-display text-xl font-bold text-white">
            {sky.planets.length ? `Planets at ${timeIn(sky.lookAt, tz)}` : 'Planets later tonight'}
          </h3>
          {sky.planets.length ? (
            <ul className="mt-1 space-y-1.5 text-sm text-slate-300">
              {sky.planets.map((p) => (
                <li key={p.name}>
                  <strong className="text-amber-200">{p.name}</strong>: {p.height} in the {p.direction}, {PLANET_NOTE[p.name] ?? 'a bright steady light'}.
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-300">No bright planets are up right after dark here.</p>
          )}
          {sky.laterPlanets.length > 0 && (
            <p className="mt-2 text-sm text-slate-400">
              Later: {sky.laterPlanets.map((p) => `${p.name} rises about ${timeIn(p.rise, tz)}`).join('; ')}.
            </p>
          )}
          <p className="mt-2 text-xs text-slate-400">Planets shine steadily. Stars twinkle. That&apos;s how to tell them apart!</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#081329] p-4">
          <NextImage src={asset('/img/reindeer-rudolph.webp')} alt="" width={56} height={56} className="h-12 w-12 object-contain" />
          <h3 className="mt-2 font-display text-xl font-bold text-white">Santa&apos;s compass</h3>
          {sky.polaris.visible ? (
            <p className="mt-1 text-sm text-slate-300">
              Face north and look about {sky.polaris.altitude}° up (that&apos;s {Math.max(1, Math.round(sky.polaris.altitude / 10))} fist{Math.round(sky.polaris.altitude / 10) === 1 ? '' : 's'} held at arm&apos;s length above the horizon). That&apos;s Polaris, the star Santa steers by.
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-300">
              Polaris is below your horizon, so look south for the Southern Cross instead. Santa steers by it on this side of the world.
            </p>
          )}
        </div>
      </div>
      {sky.sunset && (
        <p className="mt-4 text-sm text-slate-400">
          Sunset {where} on Christmas Eve: {timeIn(sky.sunset, tz)}. The sky is dark enough for the first stars about an hour later.
        </p>
      )}
    </section>
  );
}
