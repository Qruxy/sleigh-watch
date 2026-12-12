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
  /** Bump to make Santa wave back with `waveLine` (the Wave at Santa button). */
  waveSignal?: number;
  waveLine?: string;
  /** The sleigh says `waveLine` in its own bubble on a wave (off when the Sky shows Santa waving in person). */
  waveSays?: boolean;
  /** Stars the child kept in the village star jar: one rides along as a sparkle trail. */
  keptStars?: number;
  /** A short "where is Santa" line for the painted fallback when the device cannot draw the globe. */
  fallbackLine?: string;
  /** Called once the globe shows real pictures (or the painted no-WebGL stand-in): the Sky lifts its veil. */
  onPainted?: () => void;
}

const emptyFC = (): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: [] });

/** At the Pole the camera looks down on the workshop from a little higher up. */
const POLE_VIEW: [number, number] = [-20, 73];
/** Where the parked sleigh waits: on the runway beside the workshop. */
const PARKED: [number, number] = [38, 83.2];
/**
 * Fit the whole Earth inside its box, under the painted sky (width and height both count). Measured on this
 * MapLibre globe (SwiftShader and GPU alike, boxes from 390 to 726 px): the disc you see is about
 * 121 px * 2^zoom / cos(centre latitude) across. The zoom follows the camera's latitude, so the disc keeps
 * its size whether Santa is over Norway or New Zealand.
 */
function zoomFor(width: number, height: number, phase: SantaState['phase'], lat: number): number {
  const fit = Math.max(200, Math.min(width, height));
  // In flight the camera comes in closer: the Earth overflows the box a little, so the sleigh, its dotted
  // path and the towns it greets are big enough for a child to follow. Parked, the whole Earth shows.
  const disc = fit * (phase === 'flying' ? FLIGHT_DISC : 0.9);
  return Math.max(-1.5, Math.min(4, Math.log2((disc * Math.cos((Math.min(80, Math.abs(lat)) * Math.PI) / 180)) / 121)));
}
const boxZoom = (el: HTMLElement | null, phase: SantaState['phase'], lat: number) => zoomFor(el?.clientWidth ?? 1200, el?.clientHeight ?? 800, phase, lat);

/** How big the Earth is in flight, as a share of the box's short side (the veil picture matches it). */
const FLIGHT_DISC = 1.3;

/** The night picture as a data URL (a 512 px Mercator square, about 30 kB). */
let nightCanvas: HTMLCanvasElement | null = null;
function nightUrl(at: number): string {
  nightCanvas ??= document.createElement('canvas');
  paintNight(nightCanvas, at);
  return nightCanvas.toDataURL('image/png');
}

