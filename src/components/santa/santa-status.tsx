'use client';

/** The four facts a child asks every minute: where, where next, how many gifts, how far. */
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import { STOPS, TAKEOFF, type SantaState } from '@/lib/santa/route';
import { fmtInt, shortIn, timeIn } from './format';

interface Props {
  state: SantaState;
  now: number;
  practicing: boolean;
}

function Tile({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-[#081329]/85 px-3 py-2.5 backdrop-blur-md sm:px-4 sm:py-3">
      <NextImage src={asset(`/img/${icon}.webp`)} alt="" width={44} height={44} className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/90">{label}</p>
        <div className="line-clamp-2 font-display text-base leading-tight font-bold text-white sm:text-lg">{children}</div>
      </div>
    </div>
  );
}

export function SantaStatus({ state, now, practicing }: Props) {
  const here = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const next = state.nextIndex >= 0 ? STOPS[state.nextIndex] : null;
  let where: string;
  if (state.phase === 'preflight') where = 'At the North Pole';
  else if (state.phase === 'home') where = 'Home at the North Pole';
  else if (state.landed && here) where = `Landed in ${here.name}`;
  else if (here) where = here.name.length > 10 ? `Left ${here.name}` : `Leaving ${here.name}`;
  else where = 'Flying south from the Pole';

  let nextText: string;
  if (state.phase === 'home') nextText = 'Next Christmas Eve';
  else if (!next) nextText = 'Home to the Pole';
  else if (state.phase === 'preflight') nextText = `${next.name} at ${timeIn(next.t)}`;
  else nextText = practicing ? next.name : `${next.name} · ${shortIn(next.t - now)}`;

  const miles = state.km * 0.621371;

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" aria-live="polite" aria-atomic="false">
      <Tile icon="icon-star" label="Santa is">{where}</Tile>
      <Tile icon="icon-clock" label={state.phase === 'preflight' ? `First stop (your time)` : 'Next stop'}>
        <span title={next ? `${next.name}, ${next.country}` : undefined}>{nextText}</span>
      </Tile>
      {/* Before takeoff, gifts and miles would sit at 0 all December: show the
          countdown and the trip ahead instead. */}
      {state.phase === 'preflight' && !practicing ? (
        <>
          <Tile icon="icon-gift" label="Takeoff in">
            <span className="tabular-nums">{shortIn(TAKEOFF - now).replace(/^(\d+)h/, (_, h) => (Number(h) >= 48 ? `${Math.floor(Number(h) / 24)} days ` : `${h}h`)).replace(/ \d+m$/, '')}</span>
          </Tile>
          <Tile icon="icon-telescope" label="Trip tonight">
            <span className="tabular-nums">{STOPS.length} stops</span>
          </Tile>
        </>
      ) : (
        <>
          <Tile icon="icon-gift" label="Gifts delivered">
            <span className="tabular-nums">{fmtInt(state.gifts)}</span>
          </Tile>
          <Tile icon="icon-telescope" label="Miles flown">
            <span className="tabular-nums">{fmtInt(miles)}</span>
          </Tile>
        </>
      )}
      {state.phase === 'preflight' && !practicing && (
        <p className="col-span-2 text-center text-xs text-slate-300 lg:col-span-4">
          Takeoff is set for {timeIn(TAKEOFF)} your time on Christmas Eve. Times on this page are in your own clock.
        </p>
      )}
    </div>
  );
}
