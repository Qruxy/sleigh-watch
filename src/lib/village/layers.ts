/**
 * The village stage as data. Two painted plates (a tall one for portrait
 * screens, a wide one for landscape), and everything placed on them: the
 * hotspots, Santa, Pip's perches, the picture buttons, and the ambient lights
 * that sit on the painting's real roofs, windows and chimneys.
 *
 * Every coordinate is a percentage of its plate (x of the width, y of the
 * height), measured on the v7 originals (stages/02_art/output-v7). The plate
 * covers the screen like object-fit: cover, so a point stays on its roof at
 * any screen size. Boxes are a centre and a size; anchors are a bottom-centre
 * point and a width (things that stand on the snow).
 */

export type PlateId = 'phone' | 'wide';
export type PerPlate<T> = Record<PlateId, T>;
export interface Pt { x: number; y: number }
/** Centre and size, % of the plate. */
export interface Box { x: number; y: number; w: number; h: number }
/** Bottom-centre point and width, % of the plate. */
export interface Anchor { x: number; y: number; w: number }

export interface Plate {
  /** Pixel size of the original, for the aspect ratio. */
  w: number;
  h: number;
  /** Smaller and full files (under /img/v7). */
  small: string;
  full: string;
  /** object-position of the cover crop, as fractions. Chosen so the tree, post office and stable stay in view. */
  focus: [number, number];
}

export const PLATES: PerPlate<Plate> = {
  phone: { w: 941, h: 1672, small: '/img/v7/village-phone-620.webp', full: '/img/v7/village-phone-941.webp', focus: [0.5, 0.62] },
  wide: { w: 1774, h: 887, small: '/img/v7/village-wide-1200.webp', full: '/img/v7/village-wide-1774.webp', focus: [0.5, 0.5] },
};

/** Width over height, for distances measured in true proportions. */
export const ASPECT: PerPlate<number> = { phone: 941 / 1672, wide: 1774 / 887 };

/* ---------- landmarks (from brief-v7.md, checked on the originals) ---------- */

export const STAR: PerPlate<Pt> = { wide: { x: 50, y: 34 }, phone: { x: 50, y: 42 } };
export const POST_DOOR: PerPlate<Pt> = { wide: { x: 23, y: 69 }, phone: { x: 22, y: 57 } };
export const STABLE_DOOR: PerPlate<Pt> = { wide: { x: 78, y: 68 }, phone: { x: 79, y: 57 } };
export const MOON: PerPlate<Pt> = { wide: { x: 87.6, y: 10.8 }, phone: { x: 81.8, y: 11.5 } };

/* ---------- actors ---------- */

/** Santa stands in the foreground snow; his bottom edge sits in a snowbank. */
export const SANTA: PerPlate<Anchor> = { wide: { x: 37.5, y: 101, w: 22 }, phone: { x: 58, y: 100.5, w: 60 } };
/** Where the lantern is in the Santa cutout (fractions of the trimmed picture). */
export const SANTA_LANTERN: Pt = { x: 0.19, y: 0.51 };
/** Pixel size of the trimmed Santa (for its aspect). */
export const SANTA_SIZE = { w: 1341, h: 1162 };

/** Pip's size when standing (width, % of the plate). */
export const PIP_W: PerPlate<number> = { wide: 5.6, phone: 11.5 };

/* ---------- places and hotspots ---------- */

/** Keys of the places a hotspot can open (the page's room keys). */
export type PlaceKey = 'track' | 'write' | 'team' | 'advent' | 'cam' | 'radio' | 'tonight' | 'grown';

/** Invisible hotspots over painted things. */
export interface Spot {
  id: 'post' | 'tree' | 'stable' | 'moon' | 'sky' | 'snow';
  box: PerPlate<Box>;
  round?: boolean;
}

