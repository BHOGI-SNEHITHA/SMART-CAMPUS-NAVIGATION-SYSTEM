import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  ImageOverlay,
  Marker,
  Popup,
  Polyline,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Navigation,
  MapPin,
} from 'lucide-react';
import { LOCATION_CATEGORIES, getCategoryMeta } from '../utils/navigationMeta.js';

// Original AITAM Campus Blueprint coordinate dimensions (1000 x 640)
const BP_WIDTH = 1000;
const BP_HEIGHT = 640;
const BP_BOUNDS = [
  [0, 0],
  [BP_HEIGHT, BP_WIDTH],
];

// Exact mathematical projection from top-down blueprint (mapX, mapY) -> Leaflet CRS.Simple [lat, lng]
export function toBlueprintLatLng(mapX, mapY) {
  return [BP_HEIGHT - Number(mapY), Number(mapX)];
}

const MARKER_SVGS = {
  gate: '<path d="M5 20V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15M3 20h18M12 12h.01" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  academic: '<path d="M4 21V9l8-4 8 4v12M9 21v-5h6v5M8 12h.01M12 12h.01M16 12h.01" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  library: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  canteen: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3a4 4 0 0 1 4 4v6h-4" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  admin: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h6M9 13h6" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  lab: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  parking: '<path d="M5 17h14M6 12l2-5h8l2 5M5 17a2 2 0 1 0 4 0M15 17a2 2 0 1 0 4 0" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
  facility: '<path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>',
};

