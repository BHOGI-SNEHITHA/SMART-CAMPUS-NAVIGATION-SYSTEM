import { useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Compass } from 'lucide-react';
import { getCategoryMeta, LOCATION_CATEGORIES } from '../utils/navigationMeta.js';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 640;

/**
 * Interactive architectural SVG campus map for Aditya Institute of Technology and Management.
 * Supports:
 *  - Displaying all saved SQLite campus locations and walkable pathways
 *  - Highlighting the active Dijkstra shortest route with animated flow + distance badges
 *  - Pulsing start beacon (scanned QR location) and destination pin
 *  - Zoom/reset controls (mobile pinch-friendly scroll container)
 *  - Optional coordinate picker mode for the Admin interface
 */
export default function CampusMap({
  locations = [],
  edges = [],
  route = null,
  startCode = '',
  destCode = '',
  onSelectLocation = null,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords = null,
  showLegend = true,
  compact = false,
}) {
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef(null);

  const locationById = useMemo(() => {
    const map = new Map();
    for (const loc of locations) {
      map.set(loc.id, loc);
    }
    return map;
  }, [locations]);

  // Fast lookup set of undirected edges belonging to the active route
  const routeEdgeKeys = useMemo(() => {
    const set = new Set();
    if (!route?.segments) return set;
    for (const seg of route.segments) {
      set.add(`${seg.fromId}-${seg.toId}`);
      set.add(`${seg.toId}-${seg.fromId}`);
    }
    return set;
  }, [route]);

  const routeStopCodes = useMemo(() => {
    const set = new Set();
    if (!route?.stops) return set;
    for (const stop of route.stops) {
      set.add(stop.code.toUpperCase());
    }
    return set;
  }, [route]);

  const routePolylinePoints = useMemo(() => {
    if (!route?.stops || route.stops.length < 2) return '';
    return route.stops.map((s) => `${s.mapX},${s.mapY}`).join(' ');
  }, [route]);

  const handleSvgClick = (e) => {
    if (!pickerMode || !onPickCoords || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * MAP_WIDTH);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * MAP_HEIGHT);
    const clampedX = Math.max(25, Math.min(MAP_WIDTH - 25, x));
    const clampedY = Math.max(25, Math.min(MAP_HEIGHT - 25, y));
    onPickCoords({ mapX: clampedX, mapY: clampedY });
  };

  const upperStart = (startCode || '').toUpperCase();
  const upperDest = (destCode || '').toUpperCase();

  return (
    <div className={`campus-map-card ${compact ? 'campus-map-compact' : ''}`}>
      <div className="campus-map-toolbar">
        <div className="campus-map-toolbar-title">
          <Compass size={17} />
          <span>
            {pickerMode
              ? 'Click anywhere on the map to pick location coordinates'
              : 'AITAM Tekkali Interactive Campus Map'}
          </span>
        </div>

        <div className="campus-map-controls">
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.2).toFixed(2))))}
            title="Zoom out"
            aria-label="Zoom out map"
          >
            <ZoomOut size={16} />
          </button>
          <span className="map-zoom-label">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.2).toFixed(2))))}
            title="Zoom in"
            aria-label="Zoom in map"
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="map-ctrl-btn"
            onClick={() => setZoom(1)}
            title="Reset zoom"
            aria-label="Reset map zoom"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      <div className="campus-map-viewport">
        <div
          className="campus-map-stage"
          style={{ width: `${zoom * 100}%`, minWidth: zoom > 1 ? `${zoom * 680}px` : '620px' }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className={`campus-map-svg ${pickerMode ? 'picker-active' : ''}`}
            role="img"
            aria-label="AITAM Campus Map showing buildings, pathways, and highlighted walking routes"
            onClick={handleSvgClick}
          >
            <defs>
              <pattern id="grassPattern" width="24" height="24" patternUnits="userSpaceOnUse">
                <rect width="24" height="24" fill="#EEF6EE" />
                <circle cx="6" cy="6" r="1.2" fill="#DCEBD9" />
                <circle cx="18" cy="18" r="1.2" fill="#DCEBD9" />
              </pattern>
              <filter id="nodeShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0B2E59" floodOpacity="0.22" />
              </filter>
              <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#2B7DE9" floodOpacity="0.5" />
              </filter>
            </defs>

            {/* Campus background & perimeter */}
            <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#grassPattern)" rx="16" />
            <rect
              x="22"
              y="22"
              width={MAP_WIDTH - 44}
              height={MAP_HEIGHT - 44}
              fill="none"
              stroke="#B7D0BC"
              strokeWidth="3"
              strokeDasharray="10 6"
              rx="18"
            />

            {/* Main Highway along south border (K. Kotturu Road) */}
            <rect x="0" y="606" width={MAP_WIDTH} height="34" fill="#CBD5E1" />
            <line
              x1="0"
              y1="623"
              x2={MAP_WIDTH}
              y2="623"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeDasharray="16 14"
            />
            <text
              x="92"
              y="627"
              fill="#334155"
              fontSize="11"
              fontWeight="700"
              letterSpacing="0.06em"
            >
              K. KOTTURU MAIN ROAD
            </text>

            {/* Decorative Campus Lawns & Sports Field */}
            <rect x="65" y="340" width="140" height="140" rx="14" fill="#D5EBD7" stroke="#99C79E" strokeWidth="1.5" />
            <rect x="85" y="362" width="100" height="96" rx="8" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.85" />
            <circle cx="135" cy="410" r="18" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.85" />

            {/* Central Courtyard Plaza Architectural Ring */}
            <circle cx="500" cy="325" r="56" fill="#E8F1FC" stroke="#B7CEEC" strokeWidth="2" />
            <circle cx="500" cy="325" r="34" fill="#FFFFFF" stroke="#2B7DE9" strokeWidth="1.5" strokeDasharray="4 4" />

            {/* Subtle North/South Academic Zones */}
            <rect x="200" y="75" width="610" height="160" rx="18" fill="#E3EDF7" fillOpacity="0.38" />
            <rect x="210" y="210" width="150" height="235" rx="16" fill="#E3EDF7" fillOpacity="0.35" />
            <rect x="640" y="210" width="150" height="235" rx="16" fill="#E3EDF7" fillOpacity="0.35" />

            {/* Decorative Palm/Garden Trees */}
            {[
              [70, 80], [92, 118], [935, 86], [912, 130], [72, 540], [115, 560],
              [935, 540], [420, 565], [580, 565], [440, 260], [560, 260],
              [440, 390], [560, 390], [78, 295], [932, 295], [565, 95],
            ].map(([tx, ty], i) => (
              <g key={i} opacity="0.72">
                <circle cx={tx} cy={ty} r="10" fill="#A7D4A9" />
                <circle cx={tx - 2} cy={ty - 2} r="5" fill="#C4E6C5" />
              </g>
            ))}

            {/* Compass Rose */}
            <g transform="translate(932, 72)">
              <circle cx="0" cy="0" r="22" fill="#FFFFFF" fillOpacity="0.92" stroke="#C2D1E4" strokeWidth="1.5" />
              <polygon points="0,-14 4,-2 0,-5 -4,-2" fill="#0B2E59" />
              <polygon points="0,14 4,2 0,5 -4,2" fill="#94A3B8" />
              <text x="0" y="-17" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0B2E59">
                N
              </text>
            </g>

            {/* Zone Watermark Label */}
            <text
              x="500"
              y="56"
              textAnchor="middle"
              fill="#64748B"
              fontSize="12"
              fontWeight="700"
              letterSpacing="0.14em"
            >
              ADITYA INSTITUTE OF TECHNOLOGY &amp; MANAGEMENT — CAMPUS PLAN
            </text>

            {/* Base Walkable Pathways (All Edges) */}
            <g aria-label="Campus walkways">
              {edges.map((edge) => {
                const from = locationById.get(edge.fromLocationId);
                const to = locationById.get(edge.toLocationId);
                if (!from || !to) return null;
                const onRoute = routeEdgeKeys.has(`${edge.fromLocationId}-${edge.toLocationId}`);
                return (
                  <g key={edge.id}>
                    <line
                      x1={from.mapX}
                      y1={from.mapY}
                      x2={to.mapX}
                      y2={to.mapY}
                      stroke={onRoute ? '#1554A1' : '#FFFFFF'}
                      strokeWidth={onRoute ? 9 : 8}
                      strokeLinecap="round"
                      opacity={onRoute ? 0.28 : 0.92}
                    />
                    <line
                      x1={from.mapX}
                      y1={from.mapY}
                      x2={to.mapX}
                      y2={to.mapY}
                      stroke={onRoute ? '#1554A1' : '#B7C9DE'}
                      strokeWidth={onRoute ? 2 : 1.8}
                      strokeDasharray={onRoute ? 'none' : '4 5'}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </g>

            {/* Active Highlighted Route Path (Animated Flow) */}
            {routePolylinePoints && (
              <g filter="url(#routeGlow)" aria-label="Highlighted route">
                <polyline
                  points={routePolylinePoints}
                  fill="none"
                  stroke="#0B2E59"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={routePolylinePoints}
                  fill="none"
                  stroke="#3B93FF"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="10 10"
                  className="route-flow-line"
                />
              </g>
            )}

            {/* Route Distance Badges along active segments */}
            {route?.segments?.map((seg, idx) => {
              const from = locationById.get(seg.fromId);
              const to = locationById.get(seg.toId);
              if (!from || !to) return null;
              const midX = (from.mapX + to.mapX) / 2;
              const midY = (from.mapY + to.mapY) / 2;
              return (
                <g key={idx} transform={`translate(${midX}, ${midY})`}>
                  <rect
                    x="-22"
                    y="-10"
                    width="44"
                    height="20"
                    rx="10"
                    fill="#0B2E59"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {seg.distanceMeters}m
                  </text>
                </g>
              );
            })}

            {/* Location Footprints & Interactive Markers */}
            {locations.map((loc) => {
              const meta = getCategoryMeta(loc.category);
              const codeUpper = loc.code.toUpperCase();
              const isStart = upperStart && codeUpper === upperStart;
              const isDest = upperDest && codeUpper === upperDest;
              const isStop = routeStopCodes.has(codeUpper);
              const isBuilding = ['academic', 'library', 'canteen', 'admin', 'lab'].includes(
                loc.category
              );

              const fillColor = isStart
                ? '#0F766E'
                : isDest
                  ? '#B91C1C'
                  : isStop
                    ? '#1554A1'
                    : meta.color;

              return (
                <g
                  key={loc.id}
                  transform={`translate(${loc.mapX}, ${loc.mapY})`}
                  className={`map-node ${onSelectLocation && !pickerMode ? 'clickable' : ''}`}
                  onClick={(e) => {
                    if (pickerMode) return;
                    if (onSelectLocation) {
                      e.stopPropagation();
                      onSelectLocation(loc);
                    }
                  }}
                >
                  <title>{`${loc.name} (${loc.code})`}</title>

                  {/* Building Footprint Pad */}
                  {isBuilding && (
                    <rect
                      x="-32"
                      y="-20"
                      width="64"
                      height="40"
                      rx="8"
                      fill="#FFFFFF"
                      stroke={isStart ? '#0F766E' : isDest ? '#B91C1C' : '#94B2D6'}
                      strokeWidth={isStart || isDest ? 2.5 : 1.5}
                      filter="url(#nodeShadow)"
                    />
                  )}

                  {/* Pulsing Start/Dest Halo */}
                  {(isStart || isDest) && (
                    <circle
                      cx="0"
                      cy="0"
                      r="20"
                      fill={isStart ? '#10B981' : '#EF4444'}
                      opacity="0.28"
                      className="map-pulse-ring"
                    />
                  )}

                  {/* Center Node Marker */}
                  <circle
                    cx="0"
                    cy="0"
                    r={isStart || isDest ? 13 : isStop ? 11 : 9.5}
                    fill={fillColor}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    filter="url(#nodeShadow)"
                  />

                  {/* Pin Text Symbol */}
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fontSize={isStart || isDest ? '9.5' : '8'}
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {isStart ? 'S' : isDest ? 'D' : loc.shortName.slice(0, 1).toUpperCase()}
                  </text>

                  {/* Crisp Label Pill Below Marker */}
                  <g transform={`translate(0, ${isBuilding ? 31 : 24})`}>
                    <rect
                      x={-(Math.max(46, loc.shortName.length * 6.3 + 14) / 2)}
                      y="-10"
                      width={Math.max(46, loc.shortName.length * 6.3 + 14)}
                      height="19"
                      rx="6"
                      fill={isStart ? '#0F766E' : isDest ? '#B91C1C' : '#FFFFFF'}
                      fillOpacity={isStart || isDest ? '0.98' : '0.94'}
                      stroke={isStart ? '#0F766E' : isDest ? '#B91C1C' : '#CBD8E8'}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fontSize="10.2"
                      fontWeight="700"
                      fill={isStart || isDest ? '#FFFFFF' : '#0F2137'}
                    >
                      {loc.shortName}
                    </text>
                  </g>

                  {/* Status badge above Start or Destination */}
                  {(isStart || isDest) && (
                    <g transform="translate(0, -32)">
                      <rect
                        x={isStart ? -26 : -36}
                        y="-10"
                        width={isStart ? 52 : 72}
                        height="18"
                        rx="9"
                        fill={isStart ? '#0F766E' : '#B91C1C'}
                      />
                      <text
                        x="0"
                        y="2.5"
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="800"
                        fill="#FFFFFF"
                        letterSpacing="0.04em"
                      >
                        {isStart ? 'START' : 'DESTINATION'}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Admin Picker Crosshair Marker */}
            {pickerMode && pickedCoords && (
              <g transform={`translate(${pickedCoords.mapX}, ${pickedCoords.mapY})`}>
                <circle r="18" fill="#2B7DE9" opacity="0.25" className="map-pulse-ring" />
                <circle r="10" fill="#2B7DE9" stroke="#FFFFFF" strokeWidth="2.5" />
                <line x1="-18" y1="0" x2="18" y2="0" stroke="#0B2E59" strokeWidth="1.5" />
                <line x1="0" y1="-18" x2="0" y2="18" stroke="#0B2E59" strokeWidth="1.5" />
              </g>
            )}
          </svg>
        </div>
      </div>

      {showLegend && (
        <div className="campus-map-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0F766E' }} />
            Start (QR Scanned)
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#B91C1C' }} />
            Destination
          </span>
          {LOCATION_CATEGORIES.slice(0, 6).map((cat) => (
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