export const SPOTS: Record<Spot['id'], Spot> = {
  post: { id: 'post', box: { wide: { x: 19.5, y: 57.5, w: 30, h: 39 }, phone: { x: 18.3, y: 53, w: 36.7, h: 20 } } },
  tree: { id: 'tree', box: { wide: { x: 50, y: 54, w: 20, h: 52 }, phone: { x: 50.2, y: 52.2, w: 30.5, h: 24.5 } } },
  stable: { id: 'stable', box: { wide: { x: 80.8, y: 57.5, w: 32.8, h: 37 }, phone: { x: 81.6, y: 54.2, w: 36.7, h: 16.5 } } },
  moon: { id: 'moon', round: true, box: { wide: { x: 87.6, y: 10.8, w: 6.4, h: 12.8 }, phone: { x: 81.8, y: 11.5, w: 14, h: 7.9 } } },
  /** Christmas Eve only: the whole sky finds Santa. */
  sky: { id: 'sky', box: { wide: { x: 50, y: 15, w: 100, h: 30 }, phone: { x: 50, y: 20, w: 100, h: 34 } } },
  snow: { id: 'snow', box: { wide: { x: 50, y: 89, w: 100, h: 22 }, phone: { x: 50, y: 83, w: 100, h: 34 } } },
};

/** Picture buttons standing on the snow (or flying in the sky), for places without a building in the painting.
 *  `want` is where each would like to stand (centre, plate %); frame.ts moves it to the nearest free,
 *  visible spot on the actual screen. `label` is the short word printed under the picture. */
export interface Badge {
  place: PlaceKey | 'fly';
  img: string;
  /** Pixel size of the picture, for its aspect. */
  size: [number, number];
  label: string;
  want: PerPlate<Pt>;
  grownOnly?: boolean;
}

export const BADGES: Badge[] = [
  // The invitation to fly: the same practice flight as the moon (on Christmas Eve it finds Santa).
  { place: 'fly', img: '/img/v7/enamel-sleigh.webp', size: [200, 154], label: 'Fly with Santa', want: { wide: { x: 76.5, y: 13 }, phone: { x: 82, y: 23 } } },
  // Phone: Camera and Radio side by side on the snow path, above Santa (not stacked down the left edge by the lamp post).
  { place: 'cam', img: '/img/v7/enamel-camera.webp', size: [200, 175], label: 'Camera', want: { wide: { x: 28, y: 92 }, phone: { x: 16, y: 72 } } },
  { place: 'radio', img: '/img/v7/enamel-radio.webp', size: [200, 163], label: 'Radio', want: { wide: { x: 35, y: 92 }, phone: { x: 40, y: 70.5 } } },
  // The globe on the snow opens the Sky just to look (spin it, find home); the moon flies a practice flight.
  { place: 'track', img: '/img/v7/enamel-globe.webp', size: [156, 200], label: 'Globe', want: { wide: { x: 69, y: 91 }, phone: { x: 14, y: 22 } } },
  { place: 'tonight', img: '/img/icon-moon.webp', size: [256, 256], label: 'Tonight', grownOnly: true, want: { wide: { x: 80, y: 92 }, phone: { x: 84, y: 40 } } },
  { place: 'grown', img: '/img/v7/enamel-book.webp', size: [172, 200], label: 'Grown-ups', grownOnly: true, want: { wide: { x: 87, y: 92 }, phone: { x: 50, y: 86 } } },
];

/** Short words on the buildings themselves (each part of its building's button). */
export const TAGS: { id: 'write' | 'team'; text: string; at: PerPlate<Pt> }[] = [
  { id: 'write', text: 'Letter', at: { wide: { x: 23.3, y: 80 }, phone: { x: 22, y: 64.6 } } },
  { id: 'team', text: 'Reindeer', at: { wide: { x: 78.4, y: 78.6 }, phone: { x: 79, y: 64.6 } } },
];

/** Painted things no button may cover (left, top, right, bottom in plate %). */
export const KEEP_CLEAR: PerPlate<{ id: string; box: [number, number, number, number] }[]> = {
  wide: [
    { id: 'tree', box: [40, 29, 61, 81] },
    { id: 'post-door', box: [20, 59, 26.5, 77] },
    { id: 'stable-door', box: [71.5, 58, 85, 76] },
    { id: 'post-sign', box: [20.5, 46, 26, 56] },
  ],
  phone: [
    { id: 'tree', box: [34, 40, 66, 66.5] },
    { id: 'post-door', box: [17, 52, 27, 62] },
    { id: 'stable-door', box: [70, 52, 88, 63] },
  ],
};

