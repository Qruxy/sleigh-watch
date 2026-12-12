/**
 * The "Sleigh Watch" wordmark: hand-set letters, each tipped a little, on a
 * lantern-gold ribbon with folded tails and a stitched edge. Drawn in SVG so
 * it stays crisp at any size; the name is real text for screen readers.
 */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 236 60" className={className} role="img" aria-label="Sleigh Watch">
      <defs>
        <linearGradient id="wm-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffeaa3" />
          <stop offset="0.45" stopColor="#f6c048" />
          <stop offset="1" stopColor="#c7861d" />
        </linearGradient>
        <linearGradient id="wm-tail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d99a2b" />
          <stop offset="1" stopColor="#8f5a10" />
        </linearGradient>
        <filter id="wm-shadow" x="-10%" y="-20%" width="120%" height="160%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#02050c" floodOpacity="0.55" />
        </filter>
      </defs>
      <g filter="url(#wm-shadow)">
        {/* Folded tails behind the band. */}
        <path d="M22 20 L2 22 L10 33 L3 45 L24 44 Z" fill="url(#wm-tail)" />
        <path d="M214 20 L234 22 L226 33 L233 45 L212 44 Z" fill="url(#wm-tail)" />
        <path d="M22 20 L24 44 L30 40 Z" fill="#6b3f08" opacity="0.7" />
        <path d="M214 20 L212 44 L206 40 Z" fill="#6b3f08" opacity="0.7" />
        {/* The band, with a gentle wave. */}
        <path d="M18 14 Q118 4 218 14 L218 42 Q118 33 18 42 Z" fill="url(#wm-gold)" stroke="#8a5a12" strokeWidth="1.3" />
        <path d="M22 17.5 Q118 8 214 17.5 M22 38.5 Q118 29.5 214 38.5" fill="none" stroke="#fff3c9" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.85" />
        {/* A tiny star on the ribbon's left end. */}
        <path d="M30 24.5l1.3 2.8 3 .3-2.3 2 .7 3-2.7-1.6-2.7 1.6.7-3-2.3-2 3-.3z" fill="#b3122b" />
      </g>
      <text
        x="122"
        y="34.5"
        textAnchor="middle"
        fontFamily="var(--font-display), system-ui, sans-serif"
        fontWeight="700"
        fontSize="22"
        fill="#9b1428"
        stroke="#fff6d8"
        strokeWidth="2.6"
        paintOrder="stroke"
        rotate="-5 3 -2 4 -3 2 0 -4 3 -2 4 -1"
        letterSpacing="0.4"
        aria-hidden="true"
      >
        Sleigh Watch
      </text>
    </svg>
  );
}
