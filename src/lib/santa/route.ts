/**
 * Sleigh Watch: the flight model.
 *
 * A deterministic story, computed in the browser. The route is 1,386 real
 * towns (GeoNames, CC BY 4.0) chosen so the sleigh covers every inhabited
 * part of the map. Each town is reached within minutes of its own local
 * midnight, and each 12-minute stretch of the night is flown as one
 * north-south pass, so Santa sweeps westward like the real night does.
 * Built by _tools/build_route_v2.py. Nothing here talks to a server.
 */
import raw from './towns.json';

export interface Stop {
  id: number;
  name: string;
  /** "Florida, USA" or "Japan". */
  country: string;
  lat: number;
  lon: number;
  band: number;
  /** Radio story for the bigger stops ('' for most towns). */
  text: string;
  /** IANA time zone of the town. */
  tz: string;
  /** Arrival as epoch ms. */
  t: number;
}

export const REINDEER_ORDER = [
  'Rudolph', 'Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen',
] as const;
export type ReindeerName = (typeof REINDEER_ORDER)[number];

type Row = [string, string, number, number, number, number, number, string];
const data = raw as unknown as { tz: string[]; towns: Row[] };
export const STOPS: Stop[] = data.towns.map(([name, country, lat, lon, t, band, tz, text], id) => ({
  id, name, country, lat, lon, band, text, tz: data.tz[tz], t: t * 1000,
}));
/** The stops with a radio story, in flight order. */
export const STORY_STOPS = STOPS.filter((s) => s.text);

/** Santa's workshop, at the top of the world. */
export const POLE = { lat: 87.6, lon: 0 };
/** Wheels up: an hour before the first midnight. */
export const TAKEOFF = STOPS[0].t - 55 * 60_000;
/** Home again after the last stop. */
export const HOME = STOPS[STOPS.length - 1].t + 50 * 60_000;
/** The tracker opens Dec 1 and closes after Epiphany. */
export const SEASON_END = Date.parse('2027-01-07T00:00:00Z');

/** Gifts delivered by the end of the night. A story number, kept round. */
const TOTAL_GIFTS = 2_400_000_000;
const BAND_WEIGHT = [0, 1, 3, 8, 20, 40];
const weights = STOPS.map((s) => BAND_WEIGHT[s.band] ?? 1);
const weightSum = weights.reduce((a, b) => a + b, 0);
/** Gifts delivered once stop i is finished. */
const giftsAfter: number[] = [];
weights.reduce((acc, w, i) => (giftsAfter[i] = acc + (w / weightSum) * TOTAL_GIFTS), 0);

const R = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Point a fraction f of the way along the great circle from a to b. */
export function greatCircle(a: { lat: number; lon: number }, b: { lat: number; lon: number }, f: number) {
  const φ1 = toRad(a.lat), λ1 = toRad(a.lon), φ2 = toRad(b.lat), λ2 = toRad(b.lon);
  const d = distanceKm(a, b) / R;
  if (d < 1e-9) return { lat: a.lat, lon: a.lon };
  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
  const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
  const z = A * Math.sin(φ1) + B * Math.sin(φ2);
  return { lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lon: toDeg(Math.atan2(y, x)) };
}

/** Cumulative km flown on arrival at stop i (from the Pole). */
const kmAt: number[] = [];
STOPS.forEach((s, i) => {
  kmAt[i] = i === 0 ? distanceKm(POLE, s) : kmAt[i - 1] + distanceKm(STOPS[i - 1], s);
});

export type Phase = 'preflight' | 'flying' | 'home';

export interface SantaState {
  phase: Phase;
  lat: number;
  lon: number;
  /** True when the sleigh is travelling west (art is mirrored). */
  westward: boolean;
  /** Index of the last stop reached, -1 before the first. */
  lastIndex: number;
  /** Index of the next stop, or -1 when heading home / home. */
  nextIndex: number;
  /** True while parked at a stop. */
  landed: boolean;
  gifts: number;
  km: number;
}

/** Time Santa stays on the ground: 40% of the leg, at most four minutes. */
const dwellMs = (i: number) =>
  i < STOPS.length - 1 ? Math.min((STOPS[i + 1].t - STOPS[i].t) * 0.4, 4 * 60_000) : 4 * 60_000;

