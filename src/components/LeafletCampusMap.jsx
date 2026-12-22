import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  GeoJSON,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import {
  ZoomIn,
  ZoomOut,
  LocateFixed,
  RotateCcw,
  Maximize2,
  Minimize2,
  Navigation,
  AlertCircle,
} from 'lucide-react';
import { LOCATION_CATEGORIES, getCategoryMeta } from '../utils/navigationMeta.js';

// Default verified campus center (AITAM Tekkali — Wikipedia / OpenStreetMap)
const DEFAULT_CENTER = [18.56599, 84.19628];
const DEFAULT_ZOOM = 17;

// Clean category inline SVG glyphs for crisp L.divIcon markers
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

function createCategoryIcon(category, role = 'normal') {
  const meta = getCategoryMeta(category);
  const isStart = role === 'start';
  const isDest = role === 'dest';
  const isGps = role === 'gps';

  const bg = isStart || isGps ? '#0F766E' : isDest ? '#B91C1C' : meta.color;
  const size = isStart || isDest || isGps ? 38 : 32;
  const pulse = isStart || isDest || isGps ? '<span class="lf-pin-pulse"></span>' : '';
  const svgInner =
    isGps
      ? '<circle cx="12" cy="12" r="4" fill="white"/>'
      : MARKER_SVGS[category] || MARKER_SVGS.facility;

  return L.divIcon({
    className: 'lf-marker-wrapper',
    html: `<div class="lf-pin" style="width:${size}px;height:${size}px;background:${bg};">
      ${pulse}
      <svg viewBox="0 0 24 24" width="${Math.round(size * 0.54)}" height="${Math.round(size * 0.54)}">${svgInner}</svg>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
}

function MapController({
  mapRef,
  center,
  zoom,
  routePolyline,
  focusPoint,
  pickerMode,
  onPickLatLng,
}) {
  const map = useMap();

  useEffect(() => {
    mapRef.current = map;
    // Ensure tiles size correctly when placed inside tabs/sidebars
    const t = setTimeout(() => map.invalidateSize(), 160);
    return () => clearTimeout(t);
  }, [map, mapRef]);

  useEffect(() => {
    if (routePolyline && routePolyline.length >= 2) {
      const bounds = L.latLngBounds(routePolyline);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 19 });
    }
  }, [map, routePolyline]);

  useEffect(() => {
    if (focusPoint && Number.isFinite(focusPoint.lat) && Number.isFinite(focusPoint.lng)) {
      map.flyTo([focusPoint.lat, focusPoint.lng], Math.max(map.getZoom(), 18), { duration: 0.6 });
    }
  }, [map, focusPoint]);

  useEffect(() => {
    if (!routePolyline && !focusPoint && center) {
      map.setView(center, zoom || DEFAULT_ZOOM);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.[0], center?.[1]]);

  useMapEvents({
    click(e) {
      if (pickerMode && onPickLatLng) {
        onPickLatLng({
          latitude: Number(e.latlng.lat.toFixed(7)),
          longitude: Number(e.latlng.lng.toFixed(7)),
        });
      }
    },
  });

  return null;
}

export default function LeafletCampusMap({
  locations = [],
  shapes = [],
  campusCenter = null,
  startCode = '',
  destCode = '',
  gpsPosition = null,
  routePolyline = null,
  focusPoint = null,
  onNavigateTo = null,
  onRequestGps = null,
  gpsLoading = false,
  pickerMode = false,
  pickedLatLng = null,
  onPickLatLng = null,
  height = '560px',
  showLegend = true,
  children = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [tilesLoading, setTilesLoading] = useState(true);
  const [tilesError, setTilesError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const baseCenter = useMemo(() => {
    if (campusCenter && Number.isFinite(campusCenter.lat) && Number.isFinite(campusCenter.lng)) {
      return [campusCenter.lat, campusCenter.lng];
    }
    return DEFAULT_CENTER;
  }, [campusCenter]);

  const baseZoom = campusCenter?.zoom || DEFAULT_ZOOM;

  // Plot ONLY locations with real admin-verified latitude & longitude
  const geoLocations = useMemo(
    () =>
      locations.filter(
        (l) =>
          l.latitude !== null &&
          l.longitude !== null &&
          Number.isFinite(Number(l.latitude)) &&
          Number.isFinite(Number(l.longitude))
      ),
    [locations]
  );

  const upperStart = (startCode || '').toUpperCase();
  const upperDest = (destCode || '').toUpperCase();

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => mapRef.current?.invalidateSize(), 200);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen blocked by browser
    }
  };

  const handleResetView = () => {
    mapRef.current?.setView(baseCenter, baseZoom, { animate: true });
  };

  return (
    <div
      ref={containerRef}
      className={`leaflet-shell ${isFullscreen ? 'is-fullscreen' : ''}`}
    >
      <div
        className="leaflet-stage"
        style={{ height: isFullscreen ? '100vh' : height }}
      >
        {/* Top Floating Search / Overlay Slot */}
        {children}

        {/* Tile Loading & Error Indicators */}
        {tilesLoading && !tilesError && (
          <div className="leaflet-status-pill" role="status">
            Loading OpenStreetMap tiles...
          </div>
        )}
        {tilesError && (
          <div className="leaflet-error-pill" role="alert">
            <AlertCircle size={15} />
            <span>OpenStreetMap tiles could not load. Check internet connection.</span>
          </div>
        )}

        {/* Right Floating Lucide Map Controls */}
        <div className="leaflet-controls" aria-label="Map controls">
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut size={18} />
          </button>
          {onRequestGps && (
            <button
              type="button"
              className={`lf-ctrl-btn ${gpsPosition ? 'is-active' : ''}`}
              onClick={onRequestGps}
              disabled={gpsLoading}
              title="Locate me using device GPS (optional)"
              aria-label="Locate me using GPS"
            >
              <LocateFixed size={18} />
            </button>
          )}
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={handleResetView}
            title="Reset map to AITAM campus center"
            aria-label="Reset map"
          >
            <RotateCcw size={17} />
          </button>
          <button
            type="button"
            className="lf-ctrl-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit full screen' : 'Full screen map'}
            aria-label="Toggle full screen"
          >
            {isFullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>

        <MapContainer
          center={baseCenter}
          zoom={baseZoom}
          scrollWheelZoom={true}
          zoomControl={false}
          className={`leaflet-map-instance ${pickerMode ? 'picker-cursor' : ''}`}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
            eventHandlers={{
              loading: () => setTilesLoading(true),
              load: () => {
                setTilesLoading(false);
                setTilesError(false);
              },
              tileerror: () => {
                setTilesLoading(false);
                setTilesError(true);
              },
            }}
          />

          <MapController
            mapRef={mapRef}
            center={baseCenter}
            zoom={baseZoom}
            routePolyline={routePolyline}
            focusPoint={focusPoint}
            pickerMode={pickerMode}
            onPickLatLng={onPickLatLng}
          />

          {/* Admin-Verified Campus Paths & Building Outlines */}
          {shapes.map((shape) => (
            <GeoJSON
              key={shape.id}
              data={shape.geometry}
              style={() => ({
                color: shape.strokeColor || '#1554A1',
                weight: shape.shapeType === 'path' ? 4 : 2.5,
                dashArray: shape.shapeType === 'path' ? '6 6' : undefined,
                fillColor: shape.fillColor || '#2B7DE9',
                fillOpacity: shape.shapeType === 'building' ? 0.18 : 0,
              })}
            >
              <Popup>
                <div className="lf-popup">
                  <strong>{shape.name}</strong>
                  <div className="lf-popup-meta">
                    {shape.shapeType === 'building' ? 'Verified Building Outline' : 'Verified Campus Path'}
                  </div>
                  {shape.notes && <p>{shape.notes}</p>}
                </div>
              </Popup>
            </GeoJSON>
          ))}

          {/* Real OpenStreetMap Pedestrian Route Polyline */}
          {routePolyline && routePolyline.length >= 2 && (
            <>
              <Polyline
                positions={routePolyline}
                pathOptions={{ color: '#0B2E59', weight: 8, opacity: 0.4 }}
              />
              <Polyline
                positions={routePolyline}
                pathOptions={{ color: '#1554A1', weight: 4.5, dashArray: '10 8', opacity: 0.95 }}
              />
            </>
          )}

          {/* Optional GPS Current Location Marker (only if user clicked Locate Me) */}
          {gpsPosition && !startCode && (
            <Marker
              position={[gpsPosition.lat, gpsPosition.lng]}
              icon={createCategoryIcon('facility', 'gps')}
            >
              <Popup>
                <div className="lf-popup">
                  <strong>Your GPS Location</strong>
                  <div className="lf-popup-meta">
                    {gpsPosition.lat.toFixed(6)}, {gpsPosition.lng.toFixed(6)}
                  </div>
                  <p>Used as starting point (QR scans always take priority).</p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Admin-Verified Campus Location Markers */}
          {geoLocations.map((loc) => {
            const meta = getCategoryMeta(loc.category);
            const codeUpper = loc.code.toUpperCase();
            const role =
              upperStart && codeUpper === upperStart
                ? 'start'
                : upperDest && codeUpper === upperDest
                  ? 'dest'
                  : 'normal';

            return (
              <Marker
                key={loc.id}
                position={[loc.latitude, loc.longitude]}
                icon={createCategoryIcon(loc.category, role)}
              >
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
                    {onNavigateTo && !pickerMode && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm btn-block"
                        style={{ marginTop: '0.5rem' }}
                        onClick={() => onNavigateTo(loc)}
                      >
                        <Navigation size={13} /> Navigate Here
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Admin Coordinate Picker Pin */}
          {pickerMode && pickedLatLng && Number.isFinite(pickedLatLng.latitude) && Number.isFinite(pickedLatLng.longitude) && (
            <Marker
              position={[pickedLatLng.latitude, pickedLatLng.longitude]}
              icon={createCategoryIcon('facility', 'dest')}
            />
          )}
        </MapContainer>
      </div>

      {showLegend && (
        <div className="campus-map-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0F766E' }} />
            Start (QR / GPS)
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