/** Santa in the foreground: centre and width (plate %), and how high his head may reach (plate %),
 *  so he never covers the tree, the presents or a door. His snowbank sits on the screen's bottom edge. */
export const SANTA_FIT: PerPlate<{ cx: number; w: number; maxTop: number; minPx: number }> = {
  wide: { cx: 13.2, w: 16.5, maxTop: 61, minPx: 120 },
  phone: { cx: 63, w: 52, maxTop: 66.5, minPx: 150 },
};

/** The hidden sparkles (the jar starts the hunt): tucked into painted details. */
export const HUNT: { id: string; at: PerPlate<Pt>; line: (name: string) => string; note: number }[] = [
  { id: 'sign', at: { wide: { x: 23.1, y: 52.1 }, phone: { x: 21.8, y: 51.3 } }, line: () => 'A sparkle on the Post Office sign!', note: 784 },
  { id: 'flag', at: { wide: { x: 26.4, y: 36.4 }, phone: { x: 25.8, y: 44.4 } }, line: () => 'The little red flag was hiding one!', note: 880 },
  { id: 'chimney', at: { wide: { x: 12.5, y: 41.8 }, phone: { x: 8.6, y: 46.4 } }, line: () => 'A sparkle by the chimney smoke!', note: 988 },
  { id: 'horseshoe', at: { wide: { x: 77.5, y: 53 }, phone: { x: 78.4, y: 51.7 } }, line: (n) => `The lucky horseshoe twinkled${n ? ` for ${n}` : ''}!`, note: 1046.5 },
  { id: 'vane', at: { wide: { x: 81.5, y: 33.6 }, phone: { x: 82.9, y: 42.6 } }, line: () => 'The reindeer on the roof found one!', note: 1174.7 },
];

/** Today's advent ornament hangs on the tree (bottom-centre and width, plate %); frame.ts keeps it at least 48 px. */
// Phone: hung a little higher (it was 60.5) so its 'Calendar' word sits on the branches, clear of the presents.
export const ORNAMENT: PerPlate<Anchor> = { wide: { x: 56.3, y: 66, w: 2.7 }, phone: { x: 42, y: 58, w: 6.2 } };
export const BAUBLES = ['/img/v7/bauble-red.webp', '/img/v7/bauble-teal.webp', '/img/v7/bauble-blue.webp', '/img/v7/bauble-plum.webp'];

/** Where Pip lands for each place (his feet), and where he starts. */
export const PERCH: PerPlate<Record<PlaceKey | 'home', Pt>> = {
  wide: {
    home: { x: 27.8, y: 67.6 }, write: { x: 27.8, y: 67.6 }, team: { x: 70.6, y: 70.2 }, track: { x: 82, y: 19 },
    advent: { x: 58.6, y: 76.5 }, cam: { x: 17, y: 85 }, radio: { x: 24, y: 87.3 }, tonight: { x: 69.5, y: 87.5 }, grown: { x: 76, y: 87 },
  },
  phone: {
    home: { x: 30.6, y: 52.6 }, write: { x: 30.6, y: 52.6 }, team: { x: 68.6, y: 59.6 }, track: { x: 68, y: 15.5 },
    advent: { x: 57, y: 63.6 }, cam: { x: 17, y: 72.3 }, radio: { x: 17, y: 83.5 }, tonight: { x: 12, y: 63.5 }, grown: { x: 23.5, y: 62.8 },
  },
};

/** The order Pip suggests places in (the first one not visited yet). */
export const PIP_ORDER: PlaceKey[] = ['write', 'team', 'track', 'advent', 'cam', 'radio'];

/* ---------- ambient lights, all on the painting's own features ---------- */