export function santaAt(now: number): SantaState {
  if (now < TAKEOFF) {
    return { phase: 'preflight', ...POLE, westward: true, lastIndex: -1, nextIndex: 0, landed: true, gifts: 0, km: 0 };
  }
  if (now >= HOME) {
    return {
      phase: 'home', ...POLE, westward: true, lastIndex: STOPS.length - 1, nextIndex: -1, landed: true,
      gifts: TOTAL_GIFTS, km: kmAt[STOPS.length - 1] + distanceKm(STOPS[STOPS.length - 1], POLE),
    };
  }
  // Pole -> first stop.
  if (now < STOPS[0].t) {
    const f = (now - TAKEOFF) / (STOPS[0].t - TAKEOFF);
    const p = greatCircle(POLE, STOPS[0], f);
    return { phase: 'flying', ...p, westward: false, lastIndex: -1, nextIndex: 0, landed: false, gifts: 0, km: kmAt[0] * f };
  }
  // Binary search the last stop reached.
  let lo = 0, hi = STOPS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (STOPS[mid].t <= now) lo = mid; else hi = mid - 1;
  }
  const i = lo;
  const here = STOPS[i];
  const isLast = i === STOPS.length - 1;
  const next = isLast ? POLE : STOPS[i + 1];
  const legEnd = isLast ? HOME : STOPS[i + 1].t;
  const dwell = dwellMs(i);
  const prevGifts = i === 0 ? 0 : giftsAfter[i - 1];
  if (now < here.t + dwell) {
    const f = (now - here.t) / dwell;
    return {
      phase: 'flying', lat: here.lat, lon: here.lon, westward: true, lastIndex: i, nextIndex: isLast ? -1 : i + 1,
      landed: true, gifts: prevGifts + (giftsAfter[i] - prevGifts) * f, km: kmAt[i],
    };
  }
  const f = (now - here.t - dwell) / (legEnd - here.t - dwell);
  const p = greatCircle(here, next, f);
  const dLon = ((next.lon - here.lon + 540) % 360) - 180;
  return {
    phase: 'flying', ...p, westward: dLon < 0, lastIndex: i, nextIndex: isLast ? -1 : i + 1, landed: false,
    gifts: giftsAfter[i], km: kmAt[i] + distanceKm(here, next) * f,
  };
}

/** Which reindeer is on the radio for a stop. */
export const reindeerFor = (stopId: number): ReindeerName => REINDEER_ORDER[stopId % REINDEER_ORDER.length];

/** How many recent legs the bright trail shows; older legs fade. */
export const RECENT_LEGS = 14;

/** Visited stops for the trail, oldest first, ending at the sleigh. */
export function trailCoords(state: SantaState): [number, number][] {
  if (state.phase === 'preflight') return [];
  const pts: [number, number][] = [[POLE.lon, POLE.lat]];
  for (let i = 0; i <= state.lastIndex; i++) pts.push([STOPS[i].lon, STOPS[i].lat]);
  if (state.phase === 'flying') pts.push([state.lon, state.lat]);
  else pts.push([POLE.lon, POLE.lat]);
  return pts;
}

/** UTC offset in minutes for an IANA zone at an instant (browser Intl). */
export function zoneOffsetMinutes(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - at) / 60_000);
}

/** Local midnight on Christmas Eve in a zone, nudged by longitude (the route's own rule). */
function midnightRule(timeZone: string, lon: number): number {
  const guess = Date.parse('2026-12-25T00:00:00Z');
  let off = 0;
  try { off = zoneOffsetMinutes(timeZone, guess); } catch { /* unknown zone: UTC */ }
  const localMidnight = guess - off * 60_000;
  const d = ((lon - off / 4 + 540) % 360) - 180;
  return localMidnight + Math.max(-45, Math.min(45, -d * 4)) * 60_000;
}

/** Nearest stop on the route to a point. */
export function nearestStop(lat: number, lon: number): Stop {
  let best = STOPS[0], bestD = Infinity;
  for (const s of STOPS) {
    const d = distanceKm({ lat, lon }, s);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/**
 * When Santa reaches a family. Near the route (most homes), it is a short hop
 * after the nearest stop; far from any stop, the same midnight rule the
 * route follows.
 */
export function arrivalFor(lat: number, lon: number, timeZone: string): { at: number; via: Stop | null } {
  const s = nearestStop(lat, lon);
  const d = distanceKm({ lat, lon }, s);
  if (d < 350) return { at: s.t + Math.round(d / 35) * 60_000, via: s };
  return { at: midnightRule(timeZone, lon), via: null };
}

/** Route stops within `km` of a point, in flight order. */
export function stopsNear(lat: number, lon: number, km: number): Stop[] {
  return STOPS.filter((s) => distanceKm({ lat, lon }, s) <= km);
}
