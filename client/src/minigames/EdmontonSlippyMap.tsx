import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { MapMouseEvent, StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { EdmontonTapGuessReveal } from '@friends-box/shared';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export const EDMONTON_CENTER = { lat: 53.532, lng: -113.505 };
const EDMONTON_MAX_BOUNDS: [[number, number], [number, number]] = [
  [-113.84, 53.33],
  [-113.20, 53.73],
];

const OPENFREEMAP_LIBERTY_URL = 'https://tiles.openfreemap.org/styles/liberty';

function makeRasterFallbackStyle(tileUrl: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      'raster-tiles': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
      },
    },
    layers: [
      {
        id: 'raster-layer',
        type: 'raster',
        source: 'raster-tiles',
      },
    ],
  };
}

const FALLBACK_STYLES = {
  nolabels: makeRasterFallbackStyle(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
  ),
  labeled: makeRasterFallbackStyle(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
  ),
};

let cachedLabeledStyle: StyleSpecification | null = null;
let cachedNoLabelsStyle: StyleSpecification | null = null;
let stylePromise: Promise<{
  labeled: StyleSpecification;
  nolabels: StyleSpecification;
}> | null = null;

async function loadOpenFreeMapStyles(): Promise<{
  labeled: StyleSpecification;
  nolabels: StyleSpecification;
}> {
  if (cachedLabeledStyle && cachedNoLabelsStyle) {
    return { labeled: cachedLabeledStyle, nolabels: cachedNoLabelsStyle };
  }
  if (!stylePromise) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    stylePromise = fetch(OPENFREEMAP_LIBERTY_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Style HTTP ${res.status}`);
        return res.json() as Promise<StyleSpecification>;
      })
      .then((raw) => {
        clearTimeout(timeout);
        const labeled = structuredClone(raw);
        const nolabels: StyleSpecification = {
          ...structuredClone(raw),
          // Strip ALL symbol layers: removes every street name, road/highway number,
          // neighborhood name, and POI label — keeping only roads, river, parks & buildings!
          layers: (raw.layers ?? []).filter((layer) => layer.type !== 'symbol'),
        };
        cachedLabeledStyle = labeled;
        cachedNoLabelsStyle = nolabels;
        return { labeled, nolabels };
      })
      .catch(() => {
        clearTimeout(timeout);
        stylePromise = null;
        return FALLBACK_STYLES;
      });
  }
  return stylePromise;
}

export interface EdmontonSlippyMapProps {
  /** 'nolabels' strips every label & street/highway number; 'labeled' shows full labels on reveal */
  tileStyle: 'nolabels' | 'labeled';
  interactive?: boolean;
  isGlobal?: boolean;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
  selectedPin?: { lat: number; lng: number } | null;
  onSelectPin?: (pin: { lat: number; lng: number }) => void;
  targetPin?: { lat: number; lng: number; label?: string } | null;
  revealGuesses?: EdmontonTapGuessReveal[];
  className?: string;
}

function makeDraftPinElement(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';
  wrap.style.pointerEvents = 'none';

  const dot = document.createElement('div');
  dot.style.width = '30px';
  dot.style.height = '30px';
  dot.style.borderRadius = '9999px';
  dot.style.background = '#FF5C8A';
  dot.style.border = '3px solid #FFFFFF';
  dot.style.boxShadow = '0 6px 16px rgba(255,92,138,0.65)';
  dot.style.display = 'flex';
  dot.style.alignItems = 'center';
  dot.style.justifyContent = 'center';
  dot.style.color = '#FFFFFF';
  dot.style.fontWeight = '900';
  dot.style.fontSize = '13px';
  dot.textContent = '●';

  const stem = document.createElement('div');
  stem.style.width = '4px';
  stem.style.height = '10px';
  stem.style.background = '#1A1533';
  stem.style.borderRadius = '0 0 4px 4px';
  stem.style.marginTop = '-2px';

  wrap.appendChild(dot);
  wrap.appendChild(stem);
  return wrap;
}

function makeTargetPinElement(label?: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';
  wrap.style.pointerEvents = 'none';

  const star = document.createElement('div');
  star.style.width = '36px';
  star.style.height = '36px';
  star.style.borderRadius = '9999px';
  star.style.background = '#2CEAA3';
  star.style.border = '3px solid #1A1533';
  star.style.boxShadow = '0 6px 20px rgba(16,185,129,0.75)';
  star.style.display = 'flex';
  star.style.alignItems = 'center';
  star.style.justifyContent = 'center';
  star.style.color = '#0D211B';
  star.style.fontWeight = '900';
  star.style.fontSize = '18px';
  star.textContent = '★';
  wrap.appendChild(star);

  if (label) {
    const tag = document.createElement('div');
    tag.textContent = label;
    tag.style.marginTop = '3px';
    tag.style.padding = '2px 9px';
    tag.style.borderRadius = '9999px';
    tag.style.background = 'rgba(13,33,27,0.95)';
    tag.style.border = '1.5px solid #2CEAA3';
    tag.style.color = '#2CEAA3';
    tag.style.fontSize = '11px';
    tag.style.fontWeight = '800';
    tag.style.whiteSpace = 'nowrap';
    tag.style.boxShadow = '0 4px 10px rgba(0,0,0,0.4)';
    wrap.appendChild(tag);
  }
  return wrap;
}

function makeGuessPinElement(
  guess: EdmontonTapGuessReveal,
  rank: number,
  compactBadge: boolean
): HTMLElement {
  const isClosest = rank === 1;
  const distText =
    guess.distanceKm < 1
      ? `${Math.round(guess.distanceKm * 1000)}m`
      : `${guess.distanceKm.toFixed(1)}km`;

  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';
  wrap.title = `#${rank} ${guess.playerName} • ${distText}`;

  if (compactBadge) {
    wrap.style.pointerEvents = 'auto';
    wrap.style.zIndex = '1';
    const badge = document.createElement('div');
    badge.textContent = `#${rank}`;
    badge.style.width = '24px';
    badge.style.height = '24px';
    badge.style.borderRadius = '9999px';
    badge.style.background = 'rgba(24,20,50,0.92)';
    badge.style.border = '2px solid #FF5C8A';
    badge.style.color = '#FFFFFF';
    badge.style.fontSize = '9px';
    badge.style.fontWeight = '900';
    badge.style.display = 'flex';
    badge.style.alignItems = 'center';
    badge.style.justifyContent = 'center';
    badge.style.boxShadow = '0 3px 8px rgba(0,0,0,0.45)';
    wrap.appendChild(badge);
    return wrap;
  }

  wrap.style.pointerEvents = 'none';
  wrap.style.zIndex = isClosest ? '10' : '5';

  const dot = document.createElement('div');
  dot.style.width = isClosest ? '24px' : '20px';
  dot.style.height = isClosest ? '24px' : '20px';
  dot.style.borderRadius = '9999px';
  dot.style.background = isClosest ? '#FFC947' : '#FF5C8A';
  dot.style.border = '2.5px solid #1A1533';
  dot.style.boxShadow = '0 4px 12px rgba(0,0,0,0.45)';
  wrap.appendChild(dot);

  const tag = document.createElement('div');
  tag.textContent = `${guess.playerName} • ${distText}`;
  tag.style.marginTop = '2px';
  tag.style.padding = '2px 7px';
  tag.style.borderRadius = '9999px';
  tag.style.background = 'rgba(18,15,36,0.92)';
  tag.style.border = isClosest ? '1.5px solid #FFC947' : '1px solid rgba(255,255,255,0.25)';
  tag.style.color = '#FFFFFF';
  tag.style.fontSize = '10px';
  tag.style.fontWeight = '800';
  tag.style.whiteSpace = 'nowrap';
  tag.style.boxShadow = '0 3px 8px rgba(0,0,0,0.35)';
  wrap.appendChild(tag);

  return wrap;
}

export function EdmontonSlippyMap({
  tileStyle,
  interactive = true,
  isGlobal,
  initialCenter = EDMONTON_CENTER,
  initialZoom = 11,
  selectedPin = null,
  onSelectPin,
  targetPin = null,
  revealGuesses = [],
  className = 'h-[340px]',
}: EdmontonSlippyMapProps) {
  const globalMode = Boolean(isGlobal || (initialZoom !== undefined && initialZoom < 5));
  const minZoom = globalMode ? 1.2 : 10;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const draftMarkerRef = useRef<maplibregl.Marker | null>(null);
  const revealMarkersRef = useRef<maplibregl.Marker[]>([]);
  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const mapReadyRef = useRef(false);

  // Initialize MapLibre GL map once per tileStyle/interactive/globalMode
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let map: maplibregl.Map | null = null;
    let ro: ResizeObserver | null = null;
    setMapError(null);
    setMapReady(false);
    mapReadyRef.current = false;

    loadOpenFreeMapStyles()
      .then((styles) => {
        if (cancelled || !containerRef.current) return;

        map = new maplibregl.Map({
          container: containerRef.current,
          style: tileStyle === 'nolabels' ? styles.nolabels : styles.labeled,
          center: [initialCenter.lng, initialCenter.lat],
          zoom: initialZoom,
          minZoom,
          maxZoom: 16.5,
          ...(globalMode ? {} : { maxBounds: EDMONTON_MAX_BOUNDS }),
          interactive,
          attributionControl: false,
          pitchWithRotate: false,
          dragRotate: false,
        });

        // Fast, snappy scroll & pinch zoom!
        if (interactive) {
          map.scrollZoom.setWheelZoomRate(1 / 110);
          map.scrollZoom.setZoomRate(1 / 45);
          map.touchZoomRotate.disableRotation();

          map.on('click', (e: MapMouseEvent) => {
            onSelectPinRef.current?.({
              lat: e.lngLat.lat,
              lng: e.lngLat.lng,
            });
          });
        }

        mapRef.current = map;

        ro = new ResizeObserver(() => {
          map?.resize();
        });
        ro.observe(containerRef.current);

        map.on('load', () => {
          if (cancelled || !map) return;
          mapReadyRef.current = true;
          setMapReady(true);
          setMapError(null);
          map.resize();
          renderRevealOverlays(map, targetPin, revealGuesses, revealMarkersRef, globalMode);
        });

        map.on('error', (ev) => {
          if (cancelled || mapReadyRef.current) return;
          const msg = ev.error?.message;
          if (msg) setMapError(msg);
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : 'Failed to load map style');
        }
      });

    return () => {
      cancelled = true;
      ro?.disconnect();
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      for (const m of revealMarkersRef.current) m.remove();
      revealMarkersRef.current = [];
      map?.remove();
      mapRef.current = null;
    };
    // Re-create cleanly when switching between nolabels pinning, labeled reveal, or global/local bounds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tileStyle, interactive, globalMode]);

  // Update draft pin marker smoothly when player taps
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedPin || targetPin) {
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      return;
    }

    if (!draftMarkerRef.current) {
      draftMarkerRef.current = new maplibregl.Marker({
        element: makeDraftPinElement(),
        anchor: 'bottom',
      })
        .setLngLat([selectedPin.lng, selectedPin.lat])
        .addTo(map);
    } else {
      draftMarkerRef.current.setLngLat([selectedPin.lng, selectedPin.lat]);
    }
  }, [selectedPin, targetPin]);

  // Update reveal target pin, guess pins, and dashed distance lines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    renderRevealOverlays(map, targetPin, revealGuesses, revealMarkersRef, globalMode);
  }, [targetPin, revealGuesses, globalMode]);

  function handleZoomDelta(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      zoom: Math.max(minZoom, Math.min(16.5, map.getZoom() + delta)),
      duration: 140,
    });
  }

  function handleRecenter() {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      center: [initialCenter.lng, initialCenter.lat],
      zoom: initialZoom,
      duration: 220,
    });
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border-2 border-white/15 bg-[#D9E6F2] select-none ${className}`}
    >
      <div className="absolute inset-0">
        <div
          ref={containerRef}
          className={`w-full h-full ${interactive ? 'cursor-crosshair' : ''}`}
        />
      </div>

      {!mapReady && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#181432]/65 text-xs font-bold text-[#C7C2E6] pointer-events-none">
          {globalMode ? 'Loading world map…' : 'Loading Edmonton map…'}
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#181432]/85 p-4 text-center text-xs font-bold text-[#FFB5CA]">
          Map error: {mapError}
        </div>
      )}

      {interactive && (
        <div className="absolute right-2.5 bottom-2.5 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => handleZoomDelta(1.35)}
            className="w-9 h-9 rounded-xl bg-[#1A1634]/92 border border-white/20 text-white font-display text-lg flex items-center justify-center cursor-pointer shadow-md active:scale-95"
          >
            +
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => handleZoomDelta(-1.35)}
            className="w-9 h-9 rounded-xl bg-[#1A1634]/92 border border-white/20 text-white font-display text-lg flex items-center justify-center cursor-pointer shadow-md active:scale-95"
          >
            −
          </button>
          <button
            type="button"
            aria-label={globalMode ? 'Recenter world map' : 'Recenter on Edmonton'}
            onClick={handleRecenter}
            className="w-9 h-9 rounded-xl bg-[#1A1634]/92 border border-white/20 text-[#38BDF8] font-bold text-xs flex items-center justify-center cursor-pointer shadow-md active:scale-95"
          >
            {globalMode ? '🌍' : 'YEG'}
          </button>
        </div>
      )}

      <div className="absolute left-2 bottom-1.5 z-10 rounded bg-black/50 px-1.5 py-0.5 text-[9px] text-white/85 pointer-events-none">
        © OpenFreeMap • OpenStreetMap
      </div>
    </div>
  );
}

