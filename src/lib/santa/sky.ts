/**
 * Sleigh Watch: the real sky. Sun position for the night shadow on the
 * globe, and "Look up tonight" facts for a family's location, computed with
 * astronomy-engine in the browser.
 */
import { Body, Equator, Horizon, Illumination, MoonPhase, Observer, SearchRiseSet, SiderealTime } from 'astronomy-engine';

/** Point on Earth where the Sun is straight overhead. */
export function subsolarPoint(at: number): { lat: number; lon: number } {
  const date = new Date(at);
  const eq = Equator(Body.Sun, date, new Observer(0, 0, 0), true, true);
  const gast = SiderealTime(date); // hours
  let lon = (eq.ra - gast) * 15;
  lon = ((lon + 540) % 360) - 180;
  return { lat: eq.dec, lon };
}

/**
 * Polygon covering every place where the Sun is below `altitudeDeg`
 * (0 = night begins, -6 = civil twilight ends, -12 = deep night).
 */
export function nightPolygon(at: number, altitudeDeg = 0): GeoJSON.Feature<GeoJSON.Polygon> {
  const sun = subsolarPoint(at);
  const δ = (sun.lat * Math.PI) / 180;
  const sinH = Math.sin((altitudeDeg * Math.PI) / 180);
  const ring: [number, number][] = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const H = ((lon - sun.lon) * Math.PI) / 180;
    const A = Math.sin(δ);
    const B = Math.cos(δ) * Math.cos(H);
    const Rr = Math.hypot(A, B);
    const α = Math.atan2(B, A);
    let φ = Math.asin(Math.max(-1, Math.min(1, sinH / Rr))) - α;
    if (φ > Math.PI / 2) φ = Math.PI - φ;
    if (φ < -Math.PI / 2) φ = -Math.PI - φ;
    ring.push([lon, Math.max(-85, Math.min(85, (φ * 180) / Math.PI))]);
  }
  // Night holds the pole that is tilted away from the Sun.
  // Close along the pole's latitude with many points so the fill triangulates
  // cleanly on a globe (two points make a fan artifact).
  const poleLat = sun.lat < 0 ? 85 : -85;
  for (let lon = 180; lon >= -180; lon -= 4) ring.push([lon, poleLat]);
  ring.push(ring[0]);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compass = (az: number) => COMPASS[Math.round(((az % 360) + 360) % 360 / 45) % 8];

export interface PlanetSighting {
  name: string;
  direction: string;
  altitude: number;
  magnitude: number;
  /** How to describe height to a child. */
  height: 'low' | 'halfway up' | 'high';
}

export interface SkyReport {
  sunset: number | null;
  /** When we look: an hour after sunset, before bedtime. */
  lookAt: number;
  moon: { name: string; percent: number; rise: number | null; direction: string | null };
  planets: PlanetSighting[];
  /** Planets that rise later that night, before midnight. */
  laterPlanets: { name: string; rise: number }[];
  polaris: { visible: boolean; altitude: number };
}

function moonName(angle: number): string {
  if (angle < 10 || angle >= 350) return 'new Moon';
  if (angle < 80) return 'waxing crescent Moon';
  if (angle < 100) return 'first-quarter Moon';
  if (angle < 170) return 'waxing gibbous Moon';
  if (angle < 190) return 'full Moon';
  if (angle < 260) return 'waning gibbous Moon';
  if (angle < 280) return 'last-quarter Moon';
  return 'waning crescent Moon';
}

/**
 * The sky on Christmas Eve 2026 for a location. `noonUtc` is local noon on
 * Dec 24 in the family's time zone, as epoch ms.
 */
export function christmasEveSky(lat: number, lon: number, noonUtc: number): SkyReport {
  const obs = new Observer(lat, lon, 0);
  const noon = new Date(noonUtc);
  const sunsetT = SearchRiseSet(Body.Sun, obs, -1, noon, 1);
  const sunset = sunsetT ? sunsetT.date.getTime() : null;
  const lookAt = (sunset ?? noonUtc + 7 * 3600_000) + 60 * 60_000;
  const look = new Date(lookAt);

  const angle = MoonPhase(look);
  const illum = Illumination(Body.Moon, look);
  const moonRise = SearchRiseSet(Body.Moon, obs, +1, noon, 1);
  const moonEq = Equator(Body.Moon, look, obs, true, true);
  const moonHor = Horizon(look, obs, moonEq.ra, moonEq.dec, 'normal');

  const planets: PlanetSighting[] = [];
  const laterPlanets: { name: string; rise: number }[] = [];
  const midnight = noonUtc + 12 * 3600_000;
  for (const body of [Body.Venus, Body.Jupiter, Body.Mars, Body.Saturn, Body.Mercury]) {
    const eq = Equator(body, look, obs, true, true);
    const hor = Horizon(look, obs, eq.ra, eq.dec, 'normal');
    const mag = Illumination(body, look).mag;
    if (hor.altitude > 8 && mag < 2) {
      planets.push({
        name: body, direction: compass(hor.azimuth), altitude: hor.altitude, magnitude: mag,
        height: hor.altitude < 25 ? 'low' : hor.altitude < 55 ? 'halfway up' : 'high',
      });
    } else if (hor.altitude <= 8 && mag < 1.5) {
      const rise = SearchRiseSet(body, obs, +1, look, 1);
      if (rise && rise.date.getTime() < midnight) laterPlanets.push({ name: body, rise: rise.date.getTime() });
    }
  }
  planets.sort((a, b) => a.magnitude - b.magnitude);

  return {
    sunset,
    lookAt,
    moon: {
      name: moonName(angle),
      percent: Math.round(illum.phase_fraction * 100),
      rise: moonRise ? moonRise.date.getTime() : null,
      direction: moonHor.altitude > 0 ? compass(moonHor.azimuth) : null,
    },
    planets,
    laterPlanets,
    polaris: { visible: lat > 2, altitude: Math.max(0, Math.round(lat)) },
  };
}
