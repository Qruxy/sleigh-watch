'use client';

/**
 * The real map. A MapLibre globe: NASA Blue Marble imagery from space (GIBS),
 * OpenFreeMap streets when you zoom in, the true night shadow for the
 * current minute, the route so far, and the sleigh.
 *
 * Loaded with next/dynamic (ssr: false): MapLibre needs WebGL and a window.
 */
import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { STOPS, POLE, RECENT_LEGS, santaAt, trailCoords, type SantaState } from '@/lib/santa/route';
import { NIGHT_BOUNDS, paintNight } from '@/lib/santa/sun';
import { asset } from '@/lib/asset';

// MapLibre 6 loads its tile worker (an ES module) from a URL. `npm run build`
// copies the installed package's worker into public/ first, so it always
// matches the package version and the minifier never touches it.
maplibregl.setWorkerUrl(asset('/maplibre-gl-worker.mjs'));

const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const BLUE_MARBLE =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/2004-08-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg';

export interface SantaGlobeProps {
  /** What Santa says when the sleigh is tapped. */
  sayings: string[];
  state: SantaState;
  now: number;
  /** Follow the sleigh with the camera. */
  follow: boolean;
  onUserMove: () => void;
  /** The family's home, if they shared it or picked a place. */
  home: { lat: number; lon: number; label: string } | null;
  /** Bump to fly the camera to `home`. */
  flyHomeSignal: number;
  /** Fast updates during a practice flight. */
  fast: boolean;
  /** The clock runs in real time, so the sleigh can glide between ticks. */
  running: boolean;
  reducedMotion: boolean;
}

const emptyFC = (): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: [] });

/** At the Pole the camera looks down on the workshop from a little higher up. */
const POLE_VIEW: [number, number] = [-20, 73];
/** Where the parked sleigh waits: on the runway beside the workshop. */
const PARKED: [number, number] = [38, 83.2];
/** Fill the frame: a big globe on desktop, the whole Earth on a phone. */
function zoomFor(width: number, phase: SantaState['phase']): number {
  const base = width > 900 ? 2.6 : width > 600 ? 2.0 : 1.35;
  // At the Pole the camera pulls back to show the whole top of the world.
  const back = width > 900 ? 1.25 : width > 600 ? 0.8 : 0.55;
  return phase === 'flying' ? base : base - back;
}

/** The night picture as a data URL (a 512 px Mercator square, about 30 kB). */
let nightCanvas: HTMLCanvasElement | null = null;
function nightUrl(at: number): string {
  nightCanvas ??= document.createElement('canvas');
  paintNight(nightCanvas, at);
  return nightCanvas.toDataURL('image/png');
}

