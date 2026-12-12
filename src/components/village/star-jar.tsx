'use client';

/**
 * The star jar (painted, star-jar.png): every star a child catches from
 * Santa's lantern lands inside and stays (on this device, sleighwatch-stars-v1).
 * The real count is written on the glass, the caught stars rest at the bottom
 * and a few live sparks drift and twinkle inside. Tapping the jar starts the
 * hidden-sparkles hunt (each sparkle found is one more star for the jar).
 */
import { motion, type MotionStyle } from 'framer-motion';
import { forwardRef } from 'react';
import { asset } from '@/lib/asset';

/** Resting places for caught stars inside the glass (% of the jar picture), bottom rows first. */
const REST = [
  [30, 84], [44, 86], [58, 85], [72, 83], [23, 75], [37, 77], [51, 78], [65, 77], [79, 74], [31, 68], [45, 70], [59, 69], [72, 67], [38, 61], [53, 62], [66, 60],
];
/** Live sparks: start points and drift (they rise and fade, then begin again). */
const SPARKS = [[34, 80, 0], [62, 78, 1.1], [48, 72, 2.2], [74, 70, 0.6], [26, 66, 1.7]];

function Star({ x, y, s, r }: { x: number; y: number; s: number; r: number }) {
  return (
    <svg className="v-jar-star" viewBox="0 0 24 24" style={{ left: `${x}%`, top: `${y}%`, width: `${s}%`, transform: `translate(-50%, -50%) rotate(${r}deg)` }} aria-hidden="true">
      <path d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.5 6.9L12 17l-6.1 3.5 1.5-6.9L2.1 8.9l7-.7z" fill="#ffd76a" stroke="#fff3c4" strokeWidth="1.2" />
    </svg>
  );
}

interface Props {
  count: number;
  jiggle: number;
  /** Reduced motion or bedtime: the jar does not shake (the count still changes). */
  still?: boolean;
  hunting: boolean;
  onTap: (e: React.MouseEvent<HTMLButtonElement>) => void;
  style?: React.CSSProperties;
}

export const StarJar = forwardRef<HTMLButtonElement, Props>(function StarJar({ count, jiggle, still, hunting, onTap, style }, ref) {
  const shown = Math.min(count, REST.length);
  const label = `Star jar: ${count ? `${count} ${count === 1 ? 'star' : 'stars'} caught` : 'empty'}. ${hunting ? 'Hunting for hidden sparkles' : 'Touch it to hunt for hidden sparkles'}`;
  return (
    <motion.button
      ref={ref}
      type="button"
      data-hot
      className={`v-jar ${count ? 'has' : ''} ${hunting ? 'hunting' : ''}`}
      aria-label={label}
      onClick={onTap}
      animate={jiggle && !still ? { rotate: jiggle % 2 ? [0, -9, 7, -4, 0] : [0, 9, -7, 4, 0], scale: [1, 1.12, 1] } : { rotate: 0 }}
      transition={{ duration: 0.7 }}
      style={{ transformOrigin: '50% 90%', ...style } as MotionStyle}
    >
      <img className="v-jar-img" src={asset('/img/v7/scene-star-jar-320.webp')} alt="" width={320} height={331} draggable={false} />
      <span className="v-jar-in" aria-hidden="true">
        <span className="v-jar-glow" />
        {REST.slice(0, shown).map(([x, y], i) => <Star key={i} x={x} y={y} s={17} r={(i * 37) % 50 - 25} />)}
        {count > 0 && SPARKS.slice(0, Math.min(5, 1 + Math.floor(count / 2))).map(([x, y, d], i) => (
          <i key={i} className="v-jar-spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
        ))}
      </span>
      <span className="v-jar-n" aria-hidden="true">{count}</span>
      <span className="v-jar-word" aria-hidden="true">{hunting ? 'Find sparkles!' : count === 1 ? 'star' : 'stars'}</span>
    </motion.button>
  );
});