/** Bulb strings along the roofs (polylines); dots are spread along them. */
export const ROOFS: PerPlate<Pt[][]> = {
  wide: [
    [{ x: 6.6, y: 60.6 }, { x: 15, y: 60 }],
    [{ x: 7.2, y: 53.1 }, { x: 8.6, y: 49.6 }, { x: 10, y: 53.1 }],
    [{ x: 11.3, y: 52.5 }, { x: 12.8, y: 48.4 }, { x: 14.4, y: 52.5 }],
    [{ x: 15.6, y: 58.8 }, { x: 19.6, y: 50 }, { x: 23.6, y: 41.9 }, { x: 28.6, y: 50.6 }, { x: 34.1, y: 60.6 }],
    [{ x: 64.4, y: 62.8 }, { x: 70, y: 54 }, { x: 75.9, y: 45 }],
    [{ x: 76.5, y: 45.6 }, { x: 86, y: 50 }, { x: 97.2, y: 56.9 }],
  ],
  phone: [
    [{ x: 0.5, y: 55 }, { x: 11, y: 55 }],
    [{ x: 1.1, y: 51.6 }, { x: 3.3, y: 50 }, { x: 8.3, y: 50 }],
    [{ x: 11.7, y: 53.8 }, { x: 16.7, y: 50.3 }, { x: 22.2, y: 47.2 }, { x: 28.9, y: 50.6 }, { x: 36.1, y: 55 }],
    [{ x: 63.9, y: 55.3 }, { x: 68.9, y: 52.5 }, { x: 74.4, y: 50.3 }, { x: 78.9, y: 49 }],
    [{ x: 78.9, y: 49 }, { x: 84.4, y: 50.6 }, { x: 92.2, y: 53.1 }, { x: 99.4, y: 54.4 }],
  ],
};

/** Spacing of roof dots, in % of the plate's height (true proportions). */
export const DOT_STEP: PerPlate<number> = { wide: 2.4, phone: 1.25 };

/** A garland spiral on the tree (generated: base, top and spread per plate). */
export const TREE_CONE: PerPlate<{ top: number; base: number; spread: number; n: number }> = {
  wide: { top: 38, base: 74, spread: 8.6, n: 26 },
  phone: { top: 45, base: 62, spread: 13, n: 24 },
};

/** Lit windows (centre and size). */
export const WINDOWS: PerPlate<Box[]> = {
  wide: [
    { x: 11.9, y: 66.2, w: 5.5, h: 8 }, { x: 31, y: 66.2, w: 3.8, h: 7.5 }, { x: 22.8, y: 62, w: 3, h: 4 },
    { x: 8.6, y: 53.8, w: 1.6, h: 3.5 }, { x: 12.7, y: 53.1, w: 1.6, h: 3.5 }, { x: 30, y: 54.6, w: 1.4, h: 3 },
    { x: 68.6, y: 65.6, w: 3, h: 6 }, { x: 89.7, y: 65, w: 2.6, h: 6 }, { x: 93.6, y: 65, w: 2.6, h: 6 },
    { x: 81.25, y: 44.4, w: 2, h: 3 }, { x: 77.8, y: 67.5, w: 7, h: 12 },
    { x: 38.25, y: 56.5, w: 2.2, h: 2.4 }, { x: 65.75, y: 53.75, w: 2.2, h: 2.2 }, { x: 92.8, y: 52.5, w: 2, h: 2 }, { x: 5, y: 50.6, w: 2, h: 2 },
  ],
  phone: [
    { x: 6.7, y: 57.5, w: 6, h: 4 }, { x: 32.2, y: 57.8, w: 4.5, h: 4 }, { x: 21.4, y: 55.6, w: 4, h: 2.5 },
    { x: 3.6, y: 52, w: 2.2, h: 2 }, { x: 8.7, y: 51.75, w: 2.2, h: 2 },
    { x: 67.4, y: 57.2, w: 3.6, h: 3 }, { x: 93.9, y: 56.9, w: 3, h: 3 }, { x: 97.8, y: 56.9, w: 3, h: 3 },
    { x: 83, y: 48, w: 2.6, h: 1.6 }, { x: 79.4, y: 58.4, w: 10, h: 5.5 },
    { x: 34.2, y: 48.9, w: 2.6, h: 1.3 }, { x: 66.7, y: 49.1, w: 2.6, h: 1.3 },
  ],
};

