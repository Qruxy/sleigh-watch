'use client';

/**
 * Picture wishes for children who cannot write yet: glossy die-cut stickers
 * drawn here as SVG (no text inside the pictures). Tapping one puts its words
 * on a wish line of the letter, so the reply (compose.ts) reads it like a
 * typed wish. The present is the painted gift icon.
 */
import { useId } from 'react';
import { asset } from '@/lib/asset';

export interface WishSticker {
  key: string;
  /** Short word under the picture. */
  word: string;
  /** What goes on the wish line (and what compose.ts reads). */
  wish: string;
}

export const STICKERS: WishSticker[] = [
  { key: 'puppy', word: 'Puppy', wish: 'a puppy' },
  { key: 'kitten', word: 'Kitten', wish: 'a kitten' },
  { key: 'bike', word: 'Bike', wish: 'a red bike' },
  { key: 'teddy', word: 'Teddy', wish: 'a teddy bear' },
  { key: 'train', word: 'Train', wish: 'a toy train' },
  { key: 'book', word: 'Books', wish: 'a story book' },
  { key: 'paints', word: 'Paints', wish: 'a paint set' },
  { key: 'rocket', word: 'Rocket', wish: 'a toy rocket' },
  { key: 'dino', word: 'Dinosaur', wish: 'a dinosaur' },
  { key: 'ball', word: 'Ball', wish: 'a bouncy ball' },
  { key: 'snow', word: 'Snow', wish: 'snow!' },
  { key: 'gift', word: 'Surprise', wish: 'a surprise' },
];

/** The sticker whose words are on this wish line, if any. */
export function stickerFor(wish: string): WishSticker | undefined {
  const w = wish.trim().toLowerCase();
  return w ? STICKERS.find((s) => s.wish === w) : undefined;
}

/** One sticker picture. `size` is the drawn size in CSS pixels. */
export function StickerArt({ k, size = 64 }: { k: string; size?: number }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = `stk${raw}`;
  if (k === 'gift') {
    // The painted present: its own soft shadow stands in for the sticker edge.
    // eslint-disable-next-line @next/next/no-img-element -- small static icon
    return <img src={asset('/img/icon-gift.webp')} alt="" width={size} height={size} className="p4-gift-art" style={{ width: size, height: size }} />;
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false" className="block overflow-visible">
      <defs>
        {/* Die-cut sticker: a cream edge grown from the picture's own outline, then a soft shadow. */}
        <filter id={`${id}-die`} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="4.5" result="grow" />
          <feFlood floodColor="#fffaf0" />
          <feComposite in2="grow" operator="in" result="edge" />
          <feGaussianBlur in="grow" stdDeviation="2.4" result="blur" />
          <feOffset in="blur" dy="3" result="drop" />
          <feFlood floodColor="#3a1d08" floodOpacity="0.42" />
          <feComposite in2="drop" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="edge" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={`${id}-gloss`} cx="35%" cy="28%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PAL[k]?.[0] ?? '#ccc'} />
          <stop offset="1" stopColor={PAL[k]?.[1] ?? '#999'} />
        </linearGradient>
        <clipPath id={`${id}-ball`}><circle cx="50" cy="52" r="32" /></clipPath>
      </defs>
      <g filter={`url(#${id}-die)`}>{ART[k]?.(id)}</g>
    </svg>
  );
}

const PAL: Record<string, [string, string]> = {
  puppy: ['#e2ab72', '#b06b34'],
  kitten: ['#f8bd6c', '#de8530'],
  bike: ['#ff5468', '#b8152c'],
  teddy: ['#c98a52', '#8f5627'],
  train: ['#4f8ff0', '#1d4fae'],
  book: ['#e2384c', '#9b1225'],
  paints: ['#f3d39c', '#cf9f58'],
  rocket: ['#ffffff', '#c9d3e6'],
  dino: ['#7ad25c', '#2f8f3c'],
  ball: ['#ff5a5a', '#c8202f'],
  snow: ['#bfe9ff', '#5fb6ee'],
};

const dark = '#2a1a12';

