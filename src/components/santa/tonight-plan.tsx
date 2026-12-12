'use client';

/**
 * Christmas Eve plan: when the sun sets, when the little ones should be in
 * bed, and when Santa reaches the family's town, on one night-time line.
 * On the night itself it shows Santa's last few stops near home, then a
 * Goodnight screen a parent can hand to a sleepy child.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { useDialogFocus } from '@/components/use-dialog';
import { asset } from '@/lib/asset';
import { STOPS, distanceKm, zoneOffsetMinutes, type SantaState } from '@/lib/santa/route';
import { nextSunset } from '@/lib/santa/sun';
import { PlacePicker } from './place-picker';
import { possessive, shortIn, timeIn } from './format';
import type { Home, Place } from './use-spotter';

/** An instant for a wall-clock time on Dec 24 (or 25 past midnight) in a zone. */
function localTime(tz: string, hour: number, minute = 0): number {
  const naive = Date.UTC(2026, 11, 24, hour, minute);
  let off = 0;
  try { off = zoneOffsetMinutes(tz, naive); } catch { /* unknown zone: UTC */ }
  return naive - off * 60_000;
}

const AGES = [
  { label: 'Little elves', ages: '3 to 5', h: 19, m: 30 },
  { label: 'Big elves', ages: '6 to 8', h: 20, m: 0 },
  { label: 'Super elves', ages: '9 and up', h: 20, m: 30 },
];

/** Bedtimes for one family on Christmas Eve: each age's usual time, but always 3 hours before Santa lands. */
export function bedtimesFor(place: Pick<Place, 'timeZone' | 'arrival'>) {
  return AGES.map((a) => ({ ...a, at: Math.min(localTime(place.timeZone, a.h, a.m), place.arrival - 3 * 3600_000) }));
}

interface Props {
  name: string;
  place: Place;
  region: string;
  now: number;
  live: boolean;
  state: SantaState;
  onPickHome: (h: Home) => void;
}

