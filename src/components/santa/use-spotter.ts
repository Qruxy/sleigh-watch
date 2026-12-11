'use client';

/**
 * The child's name and the family's place. Kept in this browser's
 * localStorage only: no request ever carries them (see the grown-ups corner).
 */
import { useCallback, useEffect, useState } from 'react';
import { STOPS, arrivalFor, zoneOffsetMinutes, type Stop } from '@/lib/santa/route';

const KEY = 'sleighwatch-spotter-v1';

export interface Spotter {
  /** Child's first name, or '' when not set. */
  name: string;
  /** A route stop the family picked, or null. */
  stopId: number | null;
  /** Approximate position from "use my location" (1 decimal place). */
  coords: { lat: number; lon: number } | null;
  /** Browser time zone at the moment of saving. */
  timeZone: string;
}

/**
 * Until the family picks a town, use the biggest place on the route whose
 * midnight matches this device's time zone (so New York for US Eastern,
 * London for UK time, Sydney for AEDT).
 */
export function defaultStop(timeZone: string): Stop {
  let off = 0;
  try { off = zoneOffsetMinutes(timeZone, Date.UTC(2026, 11, 25)); } catch { /* unknown zone: treat as UTC */ }
  const midnight = Date.UTC(2026, 11, 25) - off * 60_000;
  const near = STOPS.filter((x) => Math.abs(x.t - midnight) <= 31 * 60_000);
  // "America/New_York" -> "new york": the zone's own city, if Santa stops there.
  const city = (timeZone.split('/').pop() ?? '').replace(/_/g, ' ').toLowerCase();
  const own = city ? near.find((x) => x.name.toLowerCase().startsWith(city)) : undefined;
  if (own) return own;
  if (near.length) return near.reduce((a, b) => (b.band > a.band ? b : a));
  return STOPS.reduce((a, b) => (Math.abs(b.t - midnight) < Math.abs(a.t - midnight) ? b : a));
}

export const EMPTY_SPOTTER: Spotter = { name: '', stopId: null, coords: null, timeZone: 'America/New_York' };

const NAME_JUNK = new RegExp("[^\\p{L}\\p{M}' -]", 'gu');

export function cleanName(raw: string): string {
  // Letters from any alphabet, apostrophes, hyphens and spaces only (Unicode classes need the u flag).
  return raw.replace(NAME_JUNK, '').replace(/\s+/g, ' ').trimStart().slice(0, 20);
}

export function useSpotter() {
  const [spotter, setSpotter] = useState<Spotter>(EMPTY_SPOTTER);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Spotter> | null;
      setSpotter({ ...EMPTY_SPOTTER, timeZone: tz, ...(saved ?? {}), ...(saved ? {} : { timeZone: tz }) });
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
        localStorage.setItem(KEY, JSON.stringify(merged));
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
  label: string;
  lat: number;
  lon: number;
  arrival: number;
  /** IANA zone used for "local time" wording. */
  timeZone: string;
  fromDevice: boolean;
}

/** Where we think the family is, and when Santa gets there. */
export function placeFor(s: Spotter): Place {
  if (s.coords) {
    return {
      label: 'your home', lat: s.coords.lat, lon: s.coords.lon,
      arrival: arrivalFor(s.timeZone, s.coords.lon), timeZone: s.timeZone, fromDevice: true,
    };
  }
  const stop: Stop = STOPS.find((x) => x.id === s.stopId) ?? defaultStop(s.timeZone);
  return { label: stop.name, lat: stop.lat, lon: stop.lon, arrival: stop.t, timeZone: tzForStop(stop), fromDevice: false };
}

/** Stops carry offsets, not zone names; an Etc/GMT zone gives the right local clock. */
function tzForStop(stop: Stop): string {
  const off = Math.round((Date.parse('2026-12-25T00:00:00Z') - stop.t) / 3600_000);
  // Etc/GMT zones have inverted signs: UTC-5 is Etc/GMT+5.
  if (Number.isInteger(off) && off >= -12 && off <= 14) return off === 0 ? 'Etc/UTC' : `Etc/GMT${off > 0 ? '-' : '+'}${Math.abs(off)}`;
  return 'America/New_York';
}
