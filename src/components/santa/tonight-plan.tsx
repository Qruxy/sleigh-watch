'use client';

/**
 * Christmas Eve plan: when the sun sets, when the little ones should be in
 * bed, and when Santa reaches the family's town, on one night-time line.
 * On the night itself it shows Santa's last few stops near home, then a
 * Goodnight screen a parent can hand to a sleepy child.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from '@/components/use-dialog';
import { asset } from '@/lib/asset';
import { STOPS, distanceKm, zoneOffsetMinutes, type SantaState } from '@/lib/santa/route';
import { nextSunset } from '@/lib/santa/sun';
import { play } from '@/lib/sound';
import { LodgeHead } from './lodge';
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
  const [portal, setPortal] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(true);
  const moonBtn = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => setPortal(true), []);
  // Goodnight sits on document.body, outside this place's panel: when the place closes (Home, Escape,
  // browser Back), close it too, at once and with its Tab trap, and never hand focus to a hidden control.
  useEffect(() => {
    const panel = root.current?.closest<HTMLElement>('[data-place-panel]');
    if (!panel) return;
    const check = () => {
      const open = panel.getAttribute('aria-hidden') !== 'true';
      setPlaceOpen(open);
      if (open) return;
      setGoodnight(false);
      window.setTimeout(() => {
        const a = document.activeElement;
        if (a && a !== document.body && !a.closest('[data-place-panel][aria-hidden="true"]')) return;
        const next = [...document.querySelectorAll<HTMLElement>('button, a[href]')].find((el) =>
          !el.closest('[data-place-panel], [aria-hidden="true"], [inert], [role="dialog"]') && el.checkVisibility?.());
        next?.focus({ preventScroll: true });
      }, 200);
    };
    const mo = new MutationObserver(check);
    mo.observe(panel, { attributes: true, attributeFilter: ['aria-hidden'] });
    return () => mo.disconnect();
  }, []);
  const tz = place.timeZone;
  // A guessed place (the nearest stop to this device's clock) is for time arithmetic only:
  // it is never shown as the family's town, and its sunset is not theirs.
  const guess = place.source === 'guess';
  const town = place.source === 'device' ? 'your house' : guess ? 'your town' : place.label;

  const sunset = useMemo(() => (guess ? null : nextSunset(place.lat, place.lon, localTime(tz, 12))), [guess, place.lat, place.lon, tz]);
  const bedtimes = useMemo(() => bedtimesFor(place), [place]);
  // Santa's last stops before this family, within a short flight.
  const approach = useMemo(() => {
    if (guess) return [];
    const before = STOPS.filter((s) => s.t <= place.arrival && distanceKm(s, place) < 700
      && !(s.name === place.label && distanceKm(s, place) < 25));
    return before.slice(-4);
  }, [place, guess]);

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
    if (away <= 0) liveLine = `Santa has been to ${town}! Shhh… everyone should be fast asleep.`;
    else if (away < 2 * 3600_000) liveLine = `Santa is ${shortIn(away)} from ${town}. Time for bed, ${who}!`;
    else if (sunUp) liveLine = `The sun is still up in ${town}. Santa waits for dark: ${shortIn(away)} to go.`;
    else liveLine = `Santa is over ${here ? here.name : 'the Arctic'} now, ${shortIn(away)} from ${town}.`;
  }

  const dot = (t: number) => ({ left: pct(t) });

  return (
    <section ref={root} id="tonight" aria-labelledby="tonight-title">
      <LodgeHead compact>
        <p className="lodge-kicker">For grown-ups</p>
        <h2 id="tonight-title" className="lodge-h mt-1">
          {name ? `${possessive(name)} Christmas Eve plan` : 'Your Christmas Eve plan'}
        </h2>
        <p className="lodge-sub">
          {place.source === 'device' ? 'At home' : guess ? 'Local time · choose a town for sunset' : <>In <b>{place.label}</b></>}
          {region && !guess ? <span>, {region}</span> : null}
        </p>
      </LodgeHead>

      <div className="lodge-actions plan">
        <button type="button" onClick={() => setChanging((c) => !c)} aria-expanded={changing} className="lodge-btn wood small">
          <img src={asset('/img/icon-home-128.webp')} alt="" width={64} height={64} />
          {changing ? 'Done' : 'Change town'}
        </button>
        <button ref={moonBtn} type="button" onClick={() => { play('chime', 523); setGoodnight(true); }} className="lodge-btn lodge-moon small">
          <img src={asset('/img/icon-moon.webp')} alt="" width={64} height={64} />
          Goodnight mode
        </button>
      </div>

      {changing && (
        <div className="lodge-paper mx-auto mt-5 max-w-3xl px-5 pb-5 pt-8 sm:px-7">
          <span className="lodge-pinhead" aria-hidden="true" />
          <p className="mb-3 text-base font-semibold">Where will you be on Christmas Eve?</p>
          <PlacePicker tone="paper" onPick={(h) => { onPickHome(h); setChanging(false); }} autoFocus />
        </div>
      )}

      {/* The evening first: the times a parent plans around sit on the first screen at every width. */}
      <div className="lodge-plan-grid">
        <div className="lodge-plan-main">
          {/* The night, left to right, on the snow outside the lodge window: sunset, bedtime, the sleigh. */}
          <div className="lodge-window" aria-hidden="true">
            <div className="lodge-glass">
              <NextImage src={asset('/img/dusk-village.webp')} alt="" fill sizes="(max-width: 768px) 100vw, 900px" className="object-cover object-[50%_62%]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d2b]/70 via-transparent to-transparent" />
              <span className="lodge-track" />
              {/* A CSS bob (not a script loop), so it stops by itself while this place is hidden. */}
              <span className="absolute top-[10%] -translate-x-1/2" style={dot(place.arrival)}>
                <span className="plan-bob block">
                  <NextImage src={asset('/img/sleigh-marker-160.webp')} alt="" width={96} height={70} className="h-11 w-auto drop-shadow-[0_0_14px_rgba(255,214,92,0.9)] sm:h-14" />
                </span>
              </span>
              {sunset != null && <span className="lodge-dot sun" style={dot(sunset)} />}
              <span className="lodge-dot bed" style={dot(bedtimes[1].at)}>
                <img src={asset('/img/icon-moon.webp')} alt="" width={64} height={64} />
              </span>
              <span className="lodge-dot land" style={dot(place.arrival)} />
              {showNow && <span className="lodge-now" style={{ left: pct(now) }}><span>now</span></span>}
            </div>
          </div>
          {/* Brass plaques hung on the window sill: what happens when. */}
          <ol className="lodge-plaques" aria-label="Christmas Eve">
            {sunset != null && (
              <li className="lodge-plaque">
                <span className="ic" aria-hidden="true"><span className="lodge-sun" /></span>
                <span className="t">Sunset</span>
                <span className="v">{timeIn(sunset, tz)}</span>
              </li>
            )}
            <li className="lodge-plaque">
              <span className="ic" aria-hidden="true"><img src={asset('/img/icon-moon.webp')} alt="" width={64} height={64} /></span>
              <span className="t">Bedtime</span>
              <span className="v">{timeIn(bedtimes[1].at, tz)}</span>
              <span className="s">ages 6 to 8</span>
            </li>
            <li className="lodge-plaque land">
              <span className="ic" aria-hidden="true"><img src={asset('/img/sleigh-marker-160.webp')} alt="" width={56} height={40} /></span>
              <span className="t">Santa lands</span>
              <span className="v">{timeIn(place.arrival, tz)}</span>
              <span className="s">about</span>
            </li>
          </ol>
        </div>

        <div className="lodge-plan-side">
          <div className="lodge-paper lodge-now-card px-4 pb-4 pt-7 sm:px-6" aria-live="polite">
            <span className="lodge-pinhead" aria-hidden="true" />
            <div className="flex items-center gap-3">
              <img src={asset('/img/icon-route.webp')} alt="" width={64} height={64} className="h-10 w-10 shrink-0" />
              <h3 className="font-display text-xl font-bold">{live ? 'Right now' : guess ? 'Santa’s visit' : 'Santa’s path near you'}</h3>
            </div>
            {liveLine && <p className="mt-2 text-base font-bold text-[#8c0c20]">{liveLine}</p>}
            {approach.length > 0 ? (
              <ol className="mt-2 divide-y divide-[#c9a46a]/50">
                {approach.map((s) => {
                  const done = live && now >= s.t;
                  return (
                    <li key={s.id} className={`flex items-baseline justify-between gap-3 py-1 text-base ${done ? 'text-[#9b7d5a] line-through' : ''}`}>
                      <span className="truncate">{s.name}<span className="soft">, {s.country}</span></span>
                      <span className="shrink-0 tabular-nums">{timeIn(s.t, tz)}</span>
                    </li>
                  );
                })}
                <li className="flex items-baseline justify-between gap-3 py-1 text-lg font-bold text-[#8c0c20]">
                  <span><span aria-hidden="true">★ </span>{place.source === 'device' ? `${possessive(name || 'Your')} house`.replace("Your's", 'Your') : guess ? 'Your town' : place.label}</span>
                  <span className="tabular-nums">{timeIn(place.arrival, tz)}</span>
                </li>
              </ol>
            ) : (
              <p className="mt-2 text-base">Santa flies straight to {town} at about {timeIn(place.arrival, tz)}.</p>
            )}
          </div>

          <div id="tonight-bed" className="lodge-bed">
            <div className="flex items-center gap-3">
              <img src={asset('/img/icon-clock.webp')} alt="" width={64} height={64} className="h-10 w-10 shrink-0" />
              <div>
                <h3 className="lodge-h2">Bedtime by age</h3>
                <p className="text-sm text-[#f1dfbd] sm:text-base">Santa only lands where everyone is asleep. These leave plenty of snoring time.</p>
              </div>
            </div>
            <ul className="lodge-twine">
              {bedtimes.map((b) => (
                <li key={b.label} className="lodge-paper lodge-tag">
                  <p className="n">{b.label}</p>
                  <p className="v">{timeIn(b.at, tz)}</p>
                  <p className="a">ages {b.ages}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {place.source === 'guess' && !changing && (
        <div className="lodge-paper mx-auto mt-10 max-w-3xl px-5 pb-5 pt-8 sm:px-7">
          <span className="lodge-pinhead" aria-hidden="true" />
          <p className="mb-3 text-base">
            These times follow this device&apos;s clock. Choose your town for an exact time and sunset:
          </p>
          <PlacePicker tone="paper" onPick={(h) => onPickHome(h)} />
        </div>
      )}

      {/* On document.body: inside the place (a transformed panel) a fixed layer would scroll with it. */}
      {portal && placeOpen && createPortal(
        <AnimatePresence>
          {goodnight && (
            <Goodnight name={name} label={town} arrival={place.arrival} now={now} live={live} tz={tz} onClose={() => { setGoodnight(false); moonBtn.current?.focus({ preventScroll: true }); }} />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}

/**
 * A dim, still, kind screen for the last minutes before sleep: the village asleep
 * under a soft moon, Rudolph's nose glowing low. Stars twinkle slowly (still under
 * reduced motion).
 */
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
      className="lodge-gn fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#0b1030_0%,#04060f_60%,#020309_100%)] px-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.2 }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}
    >
      <span aria-hidden="true" className="lodge-gn-village" style={{ backgroundImage: `url(${asset('/img/v7/village-wide-1200.webp')})` }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative static moon */}
      <img src={asset('/img/icon-moon.webp')} alt="" aria-hidden="true" width={128} height={128} className="lodge-gn-moon" />
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="goodnight-star absolute rounded-full bg-white"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 60}%`, width: i % 5 ? 2 : 3, height: i % 5 ? 2 : 3, animationDelay: `${(i % 9) * 0.7}s` }}
        />
      ))}
      <div className="lodge-gn-deer relative">
        <div aria-hidden="true" className="goodnight-glow absolute left-[62%] top-[44%] h-24 w-24 -translate-x-1/2 rounded-full bg-red-500/40 blur-2xl" />
        <NextImage src={asset('/img/reindeer-rudolph.webp')} alt="Rudolph, sleepy" width={260} height={260} className="lodge-gn-deer-img relative h-48 w-48 object-contain opacity-90 sm:h-60 sm:w-60" />
      </div>
      <p className="lodge-gn-title relative mt-4 font-display text-3xl font-bold text-indigo-100 sm:text-4xl">Goodnight{name ? `, ${name}` : ''}</p>
      <p className="lodge-gn-words relative mt-3 max-w-md text-lg leading-relaxed text-indigo-100/85 [text-wrap:balance]">
        {live && away > 0
          ? <>Santa lands in {label} in <span className="whitespace-nowrap">{shortIn(away)}</span>. Close your eyes, and Rudolph will keep his nose glowing all night.</>
          : live
            ? 'Santa has already been! Sleep tight until morning.'
            : `On Christmas Eve, Santa lands in ${label} at about ${timeIn(arrival, tz)}. Sleepy eyes help the sleigh find the way.`}
      </p>
      <button type="button" autoFocus onClick={onClose} className="lodge-gn-back lodge-focus press relative mt-10 min-h-[52px] rounded-full border border-indigo-200/35 bg-[#0b1030]/70 px-7 text-base font-semibold text-indigo-100/90 hover:bg-white/5">
        Back to the plan
      </button>
    </motion.div>
  );
}
