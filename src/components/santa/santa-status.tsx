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
  /** The family's town and Santa's time there, for the before-takeoff tiles. */
  home: { label: string; arrival: number; tz: string } | null;
}

/** Today's advent door (1 to 24) in the viewer's own calendar, or 0 outside December 1 to 24. */
function adventDay(now: number): number {
  const d = new Date(now);
  return d.getMonth() === 11 && d.getDate() <= 24 ? d.getDate() : 0;
}

/** A big number short enough for a phone tile: 1.93 billion, 482 million. */
function compact(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} billion`;
  if (n >= 1e6) return `${Math.round(n / 1e6)} million`;
  return fmtInt(n);
}

/** A town with a very long word (Petropavlovsk-Kamchatsky) gets a smaller value on a phone, so it wraps at its
 *  hyphen or space instead of being broken mid-word. */
const longWord = (name?: string) => !!name && name.split(/\s+/).some((w) => w.length > 11);

function Tile({ icon, label, small = false, children }: { icon: string; label: React.ReactNode; small?: boolean; children: React.ReactNode }) {
  return (
    <div data-toast-avoid className="sky-tile flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-[#081329]/85 px-3 py-2.5 backdrop-blur-md sm:px-4 sm:py-3">
      <NextImage src={asset(`/img/${icon}.webp`)} alt="" width={44} height={44} className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300/90">{label}</p>
        {/* Never clamped: a value always shows whole ("Landed in Lambaréné", not "Landed in La…"). */}
        <div className={`sky-tile-v font-display leading-tight font-bold break-words text-white sm:text-lg ${small ? 'sky-tile-v-small text-[13px]' : 'text-base'}`}>{children}</div>
      </div>
    </div>
  );
}

export function SantaStatus({ state, now, practicing, home }: Props) {
  const here = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
  const next = state.nextIndex >= 0 ? STOPS[state.nextIndex] : null;
  let where: React.ReactNode;
  if (state.phase === 'preflight') where = <><span className="sm:hidden">North Pole</span><span className="hidden sm:inline">At the North Pole</span></>;
  else if (state.phase === 'home') where = 'Home at the North Pole';
  else if (state.landed && here) where = <>Landed in {here.name}<span className="hidden sm:inline">, {here.country}</span></>;
  else if (here) where = <>Flying from {here.name}<span className="hidden sm:inline">, {here.country}</span></>;
  else where = 'Flying south from the Pole';

  let nextText: string;
  if (state.phase === 'home') nextText = 'Next Christmas Eve';
  else if (!next) nextText = 'Home to the Pole';
  else if (state.phase === 'preflight') nextText = `${next.name} at ${timeIn(next.t)}`;
  else nextText = practicing ? next.name : `${next.name} · ${shortIn(next.t - now)}`;

  const miles = state.km * 0.621371;

  return (
    <div className="sky-status grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" aria-live="polite" aria-atomic="false">
      <Tile icon="icon-star" label="Santa is" small={state.phase === 'flying' && longWord(here?.name)}>{where}</Tile>
      {state.phase === 'preflight' && !practicing && home ? (
        <Tile icon="icon-clock" label={<><span className="sm:hidden">Reaches {home.label}</span><span className="hidden sm:inline">Santa reaches {home.label}</span></>}>
          <span className="whitespace-nowrap">{timeIn(home.arrival, home.tz)}</span>
        </Tile>
      ) : state.phase === 'flying' && !practicing && home && home.arrival > now ? (
        <Tile icon="icon-clock" label={`Santa reaches ${home.label} in`}>
          <span className="tabular-nums">{shortIn(home.arrival - now)}</span>
        </Tile>
      ) : state.phase === 'flying' && !practicing && home ? (
        <Tile icon="icon-clock" label={home.label}>
          <span>Santa has been! Shhh…</span>
        </Tile>
      ) : (
        <Tile icon="icon-clock" label={state.phase === 'preflight' ? `First stop (your time)` : 'Next stop'} small={longWord(next?.name)}>
          <span title={next ? `${next.name}, ${next.country}` : undefined}>{nextText}</span>
        </Tile>
      )}
      {/* Before takeoff, gifts and miles would sit at 0 all December: show the
          countdown and the trip ahead instead. */}
      {state.phase === 'preflight' && !practicing ? (
        <>
          {adventDay(now) > 0 ? (
            <Tile icon="icon-gift" label={<><span className="sm:hidden">Advent</span><span className="hidden sm:inline">Advent calendar</span></>}>
              <a href="#advent" className="underline decoration-amber-300/50 underline-offset-4 hover:text-amber-100">Door {adventDay(now)}<span className="hidden sm:inline"> today</span></a>
            </Tile>
          ) : (
            <Tile icon="icon-gift" label="Takeoff">
              <span>Christmas Eve</span>
            </Tile>
          )}
          <Tile icon="icon-route" label="Trip tonight">
            <span className="tabular-nums">{STOPS.length.toLocaleString('en-US')} towns</span>
          </Tile>
        </>
      ) : (
        <>
          <Tile icon="icon-gift" label="Gifts delivered">
            <span className="tabular-nums sm:hidden">{compact(state.gifts)}</span>
            <span className="hidden tabular-nums sm:inline">{fmtInt(state.gifts)}</span>
          </Tile>
          <Tile icon="icon-route" label="Miles flown">
            <span className="tabular-nums">{fmtInt(miles)}</span>
          </Tile>
        </>
      )}
      {state.phase === 'preflight' && !practicing && (
        <p className="sky-status-note col-span-2 text-center text-xs text-slate-300 lg:col-span-4">
          Santa takes off from the North Pole at {timeIn(TAKEOFF)} on Christmas Eve, your time.
        </p>
      )}
    </div>
  );
}