function renderRevealOverlays(
  map: maplibregl.Map,
  targetPin: { lat: number; lng: number; label?: string } | null,
  revealGuesses: EdmontonTapGuessReveal[],
  markersRef: { current: maplibregl.Marker[] },
  globalMode = false
) {
  for (const m of markersRef.current) m.remove();
  markersRef.current = [];

  if (map.getLayer('guess-lines-layer')) map.removeLayer('guess-lines-layer');
  if (map.getSource('guess-lines')) map.removeSource('guess-lines');

  if (!targetPin) return;

  const bounds = new maplibregl.LngLatBounds(
    [targetPin.lng, targetPin.lat],
    [targetPin.lng, targetPin.lat]
  );

  if (revealGuesses.length > 0) {
    const sortedGuesses = [...revealGuesses].sort((a, b) => a.distanceKm - b.distanceKm);
    const useCompactForTail = sortedGuesses.length > 6;

    const features = sortedGuesses.map((g, idx) => {
      bounds.extend([g.lng, g.lat]);
      return {
        type: 'Feature' as const,
        properties: { isClosest: idx === 0 },
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [g.lng, g.lat],
            [targetPin.lng, targetPin.lat],
          ],
        },
      };
    });

    map.addSource('guess-lines', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features },
    });

    map.addLayer({
      id: 'guess-lines-layer',
      type: 'line',
      source: 'guess-lines',
      paint: {
        'line-color': ['case', ['get', 'isClosest'], '#10B981', '#1E1B4B'],
        'line-width': ['case', ['get', 'isClosest'], 3.5, 2.2],
        'line-dasharray': [2.5, 2],
        'line-opacity': 0.9,
      },
    });

    // Render farther pins first so Top 3 full tags sit cleanly on top
    for (let idx = sortedGuesses.length - 1; idx >= 0; idx--) {
      const g = sortedGuesses[idx];
      const isCompact = useCompactForTail && idx >= 3;
      const marker = new maplibregl.Marker({
        element: makeGuessPinElement(g, idx + 1, isCompact),
        anchor: isCompact ? 'center' : 'top',
      })
        .setLngLat([g.lng, g.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }

  const targetMarker = new maplibregl.Marker({
    element: makeTargetPinElement(targetPin.label),
    anchor: 'center',
  })
    .setLngLat([targetPin.lng, targetPin.lat])
    .addTo(map);
  markersRef.current.push(targetMarker);

  if (revealGuesses.length > 0) {
    map.fitBounds(bounds, {
      padding: 68,
      maxZoom: globalMode ? 10 : 14.2,
      duration: 950,
      essential: true,
    });
  } else {
    map.flyTo({
      center: [targetPin.lng, targetPin.lat],
      zoom: globalMode ? 5 : 13.8,
      duration: 950,
      essential: true,
    });
  }
}
