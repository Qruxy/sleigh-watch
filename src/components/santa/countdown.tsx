'use client';

/**
 * The countdown a child remembers: how many sleeps until Christmas morning
 * (counted on the family's own calendar), then Santa's takeoff on four gold-
 * rimmed clock faces whose digits flip as they change. Under reduced motion
 * the digits simply change (MotionConfig on the page turns transforms off).
 */
import { AnimatePresence, motion } from 'framer-motion';
import { countdownParts, timeIn } from './format';

/** Nights left before Christmas morning in the viewer's own calendar (0 on Christmas Day). */
export function sleepsLeft(now: number): number {
  const d = new Date(now);
  const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const year = d.getMonth() === 11 && d.getDate() > 25 ? d.getFullYear() + 1 : d.getFullYear();
  return Math.max(0, Math.round((Date.UTC(year, 11, 25) - today) / 86_400_000));
}

function Digits({ value, ready }: { value: number; ready: boolean }) {
  const text = ready ? String(value).padStart(2, '0') : '--';
  return (
    <span className="relative block h-[1.1em] overflow-hidden [perspective:400px]">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={text}
          className="block tabular-nums"
          initial={{ rotateX: -90, opacity: 0, y: '-30%' }}
          animate={{ rotateX: 0, opacity: 1, y: '0%' }}
          exit={{ rotateX: 90, opacity: 0, y: '30%' }}
          transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ transformOrigin: '50% 50%' }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * `compact`: the Sky's own countdown card (smaller faces, no top margin) so the globe keeps the stage.
 */
export function Countdown({ now, to, ready, name, compact = false }: { now: number; to: number; ready: boolean; name: string; compact?: boolean }) {
  const cd = countdownParts(to - now);
  const sleeps = sleepsLeft(now);
  const faces = [['days', cd.days], ['hours', cd.hours], ['min', cd.minutes], ['sec', cd.seconds]] as const;
  if (compact) {
    return (
      // A toast-avoid area: the new-postmark badge never lands on the sleeps line or the clock faces.
      <div className="sky-countdown" data-toast-avoid>
        {ready && sleeps > 0 && (
          <p className="sleeps-ribbon sky-sleeps">
            <span className="sky-sleeps-n tabular-nums">{sleeps}</span>
            <span>{sleeps === 1 ? 'more sleep' : 'more sleeps'} until Christmas{name ? `, ${name}` : ''}!</span>
          </p>
        )}
        <p className="sky-takeoff-label">
          {/* Where the card is too narrow for one line (sky.css), the two parts stack and the dot goes, so no line
              ever starts or ends with a lone '·'. */}
          <span className="sky-takeoff-what">Sleigh takeoff</span>
          {ready && <><span className="sky-takeoff-dot"> · </span><span className="sky-takeoff-when whitespace-nowrap">Christmas Eve, {timeIn(to).replace(/ /g, '\u00a0')}</span></>}
        </p>
        <div role="timer" className="sky-faces" aria-label={ready ? `Santa takes off in ${cd.days} days, ${cd.hours} hours and ${cd.minutes} minutes` : 'Countdown starting'}>
          {faces.map(([label, v]) => (
            <div key={label} className="clock-face sky-face" aria-hidden="true">
              <span className="clock-bolt left-1.5" />
              <span className="clock-bolt right-1.5" />
              <div className="sky-face-n"><Digits value={v} ready={ready} /></div>
              <div className="sky-face-l">{label}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto mt-7 max-w-xl">
      {ready && sleeps > 0 && (
        <p className="sleeps-ribbon mx-auto inline-flex items-baseline gap-2 whitespace-nowrap rounded-full px-4 py-1.5 font-display text-white sm:px-5">
          <span className="text-3xl font-bold tabular-nums text-amber-200 sm:text-4xl">{sleeps}</span>
          <span className="text-[15px] font-semibold sm:text-xl">
            {sleeps === 1 ? 'more sleep' : 'more sleeps'} until Christmas morning<span className="hidden sm:inline">{name ? `, ${name}` : ''}</span>!
          </span>
        </p>
      )}
      <p className="mt-4 text-balance text-xs font-bold uppercase tracking-[0.2em] text-sky-200/90 sm:tracking-[0.25em]">
        Sleigh takeoff{ready && (
          <>
            {' '}
            {/* Kept together so "AM" never sits alone on a phone line. */}
            <span className="whitespace-nowrap">· Christmas Eve, {timeIn(to).replace(/ /g, '\u00a0')}</span>
          </>
        )}
      </p>
      <div
        role="timer"
        className="mt-2 flex justify-center gap-2 sm:gap-4"
        aria-label={ready ? `Santa takes off in ${cd.days} days, ${cd.hours} hours and ${cd.minutes} minutes` : 'Countdown starting'}
      >
        {faces.map(([label, v]) => (
          <div key={label} className="clock-face relative min-w-[4.3rem] rounded-[1.4rem] px-2 pb-2 pt-3 sm:min-w-[6rem] sm:pb-3 sm:pt-4" aria-hidden="true">
            <span className="clock-bolt left-2" />
            <span className="clock-bolt right-2" />
            <div className="font-display text-[2.1rem] font-bold leading-none text-white sm:text-6xl">
              <Digits value={v} ready={ready} />
            </div>
            <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200/90 sm:text-xs">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