/** Lanterns and lamps on posts and doors (warm flicker). */
export const LAMPS: PerPlate<Pt[]> = {
  wide: [
    { x: 18.75, y: 63 }, { x: 26.75, y: 63.5 }, { x: 36.9, y: 67.5 }, { x: 62.2, y: 66.25 }, { x: 77.9, y: 61.25 },
    { x: 86.75, y: 67.5 }, { x: 12.5, y: 85 }, { x: 87.8, y: 86.9 },
  ],
  phone: [{ x: 15.6, y: 56.4 }, { x: 27.1, y: 56.4 }, { x: 79.1, y: 55.4 }, { x: 13.6, y: 80.1 }, { x: 85.3, y: 81.25 }],
};

/** Chimney tops for smoke. */
export const SMOKE: PerPlate<Pt[]> = {
  wide: [{ x: 12.5, y: 40.5 }, { x: 38.5, y: 52.6 }, { x: 65.2, y: 51 }, { x: 93.1, y: 47 }],
  phone: [{ x: 8.7, y: 45.8 }, { x: 34.2, y: 48.3 }, { x: 66.8, y: 48.6 }],
};

/** Painted stars that twinkle. */
export const SKY_STARS: PerPlate<Pt[]> = {
  wide: [{ x: 7.2, y: 6.4 }, { x: 10.3, y: 11.5 }, { x: 70.3, y: 5.9 }, { x: 95.4, y: 5.1 }, { x: 96.3, y: 16.6 }, { x: 33, y: 9 }, { x: 56, y: 6 }],
  phone: [{ x: 10.3, y: 5.5 }, { x: 15.6, y: 10 }, { x: 91.7, y: 5.3 }, { x: 94, y: 16 }, { x: 40, y: 22 }, { x: 22, y: 27 }],
};

/** The aurora band (it shimmers over the painted one). */
export const AURORA: PerPlate<Box> = { wide: { x: 50, y: 31, w: 100, h: 24 }, phone: { x: 50, y: 36.5, w: 100, h: 16 } };

/* ---------- helpers ---------- */

/** Points spread evenly along a polyline, `step` apart (in true proportions). */
export function along(line: Pt[], step: number, aspect: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const len = Math.hypot((b.x - a.x) * aspect, b.y - a.y);
    const n = Math.max(1, Math.round(len / step));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/** The garland spiral on the tree. */
export function treeDots(p: PlateId): Pt[] {
  const c = TREE_CONE[p];
  const star = STAR[p];
  const out: Pt[] = [];
  for (let k = 0; k < c.n; k++) {
    const t = (k + 0.5) / c.n;
    out.push({ x: star.x + Math.sin(t * Math.PI * 7.5) * c.spread * (0.15 + 0.85 * t) * 0.92, y: c.top + (c.base - c.top) * t });
  }
  return out;
}

/** Distance between two plate points, in % of the plate height (true proportions). */
export function plateDistance(p: PlateId, a: Pt, b: Pt): number {
  return Math.hypot((a.x - b.x) * ASPECT[p], a.y - b.y);
}

/** CSS variables that place a box on either plate (see .vp in village.css). */
export function boxVars(b: PerPlate<Box>): Record<string, string> {
  return {
    '--wl': `${b.wide.x - b.wide.w / 2}%`, '--wt': `${b.wide.y - b.wide.h / 2}%`, '--ww': `${b.wide.w}%`, '--wh': `${b.wide.h}%`,
    '--pl': `${b.phone.x - b.phone.w / 2}%`, '--pt': `${b.phone.y - b.phone.h / 2}%`, '--pw': `${b.phone.w}%`, '--ph': `${b.phone.h}%`,
  };
}

/** CSS variables for something standing on the snow: bottom-centre and width (see .va in village.css). */
export function anchorVars(a: PerPlate<Anchor>): Record<string, string> {
  return {
    '--wl': `${a.wide.x - a.wide.w / 2}%`, '--wb': `${100 - a.wide.y}%`, '--ww': `${a.wide.w}%`,
    '--pl': `${a.phone.x - a.phone.w / 2}%`, '--pb': `${100 - a.phone.y}%`, '--pw': `${a.phone.w}%`,
  };
}

/** CSS variables for a point (see .vpt in village.css). */
export function ptVars(p: PerPlate<Pt>): Record<string, string> {
  return { '--wx': `${p.wide.x}%`, '--wy': `${p.wide.y}%`, '--px': `${p.phone.x}%`, '--py': `${p.phone.y}%` };
}
