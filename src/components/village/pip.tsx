'use client';

/**
 * Pip, the little snow owl who guides children who cannot read yet. Pip
 * perches near a place; one tap and Pip takes off (the flying picture),
 * follows a curved path to the place worth visiting next, and lands there.
 * Motion is transforms and position keyframes; under reduced motion Pip
 * simply appears at the new perch.
 */
import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { asset } from '@/lib/asset';
import * as L from '@/lib/village/layers';

export interface Flight { n: number; from: L.PlaceKey | 'home'; to: L.PlaceKey | 'home' }

interface Props {
  plate: L.PlateId;
  /** Width in % of the plate (never under a 52 px touch target on this screen). */
  width: number;
  /** Where Pip lands for each place on this screen (plate %): picture buttons move with the frame. */
  perch: Record<L.PlaceKey | 'home', L.Pt>;
  /** Before the first star: Pip keeps glancing at the tree star (a cue a child can follow). */
  cue: boolean;
  at: L.PlaceKey | 'home';
  flight: Flight | null;
  reducedMotion: boolean;
  label: string;
  onTap: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onLanded: () => void;
}

/** The path: up and over in an arc (a loop when Pip lands where it started). */
function path(plate: L.PlateId, from: L.Pt, to: L.Pt): { left: string[]; top: string[] } {
  const lift = plate === 'wide' ? 22 : 12;
  const pts: L.Pt[] = [from];
  if (Math.abs(from.x - to.x) < 4 && Math.abs(from.y - to.y) < 4) {
    // A happy loop around the tree top and back.
    pts.push({ x: from.x + (plate === 'wide' ? 12 : 18), y: from.y - lift }, { x: from.x + (plate === 'wide' ? 4 : 6), y: from.y - lift * 1.6 }, { x: from.x - 6, y: from.y - lift * 0.7 });
  } else {
    const top = Math.max(6, Math.min(from.y, to.y) - lift);
    pts.push({ x: from.x + (to.x - from.x) * 0.3, y: top }, { x: from.x + (to.x - from.x) * 0.72, y: top + 2 });
  }
  pts.push(to);
  return { left: pts.map((p) => `${p.x}%`), top: pts.map((p) => `${p.y}%`) };
}

export function Pip({ plate, width, perch, cue, at, flight, reducedMotion, label, onTap, onLanded }: Props) {
  const style = { ['--pip-w' as string]: String(width) } as Record<string, string>;
  // Keyboard focus rides with Pip: the button is swapped for the flying picture and back, so when Pip had
  // focus at the tap, the flying picture (focusable, not tabbable) and then the landed button take it over.
  const own = useRef<HTMLElement | null>(null);
  const hadFocus = useRef(false);
  const flying = !!flight && !reducedMotion;
  useEffect(() => {
    if (!hadFocus.current) return;
    const a = document.activeElement;
    if (a && a !== document.body && a !== own.current) { hadFocus.current = false; return; }
    own.current?.focus({ preventScroll: true });
    if (!flying) hadFocus.current = false;
  }, [flying, flight?.n]);
  const tap = (e: React.MouseEvent<HTMLButtonElement>) => {
    hadFocus.current = document.activeElement === e.currentTarget;
    onTap(e);
  };
  if (flight && !reducedMotion) {
    const from = perch[flight.from];
    const to = perch[flight.to];
    const p = path(plate, from, to);
    const leftward = to.x < from.x - 1;
    return (
      <motion.div
        key={`fly${flight.n}`}
        ref={(el: HTMLDivElement | null) => { own.current = el; }}
        tabIndex={-1}
        role="img"
        aria-label="Pip the owl, flying"
        className="v-pip"
        style={style}
        initial={{ left: p.left[0], top: p.top[0] }}
        animate={{ left: p.left, top: p.top }}
        transition={{ duration: 2.3, ease: 'easeInOut' }}
        onAnimationComplete={onLanded}
      >
        <motion.span
          className="v-pip-air"
          style={{ width: `calc(var(--plate-w) * ${width * 1.75} / 100)`, left: `calc(var(--plate-w) * ${width * 1.75} / -200)` }}
          initial={{ scaleX: leftward ? -1 : 1, rotate: 0, y: '30%' }}
          animate={{ rotate: leftward ? [8, -6, 4, 0] : [-8, 6, -4, 0], y: ['30%', '0%', '-10%', '30%'] }}
          transition={{ duration: 2.3, ease: 'easeInOut' }}
        >
          <img src={asset('/img/v7/pip-air-440.webp')} alt="" width={440} height={210} draggable={false} />
        </motion.span>
      </motion.div>
    );
  }
  const p = perch[at];
  return (
    <div className="v-pip" style={{ ...style, left: `${p.x}%`, top: `${p.y}%` }}>
      <motion.button
        key={`land${flight?.n ?? 0}`}
        type="button"
        ref={(el: HTMLButtonElement | null) => { own.current = el; }}
        data-hot
        className="v-pip-btn"
        aria-label={label}
        onClick={tap}
        initial={flight || at !== 'home' ? { scaleY: 0.82, scaleX: 1.12 } : false}
        animate={{ scaleY: 1, scaleX: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 12 }}
        style={{ transformOrigin: '50% 100%' }}
      >
        <span className={`block ${reducedMotion ? '' : cue ? 'v-pip-glance' : 'v-pip-idle'}`}>
          <img src={asset('/img/v7/pip-300.webp')} alt="" width={300} height={284} draggable={false} />
        </span>
      </motion.button>
    </div>
  );
}