export function TonightPlan({ name, place, region, now, live, state, onPickHome }: Props) {
  const [changing, setChanging] = useState(false);
  const [goodnight, setGoodnight] = useState(false);
  const tz = place.timeZone;

  const sunset = useMemo(() => nextSunset(place.lat, place.lon, localTime(tz, 12)), [place.lat, place.lon, tz]);
  const bedtimes = useMemo(() => bedtimesFor(place), [place]);
  // Santa's last stops before this family, within a short flight.
  const approach = useMemo(() => {
    const before = STOPS.filter((s) => s.t <= place.arrival && distanceKm(s, place) < 700
      && !(s.name === place.label && distanceKm(s, place) < 25));
    return before.slice(-4);
  }, [place]);

  const start = Math.min(sunset ?? localTime(tz, 17), bedtimes[0].at) - 45 * 60_000;
  const end = place.arrival + 75 * 60_000;
  const pct = (t: number) => `${Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100))}%`;
  const showNow = live && now > start && now < end;

  const away = place.arrival - now;
  const sunUp = sunset != null && now < sunset && now > localTime(tz, 6);
  const here = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const who = name || 'your little one';

  let liveLine: string | null = null;
  if (live) {
    if (away <= 0) liveLine = `Santa has been to ${place.label}! Shhh… everyone should be fast asleep.`;
    else if (away < 2 * 3600_000) liveLine = `Santa is ${shortIn(away)} from ${place.label}. Time for bed, ${who}!`;
    else if (sunUp) liveLine = `The sun is still up in ${place.label}. Santa waits for dark: ${shortIn(away)} to go.`;
    else liveLine = `Santa is over ${here ? here.name : 'the Arctic'} now, ${shortIn(away)} from ${place.label}.`;
  }

  return (
    <section id="tonight" aria-labelledby="tonight-title" className="night-sky relative scroll-mt-20 overflow-hidden rounded-3xl border border-indigo-200/15 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.4)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <NextImage src={asset('/img/icon-moon.webp')} alt="" width={64} height={64} className="h-14 w-14 shrink-0 sm:h-16 sm:w-16" />
          <div>
            <h2 id="tonight-title" className="font-display text-2xl font-bold text-white sm:text-3xl">
              {name ? `${possessive(name)} Christmas Eve plan` : 'Your Christmas Eve plan'}
            </h2>
            <p className="mt-0.5 text-base text-slate-300">
              {place.source === 'device' ? 'At home' : `In ${place.label}`}
              {region ? <span className="text-slate-400">, {region}</span> : null}
              {' · '}
              <button type="button" onClick={() => setChanging((c) => !c)} className="font-semibold text-amber-200 underline decoration-amber-200/40 underline-offset-4 hover:text-amber-100">
                {changing ? 'Done' : 'Change'}
              </button>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setGoodnight(true)}
          className="press inline-flex min-h-[48px] items-center gap-2 rounded-full bg-indigo-200 px-5 font-bold text-[#14123a] shadow-[0_0_30px_-6px_rgba(165,180,252,0.8)] hover:bg-indigo-100"
        >
          <span aria-hidden="true">☾</span> Goodnight mode
        </button>
      </div>

      {(changing || place.source === 'guess') && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          {place.source === 'guess' && !changing && (
            <p className="mb-3 text-sm text-slate-300">
              We guessed <strong className="text-white">{place.label}</strong> from this device&apos;s clock. Set your town for an exact time:
            </p>
          )}
          <PlacePicker onPick={(h) => { onPickHome(h); setChanging(false); }} autoFocus={changing} />
        </div>
      )}

      {/* The night, left to right: a snowy village from sunset to the sleigh's arrival. */}
      <div className="mt-8">
        <div className="relative h-[130px] overflow-hidden rounded-2xl border border-white/10 sm:h-[190px]" aria-hidden="true">
          <NextImage src={asset('/img/dusk-village.webp')} alt="" fill sizes="(max-width: 768px) 100vw, 1100px" className="object-cover object-[50%_62%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d2b]/70 via-transparent to-transparent" />
          {/* The time line runs along the snow; a glowing dot for each moment. */}
          <span className="absolute inset-x-0 bottom-3 h-1 bg-gradient-to-r from-amber-300/90 via-indigo-200/80 to-white/70 shadow-[0_0_10px_rgba(255,236,190,0.8)]" />
          {[sunset, bedtimes[1].at].filter((t): t is number => t != null).map((t) => (
            <span key={t} className="absolute bottom-[7px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white bg-amber-300" style={{ left: pct(t) }} />
          ))}
          {/* A CSS bob (not a script loop), so it stops by itself while this room is hidden. */}
          <span className="plan-sleigh absolute top-[14%] -translate-x-1/2" style={{ left: pct(place.arrival) }}>
            <NextImage src={asset('/img/sleigh-marker-160.webp')} alt="" width={96} height={70} className="h-12 w-auto drop-shadow-[0_0_14px_rgba(255,214,92,0.9)] sm:h-16" />
          </span>
          <span className="absolute bottom-[5px] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white bg-[#D7263D] shadow-[0_0_12px_#ff6b6b]" style={{ left: pct(place.arrival) }} />
          {showNow && (
            <span className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_white]" style={{ left: pct(now) }}>
              <span className="absolute -top-0 left-1/2 -translate-x-1/2 rounded-b-md bg-white px-1.5 text-[10px] font-bold uppercase text-[#14123a]">now</span>
            </span>
          )}
        </div>
        <ol className="relative mt-3 h-[88px] text-center text-sm">
          {sunset && (
            <Mark left={pct(sunset)} icon="☀" title="Sunset" time={timeIn(sunset, tz)} tone="text-amber-200" />
          )}
          <Mark left={pct(bedtimes[1].at)} icon="☾" title="Bedtime" time={timeIn(bedtimes[1].at, tz)} tone="text-indigo-200" />
          <Mark left={pct(place.arrival)} img="/img/sleigh-marker-160.webp" title="Santa lands" time={`about ${timeIn(place.arrival, tz)}`} tone="text-white" big />
        </ol>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-2xl border border-white/10 bg-[#0a0c2a]/55 p-4 backdrop-blur-sm sm:p-5">
          <p className="font-display text-lg font-bold text-white">Bedtime by age</p>
          <p className="text-sm text-slate-300">Santa only lands where everyone is asleep. These leave plenty of snoring time.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {bedtimes.map((b) => (
              <li key={b.label} className="flex items-center justify-between gap-3 rounded-xl bg-[#060B16]/60 px-4 py-2.5 sm:block sm:px-2 sm:py-3 sm:text-center">
                <div>
                  <p className="text-sm font-semibold text-indigo-100 sm:text-xs sm:uppercase sm:tracking-wide">{b.label}</p>
                  <p className="text-xs text-slate-400 sm:hidden">ages {b.ages}</p>
                </div>
                <p className="whitespace-nowrap font-display text-xl font-bold tabular-nums text-white sm:mt-1">{timeIn(b.at, tz)}</p>
                <p className="hidden text-xs text-slate-400 sm:block">ages {b.ages}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a0c2a]/55 p-4 backdrop-blur-sm sm:p-5" aria-live="polite">
          <p className="font-display text-lg font-bold text-white">{live ? 'Right now' : 'Santa’s path near you'}</p>
          {liveLine && <p className="mt-1 text-base font-semibold text-amber-100">{liveLine}</p>}
          {approach.length > 0 ? (
            <ol className="mt-3 space-y-1.5">
              {approach.map((s) => {
                const done = live && now >= s.t;
                return (
                  <li key={s.id} className={`flex items-baseline justify-between gap-3 text-sm ${done ? 'text-slate-500 line-through decoration-slate-600' : 'text-slate-200'}`}>
                    <span className="truncate">{s.name}<span className="text-slate-500">, {s.country}</span></span>
                    <span className="shrink-0 tabular-nums">{timeIn(s.t, tz)}</span>
                  </li>
                );
              })}
              <li className="flex items-baseline justify-between gap-3 text-sm font-bold text-amber-200">
                <span>{place.source === 'device' ? `${possessive(name || 'Your')} house`.replace("Your's", 'Your') : place.label}</span>
                <span className="tabular-nums">{timeIn(place.arrival, tz)}</span>
              </li>
            </ol>
          ) : (
            <p className="mt-2 text-sm text-slate-300">Santa flies straight to {place.label} at about {timeIn(place.arrival, tz)}.</p>
          )}
        </div>
      </div>

      <AnimatePresence>
        {goodnight && (
          <Goodnight name={name} label={place.source === 'device' ? 'your house' : place.label} arrival={place.arrival} now={now} live={live} tz={tz} onClose={() => setGoodnight(false)} />
        )}
      </AnimatePresence>
    </section>
  );
}

function Mark({ left, icon, img, title, time, tone, big }: { left: string; icon?: string; img?: string; title: string; time: string; tone: string; big?: boolean }) {
  return (
    <li className="absolute top-0 flex w-28 -translate-x-1/2 flex-col items-center" style={{ left }}>
      <span aria-hidden="true" className="h-3 w-0.5 bg-white/40" />
      {/* Same-height icon box for every mark, so the labels share one baseline. */}
      <span aria-hidden="true" className="flex h-9 items-center">
        {img ? (
          <NextImage src={asset(img)} alt="" width={56} height={40} className="h-9 w-auto drop-shadow-[0_0_10px_rgba(255,198,26,0.7)]" />
        ) : (
          <span className={`text-xl ${tone}`}>{icon}</span>
        )}
      </span>
      <span className={`font-semibold ${big ? 'text-amber-200' : tone}`}>{title}</span>
      <span className="tabular-nums text-slate-300">{time}</span>
    </li>
  );
}

/** A dim, calm screen for the last minutes before sleep. */
function Goodnight({ name, label, arrival, now, live, tz, onClose }: { name: string; label: string; arrival: number; now: number; live: boolean; tz: string; onClose: () => void }) {
  const away = arrival - now;
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box, true);
  return (
    <motion.div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Goodnight"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[#02040b] px-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.2 }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="goodnight-star absolute rounded-full bg-white"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 90}%`, width: i % 5 ? 2 : 3, height: i % 5 ? 2 : 3, animationDelay: `${(i % 9) * 0.7}s` }}
        />
      ))}
      <div className="relative">
        <div aria-hidden="true" className="goodnight-glow absolute left-[46%] top-[40%] h-24 w-24 -translate-x-1/2 rounded-full bg-red-500/40 blur-2xl" />
        <NextImage src={asset('/img/reindeer-rudolph.webp')} alt="Rudolph, sleepy" width={260} height={260} className="relative h-56 w-56 object-contain opacity-90 sm:h-64 sm:w-64" />
      </div>
      <p className="mt-6 font-display text-3xl font-bold text-indigo-100 sm:text-4xl">Goodnight{name ? `, ${name}` : ''}</p>
      <p className="mt-3 max-w-md text-lg text-indigo-200/80">
        {live && away > 0
          ? `Santa lands in ${label} in ${shortIn(away)}. Close your eyes, and Rudolph will keep his nose glowing all night.`
          : live
            ? 'Santa has already been! Sleep tight until morning.'
            : `On Christmas Eve, Santa lands in ${label} at about ${timeIn(arrival, tz)}. Sleepy eyes help the sleigh find the way.`}
      </p>
      <button type="button" autoFocus onClick={onClose} className="press mt-10 min-h-[48px] rounded-full border border-indigo-200/30 px-6 text-sm font-semibold text-indigo-200/80 hover:bg-white/5">
        Back to the map
      </button>
    </motion.div>
  );
}
