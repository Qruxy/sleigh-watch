'use client';

/**
 * The child's name and the family's place. Kept in this browser's
 * localStorage only: no request ever carries them (see the grown-ups corner).
 */
import { useCallback, useEffect, useState } from 'react';
import { STOPS, arrivalFor, nearestStop, zoneOffsetMinutes, type Stop } from '@/lib/santa/route';

const KEY = 'sleighwatch-spotter-v1';

export interface Home {
  /** "Tampa" or "Home". */
  label: string;
  /** "Florida, USA", for the picker. */
  region: string;
  lat: number;
  lon: number;
  /** IANA time zone of the place. */
  tz: string;
  source: 'device' | 'search';
}

export interface Spotter {
  /** Child's first name, or '' when not set. */
  name: string;
  home: Home | null;
  /** This device's time zone (the fallback guess). */
  timeZone: string;
}

/**
 * Until the family sets a place, guess from this device's time zone: the
 * route town named after the zone's city (New York for US Eastern), else the
 * biggest route town in that zone.
 */
export function guessStop(timeZone: string): Stop {
  const city = (timeZone.split('/').pop() ?? '').replace(/_/g, ' ').toLowerCase();
  const same = STOPS.filter((s) => s.tz === timeZone);
  const own = city ? same.find((s) => s.name.toLowerCase().startsWith(city)) : undefined;
  if (own) return own;
  if (same.length) return same.reduce((a, b) => (b.band > a.band ? b : a));
  let off = 0;
  try { off = zoneOffsetMinutes(timeZone, Date.UTC(2026, 11, 25)); } catch { /* unknown zone: UTC */ }
  const midnight = Date.UTC(2026, 11, 25) - off * 60_000;
  return STOPS.reduce((a, b) => (Math.abs(b.t - midnight) < Math.abs(a.t - midnight) ? b : a));
}

export const EMPTY_SPOTTER: Spotter = { name: '', home: null, timeZone: 'America/New_York' };

const NAME_JUNK = new RegExp("[^\\p{L}\\p{M}' -]", 'gu');

export function cleanName(raw: string): string {
  // Letters from any alphabet, apostrophes, hyphens and spaces only (Unicode classes need the u flag).
  return raw.replace(NAME_JUNK, '').replace(/\s+/g, ' ').trimStart().slice(0, 20);
}

/** Saved data from the first version had `coords` and `stopId`; keep the coords. */
function migrate(saved: Record<string, unknown>, tz: string): Partial<Spotter> {
  const out: Partial<Spotter> = {};
  if (typeof saved.name === 'string') out.name = cleanName(saved.name).trim();
  const h = saved.home as Home | undefined;
  if (h && Number.isFinite(h.lat) && Number.isFinite(h.lon) && typeof h.tz === 'string') out.home = h;
  const c = saved.coords as { lat: number; lon: number } | undefined;
  if (!out.home && c && Number.isFinite(c.lat) && Number.isFinite(c.lon)) {
    out.home = { label: 'Home', region: '', lat: c.lat, lon: c.lon, tz: typeof saved.timeZone === 'string' ? saved.timeZone : tz, source: 'device' };
  }
  return out;
}

export function useSpotter() {
  const [spotter, setSpotter] = useState<Spotter>(EMPTY_SPOTTER);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null;
      setSpotter({ ...EMPTY_SPOTTER, ...(saved ? migrate(saved, tz) : {}), timeZone: tz });
    } catch {
      // Unreadable storage (private mode, corrupted value): start fresh, nothing to report.
      setSpotter({ ...EMPTY_SPOTTER, timeZone: tz });
    }
    setLoaded(true);
  }, []);

  const save = useCallback((next: Partial<Spotter>) => {
    setSpotter((prev) => {
      const merged = { ...prev, ...next, name: cleanName(next.name ?? prev.name).trim() };
      try {
        localStorage.setItem(KEY, JSON.stringify({ name: merged.name, home: merged.home }));
      } catch {
        // Storage full or blocked: the page still works for this visit, so this is deliberately silent.
      }
      return merged;
    });
  }, []);

  const forget = useCallback(() => {
    try { localStorage.removeItem(KEY); } catch { /* blocked storage: nothing stored to remove */ }
    setSpotter((prev) => ({ ...EMPTY_SPOTTER, timeZone: prev.timeZone }));
  }, []);

  return { spotter, loaded, save, forget };
}

export interface Place {
  /** "Tampa", or "your home". */
  label: string;
  lat: number;
  lon: number;
  arrival: number;
  /** The route stop Santa visits just before (for "Santa lands near ..."). */
  via: Stop | null;
  /** IANA zone used for "local time" wording. */
  timeZone: string;
  /** Where the place came from: the device, a typed town, or a guess from the clock. */
  source: 'device' | 'search' | 'guess';
}

/** Where we think the family is, and when Santa gets there. */
export function placeFor(s: Spotter): Place {
  if (s.home) {
    const { at, via } = arrivalFor(s.home.lat, s.home.lon, s.home.tz);
    return { label: s.home.label, lat: s.home.lat, lon: s.home.lon, arrival: at, via, timeZone: s.home.tz, source: s.home.source };
  }
  const stop = guessStop(s.timeZone);
  return { label: stop.name, lat: stop.lat, lon: stop.lon, arrival: stop.t, via: stop, timeZone: stop.tz, source: 'guess' };
}

/** A device position, rounded to about 1 km, as a Home. */
export function homeFromDevice(lat: number, lon: number): Home {
  const r = (v: number) => Math.round(v * 100) / 100;
  const near = nearestStop(lat, lon);
  return {
    label: 'Home', region: `near ${near.name}`, lat: r(lat), lon: r(lon),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || near.tz, source: 'device',
  };
}