export default function SantaGlobe({ sayings, state, now, follow, onUserMove, home, flyHomeSignal, fast, running, reducedMotion, waveSignal = 0, waveLine = '', waveSays = true, keptStars = 0, fallbackLine = '', onPainted }: SantaGlobeProps) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const sleighRef = useRef<maplibregl.Marker | null>(null);
  const sleighImg = useRef<HTMLDivElement | null>(null);
  const homeRef = useRef<maplibregl.Marker | null>(null);
  const wsRef = useRef<maplibregl.Marker | null>(null);
  const markerEl = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  /** Until when the camera holds on Santa waving (the follow camera waits). */
  const waveHold = useRef(0);
  const bankEl = useRef<HTMLDivElement | null>(null);
  /** Make the sleigh speak a line (tap, wave, or a hello to a new country). */
  const sayRef = useRef<(line?: string, ms?: number) => void>(() => {});
  const [ready, setReady] = useState(false);
  const [painted, setPainted] = useState(false);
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
    if (failed || !box.current) return;
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE_URL,
        center: state.phase === 'flying' ? [state.lon, Math.min(state.lat, 60)] : POLE_VIEW,
        zoom: boxZoom(box.current, state.phase, state.phase === 'flying' ? Math.min(state.lat, 60) : POLE_VIEW[1]),
        attributionControl: false,
        renderWorldCopies: false,
        minZoom: -1.5,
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
      // No WebGL (old phone, blocked GPU): show the painted fallback below.
      console.warn('Santa globe could not start', err);
      setFailed(true);
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    // Zoom buttons and credits sit in the globe box's bottom corners: the Sky keeps every one of its own
    // chips and buttons outside this box, so they can never overlap at any screen size.
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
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

    // The style is ready long before there is a planet to look at. Wait for
    // real tiles and a rendered frame. A moving sleigh may never reach idle.
    let hasStyle = false;
    let hasMap = false;
    let allowBaseMap = false;
    let rendering = false;
    let firstTiles = 0;
    const unavailable = () => { setReady(false); setFailed(true); };
    // 15 s to show a real Earth, counted only while the page can be seen: a hidden tab (opened in the
    // background, a locked phone) draws no frames, so its time does not count against the globe.
    let deadline = 0;
    let deadlineLeft = 15000;
    let deadlineFrom = 0;
    let earthShown = false;
    const armDeadline = () => {
      if (earthShown || deadline || document.hidden) return;
      deadlineFrom = performance.now();
      deadline = window.setTimeout(unavailable, deadlineLeft);
    };
    const pauseDeadline = () => {
      if (!deadline) return;
      window.clearTimeout(deadline);
      deadline = 0;
      deadlineLeft = Math.max(0, deadlineLeft - (performance.now() - deadlineFrom));
    };
    const onVisibility = () => { if (document.hidden) pauseDeadline(); else armDeadline(); };
    document.addEventListener('visibilitychange', onVisibility);
    armDeadline();
    function reveal() {
      if (rendering) return;
      rendering = true;
      window.clearTimeout(firstTiles);
      window.clearTimeout(baseMap);
      map.off('sourcedata', onTile);
      map.once('render', () => {
        earthShown = true;
        window.clearTimeout(deadline);
        document.removeEventListener('visibilitychange', onVisibility);
        setPainted(true);
      });
      map.triggerRepaint();
    }
    function onTile(e: maplibregl.MapSourceDataEvent) {
      if (e.tile?.state !== 'loaded') return;
      // At town zoom the photograph fades away and streets take over.
      const streets = map.getZoom() >= 6.5;
      if (e.source?.type === 'vector') {
        hasMap = true;
        if (!streets && !allowBaseMap) return;
      } else if (e.sourceId !== 'bluemarble' || streets) return;
      if (e.isSourceLoaded) reveal();
      else if (!firstTiles) firstTiles = window.setTimeout(reveal, 900);
    }
    // If NASA is down we can still show the base map with Santa and his route.
    const baseMap = window.setTimeout(() => {
      allowBaseMap = true;
      if (hasMap) reveal();
    }, 8500);
    map.on('sourcedata', onTile);
    map.on('style.load', () => {
      hasStyle = true;
      map.setProjection({ type: 'globe' });
      map.setSky({
        'sky-color': '#060B16',
        'horizon-color': '#12346e',
        'fog-color': '#060B16',
        'sky-horizon-blend': 0.6,
        'horizon-fog-blend': 0.4,
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
      });
      // Before the Earth pictures land (and where they never reach, like the poles) the dark map style
      // would show a black disc: sea and land get night blues instead, so it always reads as an Earth.
      try {
        if (map.getLayer('background')) map.setPaintProperty('background', 'background-color', '#1a2a4a');
        if (map.getLayer('water')) map.setPaintProperty('water', 'fill-color', '#0e3068');
      } catch { /* the style changed shape: keep its own colours */ }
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
        paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 4, 1, 6.5, 0], 'raster-saturation': -0.1, 'raster-brightness-min': 0.06 },
      }, firstSymbol);
      // Night: one picture of the dark side, fading through twilight.
      map.addSource('night', { type: 'image', url: nightUrl(now), coordinates: NIGHT_BOUNDS });
      map.addLayer({ id: 'night', type: 'raster', source: 'night', paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear', 'raster-opacity': 0.45 } }, firstSymbol);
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
      if (!hasStyle) unavailable();
      // Tile hiccups are normal on mobile networks; log them, keep the map running.
      console.warn('Santa globe map error', e.error?.message ?? e);
    });
    // Only a real gesture that moves the map (drag, wheel, pinch or double-tap zoom) counts as the child taking
    // over; a plain tap (touchstart) must not, or 'Follow Santa' appears and shifts the map under the finger.
    for (const ev of ['dragstart', 'wheel', 'zoomstart'] as const) {
      map.on(ev, (e: { originalEvent?: unknown }) => { if (e.originalEvent) onUserMoveRef.current(); });
    }

    // The sleigh marker.
    const el = document.createElement('div');
    el.className = 'santa-sleigh-marker';
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Say hello to Santa');
    // Sparkles streaming behind the sleigh, a ripple on each landing, and a
    // wrapper that banks the sleigh up or down with its flight.
    const wake = document.createElement('div');
    wake.className = 'santa-wake';
    wake.setAttribute('aria-hidden', 'true');
    wake.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i>';
    el.appendChild(wake);
    const ripple = document.createElement('div');
    ripple.className = 'santa-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    el.appendChild(ripple);
    const bank = document.createElement('div');
    bank.className = 'santa-bank';
    el.appendChild(bank);
    // The star the child kept in the village jar: it rides on the back of the sleigh.
    const kept = document.createElement('div');
    kept.className = 'sky-keptstar';
    kept.setAttribute('aria-hidden', 'true');
    el.appendChild(kept);
    const img = document.createElement('div');
    img.className = 'santa-sleigh-img';
    bank.appendChild(img);
    markerEl.current = el;
    bankEl.current = bank;
    const bubble = document.createElement('div');
    bubble.className = 'santa-bubble';
    el.appendChild(bubble);
    // Santa answers a wave from the sleigh itself: he leans out beside it, waves his green mitten and says
    // hello, wherever the sleigh is (flying the practice night, or taking a loop off the workshop runway).
    const pop = document.createElement('div');
    pop.className = 'sky-santa-wave';
    pop.setAttribute('aria-hidden', 'true');
    pop.innerHTML = `<span class="sky-santa-wave-glow"></span><img class="sky-santa-wave-img" src="${asset('/img/v7/santa-wave.webp')}" alt="" width="300" height="300" decoding="async"><span class="sky-santa-wave-bubble"></span><span class="sky-santa-wave-sparks"><i style="--i:0"></i><i style="--i:1"></i><i style="--i:2"></i><i style="--i:3"></i><i style="--i:4"></i><i style="--i:5"></i></span><span class="sky-santa-wave-zone" role="button"></span>`;
    el.appendChild(pop);
    popRef.current = pop;
    sleighImg.current = img;
    // Tap the sleigh: Santa answers (the fun part for a child in December).
    el.tabIndex = 0;
    let hoTimer = 0;
    const hello = (line?: string, ms = 2200) => {
      // While Santa is waving to the child, the sleigh keeps its greetings to itself.
      if (el.dataset.waved === '1') return;
      const lines = hohoLines.current;
      bubble.textContent = line || lines[Math.floor(Math.random() * lines.length)];
      delete el.dataset.hoho;
      void el.offsetWidth; // restart the hop
      el.dataset.hoho = '1';
      window.clearTimeout(hoTimer);
      hoTimer = window.setTimeout(() => { delete el.dataset.hoho; }, ms);
    };
    sayRef.current = hello;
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
    wsRef.current = new maplibregl.Marker({ element: ws, anchor: 'bottom', opacityWhenCovered: 0 }).setLngLat([POLE.lon, POLE.lat]).addTo(map);

    return () => {
      window.clearTimeout(deadline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(baseMap);
      window.clearTimeout(firstTiles);
      map.remove();
      mapRef.current = null;
    };
    // The map is built once; later state flows in through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed]);

  // Sleigh, trail, visited stops, camera.
  const visitedUpTo = useRef(-1);
  const lastPos = useRef<{ lat: number } | null>(null);
  const lastLanded = useRef(-1);
  const lastRipple = useRef(0);
  const lastCountry = useRef('');
  const lastHello = useRef(0);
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
    const el = markerEl.current;
    if (el) {
      el.dataset.flying = state.phase === 'flying' && !state.landed ? '1' : '0';
      el.dataset.west = state.westward ? '1' : '0';
      // Bank: nose up when climbing north, down when diving south (gentle, capped).
      const prev = lastPos.current;
      if (state.phase === 'flying' && prev) {
        const dy = state.lat - prev.lat;
        const tilt = Math.max(-14, Math.min(14, -dy * (fast ? 2.5 : 40))) * (state.westward ? -1 : 1);
        if (Math.abs(dy) > 0.0001) bankEl.current?.style.setProperty('--bank', `${tilt.toFixed(1)}deg`);
      } else bankEl.current?.style.setProperty('--bank', '0deg');
      lastPos.current = state.phase === 'flying' ? { lat: state.lat } : null;
      // A soft ripple when the sleigh lands in a town (at most every 1.5 s in a practice flight).
      if (state.landed && state.lastIndex !== lastLanded.current && !reducedMotion) {
        lastLanded.current = state.lastIndex;
        const t = performance.now();
        if (t - lastRipple.current > 1500) {
          lastRipple.current = t;
          delete el.dataset.ripple;
          void el.offsetWidth;
          el.dataset.ripple = '1';
        }
      }
      // A hello to each new country on the way (not more than every 7 s; every 3 s in the fast practice night,
      // so a child following the sleigh sees it greet the places it passes).
      const stop = state.lastIndex >= 0 ? STOPS[state.lastIndex] : null;
      const country = stop ? (stop.country.split(', ').pop() ?? stop.country) : '';
      if (state.phase === 'flying' && country && country !== lastCountry.current) {
        const t = performance.now();
        if ((lastCountry.current || fast) && t - lastHello.current > (fast ? 3000 : 7000)) {
          lastHello.current = t;
          sayRef.current(`Merry Christmas, ${stop!.name}!`, fast ? 2400 : 1800);
        }
        lastCountry.current = country;
      }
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
    const holding = performance.now() < waveHold.current;
    if (follow && !(holding && state.phase !== 'flying')) {
      const flying = state.phase === 'flying';
      const center: [number, number] = flying ? [state.lon, Math.max(-60, Math.min(62, state.lat))] : POLE_VIEW;
      // The zoom keeps the whole Earth in the box at the camera's latitude.
      const phaseChanged = lastPhase.current !== state.phase;
      lastPhase.current = state.phase;
      const zoom = boxZoom(box.current, state.phase, center[1]);
      // While Santa waves from the flying sleigh, the sleigh rides a little low in the box so he and his
      // bubble have the room above it.
      const padding = { top: holding && flying ? (box.current?.clientHeight ?? 400) * 0.3 : 0, bottom: 0, left: 0, right: 0 };
      if (fast || reducedMotion) map.jumpTo({ center, zoom, padding });
      else map.easeTo({ center, zoom, padding, duration: phaseChanged ? 2200 : 900, essential: true });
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

  // Wave at Santa: he answers on the globe, and the camera finds him.
  const waveTimer = useRef(0);
  useEffect(() => {
    if (!waveSignal || !ready || !painted) return;
    const el = markerEl.current;
    const map = mapRef.current;
    if (waveSays) sayRef.current(waveLine || 'I see you waving!', 3200);
    if (!el || !map) return;
    // Santa leans out of the sleigh and waves; a ring of light goes out to the child. Parked at the
    // workshop, the sleigh takes a little loop off the runway to do it.
    const bubbleEl = popRef.current?.querySelector('.sky-santa-wave-bubble');
    if (bubbleEl) bubbleEl.textContent = waveLine || 'I see you waving!';
    delete el.dataset.hoho;
    delete el.dataset.waved;
    void el.offsetWidth;
    el.dataset.waved = '1';
    window.clearTimeout(waveTimer.current);
    waveTimer.current = window.setTimeout(() => {
      delete el.dataset.waved;
      waveHold.current = 0;
      // Back to the whole Earth (the clock may be still, so the follow camera would not move by itself).
      const m = mapRef.current;
      if (!m || !followRef.current) return;
      const parked = phaseRef.current !== 'flying';
      const back = { padding: { top: 0, bottom: 0, left: 0, right: 0 }, ...(parked ? { center: POLE_VIEW, zoom: boxZoom(box.current, phaseRef.current, POLE_VIEW[1]) } : {}) };
      if (reducedMotion) m.jumpTo(back);
      else m.easeTo({ ...back, duration: 1400, essential: true });
    }, 4800);
    waveHold.current = performance.now() + 4800;
    // The camera finds the sleigh: in flight it already follows it (riding a little low, see above); parked,
    // it comes in close on the workshop runway with the sleigh low in the box, so Santa has room above.
    const h = box.current?.clientHeight ?? 400;
    if (state.phase !== 'flying') {
      const cam = { center: PARKED, zoom: boxZoom(box.current, state.phase, PARKED[1]) + 1.7, padding: { top: h * 0.32, bottom: 0, left: 0, right: 0 } };
      if (reducedMotion) map.jumpTo(cam);
      else map.easeTo({ ...cam, duration: 900, essential: true });
    } else if (!fast && !reducedMotion) {
      map.easeTo({ center: [state.lon, Math.max(-60, Math.min(62, state.lat))], padding: { top: h * 0.3, bottom: 0, left: 0, right: 0 }, duration: 600, essential: true });
    }
    return () => window.clearTimeout(waveTimer.current);
    // Only react to explicit waves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveSignal, ready, painted]);

  // The kept star rides along (shown once the jar has one).
  useEffect(() => {
    const el = markerEl.current;
    if (el) el.dataset.star = keptStars > 0 ? '1' : '0';
  }, [keptStars, ready]);

  // A new box size (phone turned, window resized): refit the globe while it follows Santa.
  const followRef = useRef(follow);
  followRef.current = follow;
  const phaseRef = useRef(state.phase);
  phaseRef.current = state.phase;
  useEffect(() => {
    const el = box.current;
    if (!el || !ready || typeof ResizeObserver === 'undefined') return;
    let last = `${el.clientWidth}x${el.clientHeight}`;
    const ro = new ResizeObserver(() => {
      const size = `${el.clientWidth}x${el.clientHeight}`;
      if (size === last) return;
      last = size;
      const map = mapRef.current;
      // Not while Santa waves: the wave caption appearing under the globe resizes the box on wide screens,
      // and refitting here would cancel the camera's move to the waving sleigh.
      if (performance.now() < waveHold.current) return;
      if (followRef.current && map) map.jumpTo({ zoom: boxZoom(el, phaseRef.current, map.getCenter().lat) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready]);

  // In flight the Sky shows the Earth in a round window that fades into the painted sky (sky.css masks the map
  // picture). The workshop and the home pin sit above that picture, so they fade with the same window here
  // (--edge, read by sky.css): never a marker cut flat by the box's edge. The sleigh stays whole.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const edge = () => {
      const el = box.current;
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const r = Math.min(w, h) / 2;
      const flying = phaseRef.current === 'flying';
      for (const m of [wsRef.current, homeRef.current]) {
        if (!m) continue;
        const mel = m.getElement();
        const p = map.project(m.getLngLat());
        let v = 1;
        if (flying && r > 0) {
          const d = Math.hypot(p.x - w / 2, p.y - mel.offsetHeight / 2 - h / 2) / r;
          v = Math.max(0, Math.min(1, (0.98 - d) / 0.22));
        }
        mel.style.setProperty('--edge', v.toFixed(2));
        if (m !== wsRef.current) continue;
        // Faded out, the workshop takes no tap, no Tab stop and is not read out; it comes back as it fades in.
        const gone = v < 0.05;
        if (gone !== (mel.dataset.faded === '1')) {
          if (gone) {
            mel.dataset.faded = '1';
            mel.style.pointerEvents = 'none';
            mel.tabIndex = -1;
            mel.setAttribute('aria-hidden', 'true');
            // Focus never drops to the page: it moves to the room's Home button.
            if (document.activeElement === mel) mel.closest<HTMLElement>('[data-place-panel]')?.querySelector<HTMLElement>('[data-place-home]')?.focus({ preventScroll: true });
          } else {
            delete mel.dataset.faded;
            mel.style.pointerEvents = '';
            mel.tabIndex = 0;
            mel.removeAttribute('aria-hidden');
          }
        }
        // The picture reaching above the box (the Pole near the top of a phone's box): its roofs fade into the
        // sky down from the box's top edge instead of being cut flat there (sky.css reads --ws-cut).
        const cut = Math.round(mel.offsetHeight - p.y);
        if (cut > 0) { mel.dataset.cut = '1'; mel.style.setProperty('--ws-cut', `${cut}px`); }
        else if (mel.dataset.cut) { delete mel.dataset.cut; mel.style.removeProperty('--ws-cut'); }
      }
    };
    edge();
    map.on('render', edge);
    return () => { map.off('render', edge); };
  }, [ready]);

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

  // The globe mounts the first time the Sky opens, often with a request already waiting
  // (the Christmas Eve plan's "Fly to my home" opens the Sky), so a request is kept until
  // the map is ready and handled once.
  const flownHome = useRef(0);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !home || flyHomeSignal === 0 || flyHomeSignal === flownHome.current) return;
    flownHome.current = flyHomeSignal;
    // Region-level zoom only: street tiles near a child's home are never requested.
    map.flyTo({ center: [home.lon, home.lat], zoom: 7, duration: reducedMotion ? 0 : 4500, essential: true });
    // Only react to explicit requests (and to the map or the home becoming ready for one).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyHomeSignal, ready, home]);

  const paintedRef = useRef(onPainted);
  paintedRef.current = onPainted;
  useEffect(() => { if (failed || (ready && painted)) paintedRef.current?.(); }, [failed, ready, painted]);

  if (failed) return <GlobeFallback sayings={sayings} line={fallbackLine} waveSignal={waveSignal} waveLine={waveLine} waveSays={waveSays} keptStars={keptStars} flying={state.phase === 'flying'} />;
  return (
    <div className="relative h-full w-full">
      <div ref={box} className="santa-globe h-full w-full" style={{ visibility: painted ? 'visible' : 'hidden' }} aria-hidden={!painted} data-painted={ready && painted ? '1' : '0'} role="region" aria-label={`World map showing Santa's sleigh${state.phase === 'preflight' ? ' parked at the North Pole' : ''}`} />
    </div>
  );
}

/**
 * No WebGL (an old phone, a blocked GPU): a painted stand-in instead of the globe. A glowing Earth with the
 * sleigh circling it, Santa still answers a tap and a wave, and one plain line says where he is. Everything
 * else in the Sky (status, wave, ride, practice) works as usual.
 */
function GlobeFallback({ sayings, line, waveSignal, waveLine, waveSays, keptStars, flying }: { sayings: string[]; line: string; waveSignal: number; waveLine: string; waveSays: boolean; keptStars: number; flying: boolean }) {
  const [said, setSaid] = useState<{ text: string; n: number } | null>(null);
  const n = useRef(0);
  const say = (text: string) => { n.current += 1; setSaid({ text, n: n.current }); };
  // Santa answers a wave in person here too: he leans out beside the painted Earth and waves.
  const [waving, setWaving] = useState(0);
  useEffect(() => {
    if (!waveSignal) return;
    if (waveSays) say(waveLine || 'I see you waving!');
    setWaving(waveSignal);
    const t = window.setTimeout(() => setWaving(0), 4800);
    return () => window.clearTimeout(t);
    // Only explicit waves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveSignal]);
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(null), 3200);
    return () => window.clearTimeout(t);
  }, [said]);
  return (
    <div className="sky-fallback" data-flying={flying ? '1' : '0'} data-waving={waving ? '1' : undefined} role="group" aria-label="Santa's sleigh over a painted Earth">
      <div className="sky-fallback-earth" aria-hidden="true">
        <img src={asset('/img/v7/enamel-globe.webp')} alt="" width={156} height={200} />
      </div>
      <div className="sky-fallback-orbit">
        <button
          type="button"
          className="sky-fallback-sleigh"
          data-star={keptStars > 0 ? '1' : '0'}
          data-hoho={said ? '1' : '0'}
          onClick={() => say(sayings[Math.floor(Math.random() * sayings.length)] || 'Ho ho ho!')}
          aria-label="Say hello to Santa"
        >
          <span className="sky-fallback-img" aria-hidden="true" />
          {/* The bubble is keyed per saying (so it pops again); the button itself stays put, so keyboard focus does too. */}
          {said && <span key={said.n} className="santa-bubble sky-fallback-bubble">{said.text}</span>}
        </button>
      </div>
      {waving > 0 && (
        <div className="sky-santa-wave sky-santa-wave-fb" key={waving} aria-hidden="true">
          <span className="sky-santa-wave-glow" />
          <img className="sky-santa-wave-img" src={asset('/img/v7/santa-wave.webp')} alt="" width={300} height={300} decoding="async" />
          <span className="sky-santa-wave-bubble">{waveLine || 'I see you waving!'}</span>
          <span className="sky-santa-wave-sparks">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
          {/* Santa's room while he waves: counts as a control, so the postmark badge never lands on him. */}
          <span className="sky-santa-wave-zone" role="button" />
        </div>
      )}
      <p className="sky-fallback-note">
        {line ? <strong>{line}</strong> : null}
        <span role="status">The 3D map is taking a rest. You can still wave to Santa!</span>
      </p>
    </div>
  );
}

export { POLE };