function createBlueprintIcon(category, role = 'normal') {
  const meta = getCategoryMeta(category);
  const isStart = role === 'start';
  const isDest = role === 'dest';
  const bg = isStart ? '#0F766E' : isDest ? '#B91C1C' : meta.color;
  const size = isStart || isDest ? 36 : 28;
  const pulse = isStart || isDest ? '<span class="lf-pin-pulse"></span>' : '';
  const glyph = MARKER_SVGS[category] || MARKER_SVGS.facility;

  return L.divIcon({
    className: 'lf-marker-wrapper',
    html: `<div class="lf-pin" style="width:${size}px;height:${size}px;background:${bg};">
      ${pulse}
      <svg viewBox="0 0 24 24" width="${Math.round(size * 0.56)}" height="${Math.round(size * 0.56)}">${glyph}</svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
}

function BlueprintController({ mapRef, routePositions, focusLoc }) {
  const map = useMap();

  useEffect(() => {
    mapRef.current = map;
    map.fitBounds(BP_BOUNDS, { padding: [18, 18] });
    const t = setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(BP_BOUNDS, { padding: [18, 18] });
    }, 180);
    return () => clearTimeout(t);
  }, [map, mapRef]);

  useEffect(() => {
    if (routePositions && routePositions.length >= 2) {
      map.fitBounds(L.latLngBounds(routePositions), { padding: [52, 52], maxZoom: 1.4 });
    }
  }, [map, routePositions]);

  useEffect(() => {
    if (focusLoc && Number.isFinite(focusLoc.mapX) && Number.isFinite(focusLoc.mapY)) {
      map.flyTo(toBlueprintLatLng(focusLoc.mapX, focusLoc.mapY), Math.max(map.getZoom(), 0.75), {
        duration: 0.5,
      });
    }
  }, [map, focusLoc]);

  return null;
}

/**
 * Interactive AITAM College Campus Blueprint powered by Leaflet.js (`L.CRS.Simple` + `ImageOverlay`).
 * Preserves the exact original 1000x640 building names, blocks, roads, pathways, and layout.
 */
export default function LeafletBlueprintMap({
  locations = [],
  route = null,
  startCode = '',
  destCode = '',
  onSetStart = null,
  onNavigateTo = null,
  blueprintUrl = '/images/aitam-blueprint.svg',
  height = '580px',
  showLegend = true,
  children = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const upperStart = (startCode || '').toUpperCase();
  const upperDest = (destCode || '').toUpperCase();

  const routePositions = useMemo(() => {
    if (!route?.stops || route.stops.length < 2) return null;
    return route.stops.map((s) => toBlueprintLatLng(s.mapX, s.mapY));
  }, [route]);

  const focusLoc = useMemo(() => {
    if (!destCode) return null;
    return locations.find((l) => l.code.toUpperCase() === upperDest) || null;
  }, [locations, destCode, upperDest]);

  const locationById = useMemo(() => {
    const map = new Map();
    for (const l of locations) map.set(l.id, l);
    return map;
  }, [locations]);

  useEffect(() => {
    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => {
        mapRef.current?.invalidateSize();
        mapRef.current?.fitBounds(BP_BOUNDS, { padding: [18, 18] });
      }, 200);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  const handleReset = () => {
    mapRef.current?.fitBounds(BP_BOUNDS, { padding: [18, 18], animate: true });
  };

  return (
    <div ref={containerRef} className={`leaflet-shell ${isFullscreen ? 'is-fullscreen' : ''}`}>
      <div className="leaflet-stage" style={{ height: isFullscreen ? '100vh' : height, background: '#E4EFE4' }}>
        {/* Optional Floating Search Bar */}
        {children}

        {/* Zoom / Reset / Fullscreen Controls */}
        <div className="leaflet-controls" aria-label="Blueprint map controls">
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
            aria-label="Zoom in blueprint"
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
            aria-label="Zoom out blueprint"
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={handleReset}
            title="Reset blueprint view"
            aria-label="Reset blueprint view"
          >
            <RotateCcw size={17} />
          </button>
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit full screen' : 'Full screen blueprint'}
            aria-label="Toggle full screen"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>

        <MapContainer
          crs={L.CRS.Simple}
          bounds={BP_BOUNDS}
          maxBounds={[
            [-140, -180],
            [BP_HEIGHT + 140, BP_WIDTH + 180],
          ]}
          maxBoundsViscosity={0.85}
          minZoom={-1.5}
          maxZoom={2.5}
          zoomSnap={0.25}
          zoomDelta={0.5}
          zoomControl={false}
          attributionControl={false}
          className="leaflet-map-instance"
          style={{ background: '#E4EFE4' }}
        >
          <ImageOverlay url={blueprintUrl} bounds={BP_BOUNDS} />

          <BlueprintController
            mapRef={mapRef}
            routePositions={routePositions}
            focusLoc={focusLoc}
          />

          {/* Highlighted Walkable Route along the exact Campus Blueprint pathways */}
          {routePositions && (
            <>
              <Polyline
                positions={routePositions}
                pathOptions={{ color: '#0B2E59', weight: 9, opacity: 0.42, lineCap: 'round', lineJoin: 'round' }}
              />
              <Polyline
                positions={routePositions}
                pathOptions={{ color: '#1D64BD', weight: 5, dashArray: '10 8', opacity: 0.98, lineCap: 'round', lineJoin: 'round' }}
              />
            </>
          )}

          {/* Distance pills on active route segments */}
          {route?.segments?.map((seg, idx) => {
            const from = locationById.get(seg.fromId);
            const to = locationById.get(seg.toId);
            if (!from || !to) return null;
            const mid = toBlueprintLatLng((from.mapX + to.mapX) / 2, (from.mapY + to.mapY) / 2);
            return (
              <Marker
                key={`seg-${idx}`}
                position={mid}
                interactive={false}
                icon={L.divIcon({
                  className: 'lf-marker-wrapper',
                  html: `<span class="bp-dist-pill">${seg.distanceMeters} m</span>`,
                  iconSize: [44, 18],
                  iconAnchor: [22, 9],
                })}
              />
            );
          })}

          {/* Clickable Campus Location Markers (exact aligned [640 - mapY, mapX]) */}
          {locations.map((loc) => {
            const meta = getCategoryMeta(loc.category);
            const codeUpper = loc.code.toUpperCase();
            const isStart = Boolean(upperStart && codeUpper === upperStart);
            const isDest = Boolean(upperDest && codeUpper === upperDest);
            const role = isStart ? 'start' : isDest ? 'dest' : 'normal';

            return (
              <Marker
                key={loc.id}
                position={toBlueprintLatLng(loc.mapX, loc.mapY)}
                icon={createBlueprintIcon(loc.category, role)}
                zIndexOffset={isStart || isDest ? 600 : 100}
              >
                <Tooltip
                  permanent
                  direction="bottom"
                  offset={[0, isStart || isDest ? 18 : 15]}
                  className={`bp-label-tooltip ${isStart ? 'is-start' : isDest ? 'is-dest' : ''}`}
                >
                  {isStart ? `START • ${loc.shortName}` : isDest ? `DEST • ${loc.shortName}` : loc.shortName}
                </Tooltip>

                <Popup>
                  <div className="lf-popup">
                    <div className="lf-popup-head">
                      <span
                        className="badge"
                        style={{ background: meta.bg, color: meta.color, fontSize: '0.68rem' }}
                      >
                        {meta.label}
                      </span>
                      <code className="code-pill" style={{ fontSize: '0.68rem' }}>
                        {loc.code}
                      </code>
                    </div>
                    <h3 className="lf-popup-title">{loc.name}</h3>
                    {loc.building && (
                      <div className="lf-popup-meta">
                        <strong>Building:</strong> {loc.building}
                      </div>
                    )}
                    {loc.department && (
                      <div className="lf-popup-meta">
                        <strong>Department:</strong> {loc.department}
                      </div>
                    )}
                    {loc.floor && (
                      <div className="lf-popup-meta">
                        <strong>Floor:</strong> {loc.floor}
                      </div>
                    )}
                    {loc.cabinNumber && (
                      <div className="lf-popup-meta">
                        <strong>Cabin:</strong> {loc.cabinNumber}
                      </div>
                    )}
                    {loc.description && <p className="lf-popup-desc">{loc.description}</p>}

                    <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.6rem' }}>
                      {onSetStart && !isStart && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1, padding: '0.38rem 0.55rem', fontSize: '0.74rem' }}
                          onClick={() => onSetStart(loc)}
                        >
                          <MapPin size={12} /> Start Here
                        </button>
                      )}
                      {onNavigateTo && !isStart && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, padding: '0.38rem 0.55rem', fontSize: '0.74rem' }}
                          onClick={() => onNavigateTo(loc)}
                        >
                          <Navigation size={12} /> Navigate Here
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        <div className="bp-attribution">
          AITAM Campus Blueprint • Leaflet.js ImageOverlay (CRS.Simple)
        </div>
      </div>

      {showLegend && (
        <div className="campus-map-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0F766E' }} />
            Start Location (QR)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#B91C1C' }} />
            Destination
          </span>
          {LOCATION_CATEGORIES.map((cat) => (
            <span key={cat.value} className="legend-item">
              <span className="legend-dot" style={{ background: cat.color }} />
              {cat.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