export default function SantaGlobe({ sayings, state, now, follow, onUserMove, home, flyHomeSignal, fast, running, reducedMotion }: SantaGlobeProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const sleighRef = useRef<maplibregl.Marker | null>(null);
  const sleighImg = useRef<HTMLDivElement | null>(null);
  const homeRef = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const lastNight = useRef(0);
  const hohoLines = useRef<string[]>([]);
  hohoLines.current = sayings;
  const workshopLines = useRef<string[]>([]);
  workshopLines.current = state.phase === 'preflight'
    ? ['Elves packing the sack: 98% done!', 'Toy test: every yo-yo yo-yos.', 'Cocoa: hot. Cookies: tested twice.', 'Rudolph is polishing his nose.', 'The sleigh bells are tuned to a perfect jingle.']
    : state.phase === 'home'
      ? ['The reindeer are fast asleep in the stable.', 'Mrs. Claus made pancakes for everyone.', 'Elves on holiday until next week!']
      : ['Workshop lights left on so Santa can find home.', 'Elves are watching the sleigh on the big map, just like you.', 'Mrs. Claus is keeping the cocoa warm.'];
  // Where the sleigh is drawn: it trails gently behind the true position.
  const shown = useRef<{ lat: number; lon: number } | null>(null);
  const clockBase = useRef({ now, perf: 0 });
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;

  // Build the map once.
  useEffect(() => {
    if (!box.current) return;
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE_URL,
        center: state.phase === 'flying' ? [state.lon, Math.min(state.lat, 60)] : POLE_VIEW,
        zoom: zoomFor(box.current.clientWidth, state.phase),
        attributionControl: false,
        renderWorldCopies: false,
        maxPitch: 0,
        dragRotate: false,
        // The page scrolls straight past the globe: one finger or the mouse
        // wheel scrolls the page; two fingers (or Ctrl/⌘ + wheel) move the globe.
        cooperativeGestures: true,
        locale: {
          'CooperativeGesturesHandler.WindowsHelpText': 'Hold Ctrl and scroll to zoom the globe',
          'CooperativeGesturesHandler.MacHelpText': 'Hold ⌘ and scroll to zoom the globe',
          'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to spin the globe',
        },
      });
    } catch (err) {
      // No WebGL (old phone, blocked GPU): show the text-only fallback below.
      console.error('Santa globe could not start', err);
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    // Credits top-left and collapsed, so they never cover the status cards.
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
    // MapLibre opens the compact credits by itself on load and resize. Keep them
    // folded unless the visitor taps the (i) button, so they never cover the globe.
    let userOpened = 0;
    box.current?.querySelector('.maplibregl-ctrl-attrib-button')?.addEventListener('click', () => { userOpened = Date.now(); });
    const fold = () => {
      const el = box.current?.querySelector('.maplibregl-ctrl-attrib');
      if (!el) return;
      if (el.classList.contains('maplibregl-compact-show') && Date.now() - userOpened > 800) {
        el.classList.remove('maplibregl-compact-show');
        el.removeAttribute('open');
      }
    };
    const watcher = new MutationObserver(fold);
    const attrib = box.current?.querySelector('.maplibregl-ctrl-attrib');
    if (attrib) watcher.observe(attrib, { attributes: true, attributeFilter: ['class'] });
    fold();
    map.once('remove', () => watcher.disconnect());

    map.on('style.load', () => {
      map.setProjection({ type: 'globe' });
      map.setSky({
        'sky-color': '#060B16',
        'horizon-color': '#12346e',
        'fog-color': '#060B16',
        'sky-horizon-blend': 0.6,
        'horizon-fog-blend': 0.4,
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
      });
      const layers = map.getStyle().layers ?? [];
      const firstSymbol = layers.find((l) => l.type === 'symbol')?.id;
      // One readable English label per place (no stacked Latin + native
      // script), and no state/suburb/village clutter until you zoom in.
      for (const l of layers) {
        if (l.type !== 'symbol' || !map.getLayoutProperty(l.id, 'text-field')) continue;
        if (l.id.startsWith('place_') || l.id === 'water_name') {
          map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]);
        }
        if (['place_state', 'place_other', 'place_suburb', 'place_village'].includes(l.id)) map.setLayerZoomRange(l.id, 6, 24);
        if (l.id === 'place_town' || l.id === 'place_city') map.setLayerZoomRange(l.id, 4.5, 24);
      }
      map.addSource('bluemarble', {
        type: 'raster', tiles: [BLUE_MARBLE], tileSize: 256, maxzoom: 8,
        attribution: 'Imagery: <a href="https://earthdata.nasa.gov/gibs">NASA Blue Marble / GIBS</a>',
      });
      map.addLayer({
        id: 'bluemarble', type: 'raster', source: 'bluemarble',
        paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 4, 1, 6.5, 0], 'raster-saturation': -0.1 },
      }, firstSymbol);
      // Night: one picture of the dark side, fading through twilight.
      map.addSource('night', { type: 'image', url: nightUrl(now), coordinates: NIGHT_BOUNDS });
      map.addLayer({ id: 'night', type: 'raster', source: 'night', paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, firstSymbol);
      map.addSource('stops', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: STOPS.map((s) => ({
            type: 'Feature', id: s.id, properties: { id: s.id, name: s.name },
            geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
          })),
        },
      });
      map.addLayer({
        id: 'stops-glow', type: 'circle', source: 'stops',
        paint: {
          'circle-radius': ['case', ['boolean', ['feature-state', 'visited'], false], 7, 0],
          'circle-color': '#FFC61A', 'circle-opacity': 0.25, 'circle-blur': 1,
        },
      });
      map.addLayer({
        id: 'stops', type: 'circle', source: 'stops',
        paint: {
          'circle-radius': ['case', ['boolean', ['feature-state', 'visited'], false], 3.2, 1.8],
          'circle-color': ['case', ['boolean', ['feature-state', 'visited'], false], '#FFD65C', '#CFE0FF'],
          'circle-opacity': ['case', ['boolean', ['feature-state', 'visited'], false], 1, 0.45],
        },
      });
      map.addSource('trail', { type: 'geojson', data: emptyFC() });
      map.addLayer({ id: 'trail-glow', type: 'line', source: 'trail', paint: { 'line-color': '#FFC61A', 'line-width': 7, 'line-opacity': 0.22, 'line-blur': 4 } });
      map.addLayer({ id: 'trail', type: 'line', source: 'trail', paint: { 'line-color': '#FFE08A', 'line-width': 1.6, 'line-dasharray': [2, 1.5] } });
      setReady(true);
    });
    map.on('error', (e) => {
      // Tile hiccups are normal on mobile networks; log them, keep the map running.
      console.warn('Santa globe map error', e.error?.message ?? e);
    });
    for (const ev of ['dragstart', 'wheel', 'touchstart'] as const) {
      map.on(ev, (e: { originalEvent?: unknown }) => { if (e.originalEvent) onUserMoveRef.current(); });
    }

    // The sleigh marker.
    const el = document.createElement('div');
    el.className = 'santa-sleigh-marker';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Say hello to Santa');
    const img = document.createElement('div');
    img.className = 'santa-sleigh-img';
    el.appendChild(img);
    const bubble = document.createElement('div');
    bubble.className = 'santa-bubble';
    el.appendChild(bubble);
    sleighImg.current = img;
    // Tap the sleigh: Santa answers (the fun part for a child in December).
    el.tabIndex = 0;
    const hello = () => {
      const lines = hohoLines.current;
      bubble.textContent = lines[Math.floor(Math.random() * lines.length)];
      el.dataset.hoho = '1';
      window.setTimeout(() => { delete el.dataset.hoho; }, 2200);
    };
    el.addEventListener('click', (ev) => { ev.stopPropagation(); hello(); });
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); hello(); }
    });
    sleighRef.current = new maplibregl.Marker({ element: el, anchor: 'center', opacityWhenCovered: 0 }).setLngLat(state.phase === 'flying' ? [state.lon, state.lat] : PARKED).addTo(map);

    // Santa's workshop village at the top of the world: smoke, twinkling
    // windows, and a status report when tapped.
    const ws = document.createElement('div');
    ws.className = 'santa-workshop';
    ws.tabIndex = 0;
    ws.setAttribute('role', 'button');
    ws.setAttribute('aria-label', "Santa's workshop at the North Pole");
    ws.innerHTML = '<div class="ws-art"></div><span class="ws-smoke s1"></span><span class="ws-smoke s2"></span><span class="ws-smoke s3"></span><span class="ws-label">Santa\u2019s Workshop</span>';
    const wsBubble = document.createElement('div');
    wsBubble.className = 'santa-bubble ws-bubble';
    ws.appendChild(wsBubble);
    let wsTurn = 0;
    const report = () => {
      const lines = workshopLines.current;
      wsBubble.textContent = lines[wsTurn++ % lines.length];
      ws.dataset.hoho = '1';
      window.setTimeout(() => { delete ws.dataset.hoho; }, 2600);
    };
    ws.addEventListener('click', (ev) => { ev.stopPropagation(); report(); });
    ws.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); report(); } });
    new maplibregl.Marker({ element: ws, anchor: 'bottom', opacityWhenCovered: 0 }).setLngLat([POLE.lon, POLE.lat]).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // The map is built once; later state flows in through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sleigh, trail, visited stops, camera.
  const visitedUpTo = useRef(-1);
  const lastPhase = useRef<SantaState['phase'] | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    clockBase.current = { now, perf: performance.now() };
    if (state.phase !== 'flying') {
      shown.current = null;
      sleighRef.current?.setLngLat(PARKED);
    } else if (fast || reducedMotion || !running) {
      shown.current = { lat: state.lat, lon: state.lon };
      sleighRef.current?.setLngLat([state.lon, state.lat]);
    }
    if (sleighImg.current) {
      sleighImg.current.dataset.west = state.westward ? '1' : '0';
      sleighImg.current.dataset.landed = state.landed ? '1' : '0';
    }
    // Bright tail for the last few legs, faint line for the rest of the night.
    const coords = trailCoords(state);
    const cut = Math.max(0, coords.length - 1 - RECENT_LEGS);
    (map.getSource('trail') as GeoJSONSource | undefined)?.setData({
      type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords.slice(cut) },
    });
    if (state.lastIndex !== visitedUpTo.current) {
      const from = Math.min(visitedUpTo.current, state.lastIndex);
      const to = Math.max(visitedUpTo.current, state.lastIndex);
      for (let i = Math.max(0, from); i <= to; i++) {
        map.setFeatureState({ source: 'stops', id: i }, { visited: i <= state.lastIndex });
      }
      visitedUpTo.current = state.lastIndex;
    }
    if (Math.abs(now - lastNight.current) > (fast ? 20 * 60_000 : 60_000)) {
      lastNight.current = now;
      (map.getSource('night') as maplibregl.ImageSource | undefined)?.updateImage({ url: nightUrl(now), coordinates: NIGHT_BOUNDS });
    }
    if (follow) {
      const flying = state.phase === 'flying';
      const center: [number, number] = flying ? [state.lon, Math.max(-60, Math.min(62, state.lat))] : POLE_VIEW;
      // Zoom changes only when the sleigh takes off or lands home.
      const phaseChanged = lastPhase.current !== state.phase;
      lastPhase.current = state.phase;
      const zoom = phaseChanged ? zoomFor(box.current?.clientWidth ?? 1200, state.phase) : undefined;
      if (fast || reducedMotion) map.jumpTo({ center, ...(zoom != null ? { zoom } : {}) });
      else map.easeTo({ center, ...(zoom != null ? { zoom } : {}), duration: phaseChanged ? 2200 : 900, essential: true });
    }
  }, [state, now, follow, ready, fast, reducedMotion]);

  // Glide: between one-second clock ticks, move the sleigh every frame toward
  // where it really is, lagging slightly so it drifts instead of jumping.
  useEffect(() => {
    if (!ready || fast || reducedMotion || !running) return;
    let raf = 0;
    const step = () => {
      const base = clockBase.current;
      const target = santaAt(base.now + Math.min(1500, performance.now() - base.perf));
      if (target.phase !== 'flying') { raf = requestAnimationFrame(step); return; }
      const cur = shown.current;
      const far = !cur || Math.abs(cur.lat - target.lat) > 20 || Math.abs(cur.lon - target.lon) > 40;
      const next = far ? { lat: target.lat, lon: target.lon } : {
        lat: cur.lat + (target.lat - cur.lat) * 0.08,
        lon: cur.lon + ((((target.lon - cur.lon) + 540) % 360) - 180) * 0.08,
      };
      shown.current = next;
      sleighRef.current?.setLngLat([next.lon, next.lat]);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, fast, reducedMotion, running]);

  // Home pin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    homeRef.current?.remove();
    homeRef.current = null;
    if (!home) return;
    const el = document.createElement('div');
    el.className = 'santa-home-pin';
    el.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = home.label;
    el.appendChild(label);
    homeRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom', opacityWhenCovered: 0 }).setLngLat([home.lon, home.lat]).addTo(map);
  }, [home, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !home || flyHomeSignal === 0) return;
    // Region-level zoom only: street tiles near a child's home are never requested.
    map.flyTo({ center: [home.lon, home.lat], zoom: 7, duration: reducedMotion ? 0 : 4500, essential: true });
    // Only react to explicit requests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyHomeSignal]);

  if (failed) {
    return (
      <div className="flex h-full items-center justify-center bg-[#060B16] p-8 text-center text-sm text-muted-foreground">
        This device can&apos;t draw the 3D globe, but the tracker below still shows exactly where Santa is.
      </div>
    );
  }
  return (
    <div className="relative h-full w-full">
      <div ref={box} className="santa-globe h-full w-full" role="region" aria-label={`World map showing Santa's sleigh${state.phase === 'preflight' ? ' parked at the North Pole' : ''}`} />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-sky-200/80">
          Warming up the globe…
        </div>
      )}
    </div>
  );
}

export { POLE };
