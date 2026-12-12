'use client';

/**
 * The ceiling of the Grown-ups Lodge: a timber beam with two star lanterns
 * swinging on their chains, and the room's heading between them.
 */
import type { ReactNode } from 'react';
import { asset } from '@/lib/asset';
import './lodge.css';

export function LodgeHead({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return (
    <div className={`lodge-head${compact ? ' compact' : ''}`}>
      <div className="lodge-beam" aria-hidden="true" />
      {(['l', 'r'] as const).map((s) => (
        <span key={s} className={`lodge-lantern ${s}`} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static lamp, sized by CSS */}
          <img src={asset('/img/v7/star-lantern-420.webp')} alt="" width={186} height={420} />
        </span>
      ))}
      {children}
    </div>
  );
}

/** A little ring of gold sparks where something was just pressed (CSS only; hidden under reduced motion). */
export function Burst() {
  return (
    <span className="lodge-burst" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ ['--a' as string]: `${i * 45}deg` }} />)}
    </span>
  );
}

/** The Sleigh Spotter medal: a gold rosette with red and green ribbon tails around the enamel star. */
export function Medal({ minted, small }: { minted?: boolean; small?: boolean }) {
  return (
    <span className={`lodge-medal ${minted ? 'lodge-minted' : ''}`} aria-hidden="true">
      <span className="tails" />
      <span className="lodge-rosette" style={small ? { width: 84 } : undefined}>
        <span className="face">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static icon */}
          <img src={asset('/img/v7/enamel-star.webp')} alt="" width={200} height={192} />
        </span>
      </span>
    </span>
  );
}