const ART: Record<string, (id: string) => React.ReactNode> = {
  puppy: (id) => (
    <>
      <ellipse cx="25" cy="46" rx="11" ry="21" transform="rotate(22 25 46)" fill="#7a4520" />
      <ellipse cx="75" cy="46" rx="11" ry="21" transform="rotate(-22 75 46)" fill="#7a4520" />
      <circle cx="50" cy="48" r="27" fill={`url(#${id}-a)`} />
      <ellipse cx="61" cy="42" rx="9" ry="8" fill="#8a5228" opacity="0.55" />
      <ellipse cx="50" cy="62" rx="15" ry="11" fill="#f7e6cc" />
      <circle cx="40" cy="44" r="4" fill={dark} /><circle cx="41.4" cy="42.6" r="1.3" fill="#fff" />
      <circle cx="60" cy="44" r="4" fill={dark} /><circle cx="61.4" cy="42.6" r="1.3" fill="#fff" />
      <ellipse cx="50" cy="56" rx="5.5" ry="4" fill={dark} /><ellipse cx="48.6" cy="54.8" rx="1.8" ry="1" fill="#fff" opacity="0.7" />
      <path d="M50 60 q0 5 -6 6 M50 60 q0 5 6 6" stroke={dark} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M46 66 q4 8 8 0 z" fill="#f2737f" />
      <path d="M28 74 q22 12 44 0" stroke="#d7263d" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="81" r="4.5" fill="#f4c542" stroke="#b8862a" strokeWidth="1" />
      <circle cx="50" cy="48" r="27" fill={`url(#${id}-gloss)`} />
    </>
  ),
  kitten: (id) => (
    <>
      <path d="M26 42 L30 14 L48 30 Z" fill="#e08a35" /><path d="M31 34 L33 21 L42 29 Z" fill="#f7a7b2" />
      <path d="M74 42 L70 14 L52 30 Z" fill="#e08a35" /><path d="M69 34 L67 21 L58 29 Z" fill="#f7a7b2" />
      <ellipse cx="50" cy="52" rx="29" ry="25" fill={`url(#${id}-a)`} />
      <path d="M44 30 l2 8 M50 28 v9 M56 30 l-2 8" stroke="#b9661f" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="50" cy="64" rx="15" ry="10" fill="#fff4e4" />
      <ellipse cx="39" cy="50" rx="5.5" ry="6.5" fill="#79c94e" /><ellipse cx="39" cy="50" rx="1.8" ry="5" fill={dark} /><circle cx="40.6" cy="47.6" r="1.3" fill="#fff" />
      <ellipse cx="61" cy="50" rx="5.5" ry="6.5" fill="#79c94e" /><ellipse cx="61" cy="50" rx="1.8" ry="5" fill={dark} /><circle cx="62.6" cy="47.6" r="1.3" fill="#fff" />
      <path d="M46.5 59 h7 l-3.5 4 z" fill="#f2737f" />
      <path d="M50 63 q-2 4 -6 3 M50 63 q2 4 6 3" stroke={dark} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M36 62 l-16 -3 M36 66 l-15 2 M64 62 l16 -3 M64 66 l15 2" stroke="#5a3a20" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="50" cy="52" rx="29" ry="25" fill={`url(#${id}-gloss)`} />
    </>
  ),
  bike: (id) => (
    <>
      <circle cx="26" cy="64" r="16" fill="none" stroke="#2b2b36" strokeWidth="5.5" />
      <circle cx="74" cy="64" r="16" fill="none" stroke="#2b2b36" strokeWidth="5.5" />
      <path d="M26 50 v28 M12 64 h28 M16 54 l20 20 M16 74 l20 -20 M74 50 v28 M60 64 h28 M64 54 l20 20 M64 74 l20 -20" stroke="#a9b1c2" strokeWidth="1.2" />
      <path d="M26 64 L46 64 L64 40 L38 40 Z M38 40 L46 64 M64 40 L74 64" stroke={`url(#${id}-a)`} strokeWidth="6" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M38 40 L35 32" stroke="#b8152c" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="34" cy="30" rx="9" ry="3.6" fill={dark} />
      <path d="M64 40 L60 28 L68 26" stroke="#3b3b46" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="46" cy="64" r="4.5" fill="#f4c542" />
      <circle cx="26" cy="64" r="3.2" fill="#d9dde6" /><circle cx="74" cy="64" r="3.2" fill="#d9dde6" />
    </>
  ),
  teddy: (id) => (
    <>
      <circle cx="31" cy="22" r="10" fill="#8f5627" /><circle cx="31" cy="22" r="5.5" fill="#e6b98a" />
      <circle cx="69" cy="22" r="10" fill="#8f5627" /><circle cx="69" cy="22" r="5.5" fill="#e6b98a" />
      <ellipse cx="25" cy="66" rx="8" ry="13" transform="rotate(25 25 66)" fill="#9c602d" />
      <ellipse cx="75" cy="66" rx="8" ry="13" transform="rotate(-25 75 66)" fill="#9c602d" />
      <ellipse cx="50" cy="71" rx="22" ry="20" fill={`url(#${id}-a)`} />
      <ellipse cx="50" cy="74" rx="12" ry="11" fill="#e6b98a" />
      <ellipse cx="36" cy="88" rx="10" ry="7" fill="#9c602d" /><ellipse cx="36" cy="88" rx="5.5" ry="4" fill="#e6b98a" />
      <ellipse cx="64" cy="88" rx="10" ry="7" fill="#9c602d" /><ellipse cx="64" cy="88" rx="5.5" ry="4" fill="#e6b98a" />
      <circle cx="50" cy="36" r="21" fill={`url(#${id}-a)`} />
      <ellipse cx="50" cy="43" rx="10" ry="8" fill="#e6b98a" />
      <ellipse cx="50" cy="40" rx="4" ry="3" fill={dark} />
      <path d="M50 43 v3 q-3 3 -6 1 M50 46 q3 3 6 1" stroke={dark} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <circle cx="42" cy="32" r="2.8" fill={dark} /><circle cx="58" cy="32" r="2.8" fill={dark} />
      <path d="M50 56 L38 50 L38 62 Z M50 56 L62 50 L62 62 Z" fill="#d7263d" /><circle cx="50" cy="56" r="3.6" fill="#a3122a" />
      <circle cx="50" cy="36" r="21" fill={`url(#${id}-gloss)`} />
    </>
  ),
  train: (id) => (
    <>
      <circle cx="30" cy="18" r="5" fill="#f2f4f8" /><circle cx="39" cy="12" r="6" fill="#f2f4f8" /><circle cx="50" cy="9" r="5" fill="#f2f4f8" />
      <rect x="23" y="27" width="11" height="18" rx="2" fill="#2b2b36" /><rect x="20" y="24" width="17" height="6" rx="2" fill="#3b3b46" />
      <rect x="15" y="43" width="47" height="23" rx="7" fill={`url(#${id}-a)`} />
      <rect x="15" y="50" width="47" height="4" fill="#f4c542" />
      <rect x="58" y="31" width="28" height="35" rx="4" fill="#d7263d" />
      <rect x="55" y="26" width="34" height="8" rx="3" fill="#8b1426" />
      <rect x="64" y="37" width="15" height="13" rx="2.5" fill="#fff1b8" />
      <path d="M15 58 L7 70 L15 70 Z" fill="#8b1426" />
      <rect x="11" y="64" width="78" height="7" rx="3" fill="#3b3b46" />
      <circle cx="28" cy="74" r="8.5" fill="#b8152c" /><circle cx="28" cy="74" r="3" fill="#f4c542" />
      <circle cx="47" cy="74" r="8.5" fill="#b8152c" /><circle cx="47" cy="74" r="3" fill="#f4c542" />
      <circle cx="72" cy="73" r="10.5" fill="#b8152c" /><circle cx="72" cy="73" r="3.6" fill="#f4c542" />
      <rect x="15" y="43" width="47" height="23" rx="7" fill={`url(#${id}-gloss)`} />
    </>
  ),
  book: (id) => (
    <>
      <path d="M50 32 Q32 24 11 28 L11 80 Q32 76 50 84 Q68 76 89 80 L89 28 Q68 24 50 32 Z" fill={`url(#${id}-a)`} />
      <path d="M50 30 Q34 21 16 24 L16 74 Q34 70 50 78 Z" fill="#fff8e6" />
      <path d="M50 30 Q66 21 84 24 L84 74 Q66 70 50 78 Z" fill="#fdf0d2" />
      <path d="M22 34 q12 -2 22 2 M22 42 q12 -2 22 2 M22 50 q12 -2 22 2 M22 58 q8 -1 14 1" stroke="#c9b48c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M67 38 l3.2 6.6 7.2 1 -5.2 5 1.2 7.2 -6.4 -3.4 -6.4 3.4 1.2 -7.2 -5.2 -5 7.2 -1 z" fill="#f4c542" stroke="#c4901e" strokeWidth="1" />
      <path d="M50 30 V78" stroke="#c9a46a" strokeWidth="1.6" />
      <path d="M50 30 Q34 21 16 24 L16 40 Q34 36 50 44 Z" fill={`url(#${id}-gloss)`} />
    </>
  ),
  paints: (id) => (
    <>
      <path d="M50 22 C78 20 92 40 86 58 C82 70 70 66 66 74 C62 84 48 86 34 82 C14 76 8 56 16 42 C22 30 34 23 50 22 Z" fill={`url(#${id}-a)`} />
      <circle cx="64" cy="66" r="6" fill="#fffaf0" />
      <circle cx="30" cy="48" r="7" fill="#e23b3b" /><circle cx="44" cy="34" r="7" fill="#f4c542" />
      <circle cx="61" cy="34" r="7" fill="#3a7be0" /><circle cx="74" cy="47" r="6.5" fill="#3fae4d" />
      <circle cx="32" cy="66" r="6.5" fill="#9b4fd1" />
      <path d="M48 84 L80 46" stroke="#8a5228" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M78 48 L86 38" stroke="#c9ced9" strokeWidth="6" strokeLinecap="round" />
      <path d="M85 39 q6 -8 4 -12 q-6 2 -8 9 z" fill="#e23b3b" />
      <path d="M50 22 C78 20 92 40 86 58 L20 40 C26 30 36 23 50 22 Z" fill={`url(#${id}-gloss)`} />
    </>
  ),
  rocket: (id) => (
    <>
      <path d="M42 68 Q50 96 58 68 Z" fill="#ffb02e" /><path d="M45 68 Q50 86 55 68 Z" fill="#fff1a8" />
      <path d="M38 54 L24 72 L39 68 Z" fill="#d7263d" /><path d="M62 54 L76 72 L61 68 Z" fill="#d7263d" />
      <path d="M50 8 C65 21 67 44 62 68 L38 68 C33 44 35 21 50 8 Z" fill={`url(#${id}-a)`} />
      <path d="M50 8 C57 14 61 22 63 30 L37 30 C39 22 43 14 50 8 Z" fill="#d7263d" />
      <circle cx="50" cy="44" r="8.5" fill="#f4c542" /><circle cx="50" cy="44" r="6" fill="#3a7be0" /><circle cx="48" cy="42" r="2" fill="#fff" opacity="0.8" />
      <path d="M44 68 V60 M56 68 V60 M50 68 V58" stroke="#d7263d" strokeWidth="2" />
      <path d="M50 8 C58 16 62 30 62 46 L50 46 Z" fill={`url(#${id}-gloss)`} opacity="0.6" />
    </>
  ),
  dino: (id) => (
    <>
      <path d="M34 48 l4 -9 l4 8 z M44 46 l4 -10 l4 9 z M54 44 l3 -9 l4 8 z M22 56 l2 -8 l5 6 z" fill="#ff9a2e" />
      <path d="M6 72 Q18 66 24 58 Q32 46 46 45 Q58 44 62 34 Q64 18 78 18 Q92 18 92 30 Q92 40 80 41 Q72 42 71 52 Q72 66 66 72 L66 86 L57 86 L57 76 L42 76 L42 86 L33 86 L33 76 Q22 76 6 72 Z" fill={`url(#${id}-a)`} />
      <path d="M38 74 Q50 66 64 70 Q64 76 58 76 L42 76 Z" fill="#c9ee9a" />
      <circle cx="80" cy="26" r="4.2" fill="#fff" /><circle cx="81" cy="26" r="2.4" fill={dark} />
      <path d="M78 35 q6 3 12 -1" stroke={dark} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M70 52 l7 4" stroke="#2f8f3c" strokeWidth="4" strokeLinecap="round" />
      <path d="M62 34 Q64 18 78 18 Q92 18 92 30 L62 40 Z" fill={`url(#${id}-gloss)`} />
    </>
  ),
  ball: (id) => (
    <>
      <circle cx="50" cy="52" r="32" fill={`url(#${id}-a)`} />
      <g clipPath={`url(#${id}-ball)`}>
        <path d="M10 38 Q50 58 90 38" stroke="#f4c542" strokeWidth="11" fill="none" />
        <path d="M10 62 Q50 82 90 62" stroke="#3a7be0" strokeWidth="11" fill="none" />
        <path d="M10 50 Q50 70 90 50" stroke="#fff8e6" strokeWidth="4" fill="none" />
      </g>
      <circle cx="50" cy="52" r="32" fill={`url(#${id}-gloss)`} />
    </>
  ),
  snow: (id) => (
    <>
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <g key={r} transform={`rotate(${r} 50 50)`}>
          <path d="M50 50 V14 M50 26 l-9 -8 M50 26 l9 -8 M50 38 l-7 -6 M50 38 l7 -6" stroke={`url(#${id}-a)`} strokeWidth="6.5" strokeLinecap="round" fill="none" />
          <path d="M50 46 V16" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
        </g>
      ))}
      <circle cx="50" cy="50" r="7" fill="#e8f7ff" stroke="#5fb6ee" strokeWidth="2" />
    </>
  ),
};
