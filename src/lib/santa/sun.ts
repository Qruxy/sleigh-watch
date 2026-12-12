/**
 * The Sun, worked out in the browser (NOAA's low-precision formulas, good to
 * about a minute): where it is overhead for the globe's night shadow, and
 * when it sets for a family's bedtime plan.
 */
const rad = Math.PI / 180;

function sunCoords(at: number) {
  const n = at / 86_400_000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = (357.528 + 0.9856003 * n) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad;
  const gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24;
  return { ra, dec, gmst };
}

/** Point on Earth where the Sun is straight overhead. */
export function subsolarPoint(at: number): { lat: number; lon: number } {
  const { ra, dec, gmst } = sunCoords(at);
  return { lat: dec, lon: ((ra - gmst * 15 + 540) % 360) - 180 };
}

/** Sun's height above the horizon in degrees. */
export function sunAltitude(lat: number, lon: number, at: number): number {
  const { ra, dec, gmst } = sunCoords(at);
  const H = (gmst * 15 + lon - ra) * rad;
  const phi = lat * rad;
  const d = dec * rad;
  return Math.asin(Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(H)) / rad;
}

/**
 * First sunset after `from` within 24 hours (the Sun's top edge touching the
 * horizon), or null in polar night or midnight sun.
 */
export function nextSunset(lat: number, lon: number, from: number): number | null {
  const h0 = -0.833;
  const step = 5 * 60_000;
  let prev = sunAltitude(lat, lon, from) - h0;
  for (let t = from + step; t <= from + 86_400_000; t += step) {
    const cur = sunAltitude(lat, lon, t) - h0;
    if (prev > 0 && cur <= 0) {
      let a = t - step, b = t;
      for (let k = 0; k < 20; k++) {
        const m = (a + b) / 2;
        if (sunAltitude(lat, lon, m) - h0 > 0) a = m; else b = m;
      }
      return Math.round((a + b) / 2);
    }
    prev = cur;
  }
  return null;
}

/**
 * Polygon covering every place where the Sun is below `altitudeDeg`
 * (0 = night begins, -6 = civil twilight ends, -12 = deep night).
 */
export function nightPolygon(at: number, altitudeDeg = 0): GeoJSON.Feature<GeoJSON.Polygon> {
  const sun = subsolarPoint(at);
  const δ = sun.lat * rad;
  const sinH = Math.sin(altitudeDeg * rad);
  const ring: [number, number][] = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const H = (lon - sun.lon) * rad;
    const A = Math.sin(δ);
    const B = Math.cos(δ) * Math.cos(H);
    const Rr = Math.hypot(A, B);
    const α = Math.atan2(B, A);
    let φ = Math.asin(Math.max(-1, Math.min(1, sinH / Rr))) - α;
    if (φ > Math.PI / 2) φ = Math.PI - φ;
    if (φ < -Math.PI / 2) φ = -Math.PI - φ;
    ring.push([lon, Math.max(-85, Math.min(85, φ / rad))]);
  }
  // Night holds the pole tilted away from the Sun. Close along that pole's
  // latitude with many points so the fill triangulates cleanly on a globe.
  const poleLat = sun.lat < 0 ? 85 : -85;
  for (let lon = 180; lon >= -180; lon -= 4) ring.push([lon, poleLat]);
  ring.push(ring[0]);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** Web-Mercator latitude for a row of a square tile covering ±85.0511°. */
const mercLat = (v: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180) / Math.PI;
export const NIGHT_BOUNDS: [[number, number], [number, number], [number, number], [number, number]] = [
  [-180, 85.0511], [180, 85.0511], [180, -85.0511], [-180, -85.0511],
];

/**
 * Paint the night onto a square canvas laid out like one Web-Mercator tile:
 * clear in daylight, deepening smoothly through twilight (no hard edge).
 */
export function paintNight(canvas: HTMLCanvasElement, at: number, size = 512): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const sun = subsolarPoint(at);
  const sd = Math.sin(sun.lat * rad), cd = Math.cos(sun.lat * rad);
  const img = ctx.createImageData(size, size);
  const cosH = new Float32Array(size);
  for (let x = 0; x < size; x++) cosH[x] = Math.cos(((x + 0.5) / size * 360 - 180 - sun.lon) * rad);
  for (let y = 0; y < size; y++) {
    const lat = mercLat((y + 0.5) / size) * rad;
    const a = Math.sin(lat) * sd, b = Math.cos(lat) * cd;
    for (let x = 0; x < size; x++) {
      const sinAlt = a + b * cosH[x];
      // 0 at sunset (sin 0) to full at -14 degrees.
      const t = Math.max(0, Math.min(1, -sinAlt / 0.242));
      const i = (y * size + x) * 4;
      img.data[i] = 2; img.data[i + 1] = 6; img.data[i + 2] = 17;
      img.data[i + 3] = Math.round(178 * t * t * (3 - 2 * t));
    }
  }
  ctx.putImageData(img, 0, 0);
}
