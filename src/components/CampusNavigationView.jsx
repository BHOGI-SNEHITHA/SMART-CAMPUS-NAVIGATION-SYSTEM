import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Navigation,
  Clock,
  Footprints,
  AlertCircle,
  X,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { api } from '../api/client.js';
import LeafletBlueprintMap from './LeafletBlueprintMap.jsx';
import { getCategoryMeta } from '../utils/navigationMeta.js';

const MAIN_GATE_CODE = 'AITAM-MG-01';

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

/**
 * Complete Blueprint Navigation Module (all 19 campus places — nothing skipped).
 * Search bar organizes:
 *  1. Main Gate → Academic Blocks (A–E)
 *  2. Block → Block Routes
 *  3. Main Gate → Other Campus Places (Admin, Exam, Library, Canteen, Labs, Cabins, Parking, etc.)
 *  4. Any custom "X to Y" pair when typed into the search bar
 */
export default function CampusNavigationView({ routeCodeParam = '' }) {
  const [searchParams] = useSearchParams();

  const [locations, setLocations] = useState([]);
  const [loadingMap, setLoadingMap] = useState(true);
  const [mapError, setMapError] = useState('');

  const [startCode, setStartCode] = useState(MAIN_GATE_CODE);
  const [qrDetected, setQrDetected] = useState(false);

  const [destCode, setDestCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [route, setRoute] = useState(null);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [routeError, setRouteError] = useState('');

  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingMap(true);
    setMapError('');
    api
      .getCampusMap()
      .then((data) => {
        if (!active) return;
        setLocations(data.locations || []);
      })
      .catch((err) => {
        if (active) setMapError(err?.message || 'Unable to load campus blueprint.');
      })
      .finally(() => {
        if (active) setLoadingMap(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (locations.length === 0) return;

    const urlCode = (
      routeCodeParam ||
      searchParams.get('loc') ||
      searchParams.get('from') ||
      ''
    )
      .trim()
      .toUpperCase();

    if (urlCode) {
      const match = locations.find((l) => l.code.toUpperCase() === urlCode);
      if (match) {
        setStartCode(match.code);
        setQrDetected(true);
        setNotice(`Starting point set from QR code: ${match.name} (${match.code}).`);
        setRouteError('');
      } else {
        setRouteError(`QR location ID "${urlCode}" was not found in the campus database.`);
      }
    } else {
      setStartCode(MAIN_GATE_CODE);
    }

    const urlDest = (searchParams.get('to') || '').trim().toUpperCase();
    if (urlDest) {
      const destMatch = locations.find((l) => l.code.toUpperCase() === urlDest);
      if (destMatch) {
        const startLabel =
          locations.find((l) => l.code.toUpperCase() === (urlCode || MAIN_GATE_CODE))?.shortName ||
          'Main Gate';
        setDestCode(destMatch.code);
        setSearchQuery(`${startLabel} → ${destMatch.shortName}`);
      }
    }
  }, [locations, routeCodeParam, searchParams]);

  const mainGate = useMemo(
    () => locations.find((l) => l.code === MAIN_GATE_CODE) || null,
    [locations]
  );

  const academicBlocks = useMemo(
    () =>
      locations
        .filter((l) => l.category === 'academic')
        .sort((a, b) => a.shortName.localeCompare(b.shortName)),
    [locations]
  );

  const otherPlaces = useMemo(
    () =>
      locations
        .filter((l) => l.code !== MAIN_GATE_CODE && l.category !== 'academic')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [locations]
  );

  useEffect(() => {
    if (!startCode || !destCode) {
      setRoute(null);
      setRouteError('');
      return;
    }

    let active = true;
    setRoutingLoading(true);
    setRouteError('');

    api
      .getRoute(startCode, destCode)
      .then((graph) => {
        if (active && graph?.stops?.length) {
          setRoute(graph);
        }
      })
      .catch((err) => {
        if (active) {
          setRoute(null);
          setRouteError(err?.message || 'Unable to compute blueprint route.');
        }
      })
      .finally(() => {
        if (active) setRoutingLoading(false);
      });

    return () => {
      active = false;
    };
  }, [startCode, destCode]);

  const handleSelectRoutePair = (fromLoc, toLoc) => {
    setStartCode(fromLoc.code);
    setQrDetected(false);
    setDestCode(toLoc.code);
    setSearchQuery(`${fromLoc.shortName} → ${toLoc.shortName}`);
    setSearchFocused(false);
    setNotice('');
  };

  const handleClearRoute = () => {
    setDestCode('');
    setSearchQuery('');
    setStartCode(MAIN_GATE_CODE);
    setQrDetected(false);
    setRoute(null);
    setRouteError('');
    setNotice('');
  };

  const routeOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/→/g, 'to');
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const matches = (from, to) => {
      if (tokens.length === 0) return true;
      const hay = `${from.shortName} to ${to.shortName} ${from.name} ${to.name} ${from.code} ${to.code} ${to.category} ${to.building}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    };

    const mainGateBlocks = mainGate
      ? academicBlocks
          .filter((b) => matches(mainGate, b))
          .map((b) => ({ from: mainGate, to: b }))
      : [];

    const blockPairs = [];
    for (let i = 0; i < academicBlocks.length; i += 1) {
      for (let j = 0; j < academicBlocks.length; j += 1) {
        if (i === j) continue;
        const from = academicBlocks[i];
        const to = academicBlocks[j];
        if (tokens.length === 0 && from.shortName > to.shortName) continue;
        if (matches(from, to)) blockPairs.push({ from, to });
      }
    }

    const mainGateOthers = mainGate
      ? otherPlaces
          .filter((p) => matches(mainGate, p))
          .map((p) => ({ from: mainGate, to: p }))
      : [];

    const otherPairs = [];
    if (tokens.length > 0 && q.includes('to')) {
      for (let i = 0; i < locations.length; i += 1) {
        for (let j = 0; j < locations.length; j += 1) {
          if (i === j) continue;
          const a = locations[i];
          const b = locations[j];
          const alreadyListed =
            a.code === MAIN_GATE_CODE ||
            (a.category === 'academic' && b.category === 'academic');
          if (alreadyListed) continue;
          if (matches(a, b)) otherPairs.push({ from: a, to: b });
        }
      }
    }

    return {
      mainGateBlocks,
      blockPairs,
      mainGateOthers,
      otherPairs: otherPairs.slice(0, 15),
    };
  }, [locations, mainGate, academicBlocks, otherPlaces, searchQuery]);

  if (loadingMap) {
    return (
      <div className="nav-loading-card">
        <div className="spinner" />
        <p style={{ color: 'var(--ink-500)' }}>Loading AITAM campus blueprint...</p>
      </div>
    );
  }

  if (mapError) {
    return (
      <div className="alert-error" role="alert">
        <AlertCircle size={19} />
        <span>{mapError}</span>
      </div>
    );
  }

  const totalMatches =
    routeOptions.mainGateBlocks.length +
    routeOptions.blockPairs.length +
    routeOptions.mainGateOthers.length +
    routeOptions.otherPairs.length;

  const renderGroup = (title, color, items) => {
    if (items.length === 0) return null;
    return (
      <>
        <div
          style={{
            padding: '0.32rem 0.75rem',
            fontSize: '0.7rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color,
            background: 'var(--surface)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          {title} ({items.length})
        </div>
        {items.map(({ from, to }) => {
          const meta = getCategoryMeta(to.category);
          return (
            <button
              key={`${from.code}-${to.code}`}
              type="button"
              className="lf-suggestion-item"
              onClick={() => handleSelectRoutePair(from, to)}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--navy-900)' }}>
                  {from.shortName} → {to.shortName}
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-500)' }}>
                  {to.name}
                </div>
              </div>
              <span
                className="badge"
                style={{ background: meta.bg, color: meta.color, fontSize: '0.66rem' }}
              >
                {meta.label}
              </span>
            </button>
          );
        })}
      </>
    );
  };

  return (
    <div className="nav-workspace">
      <section className="nav-hero-bar">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <span className="badge badge-teal">Campus Blueprint Navigation</span>
            <span className="badge badge-blue">{locations.length} Campus Places Mapped</span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.3rem, 2.2vw, 1.7rem)', color: 'var(--navy-900)' }}>
            College Navigation
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-500)', marginTop: '0.15rem' }}>
            Explore all <strong>{locations.length} AITAM campus locations</strong> — Main Gate to
            every block, Block → Block, Library, Canteen, Labs, Admin Office, Exam Section, Faculty
            Cabins, Parking, and more.
          </p>
        </div>

        {destCode && (
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearRoute}>
              Clear Route
            </button>
          </div>
        )}
      </section>

      {notice && (
        <div className="alert-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{notice}</span>
          <button type="button" className="alert-dismiss" onClick={() => setNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {routeError && (
        <div className="alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{routeError}</span>
        </div>
      )}

      <LeafletBlueprintMap
        locations={locations}
        route={route}
        startCode={startCode}
        destCode={destCode}
        onSetStart={(loc) => {
          setStartCode(loc.code);
          setQrDetected(false);
          if (destCode === loc.code) setDestCode('');
          setNotice(`Starting location set to ${loc.name} (${loc.code}).`);
        }}
        onNavigateTo={(loc) => {
          const fromLoc = locations.find((l) => l.code === startCode) || mainGate;
          if (fromLoc && fromLoc.code !== loc.code) {
            handleSelectRoutePair(fromLoc, loc);
          }
        }}
        height="580px"
      >
        <div className="lf-floating-search">
          <div className="input-wrapper">
            <span className="input-icon">
              <Search size={16} />
            </span>
            <input
              type="search"
              className="form-input lf-search-input"
              placeholder="Search any route: Block, Library, Canteen, Lab, Exam..."
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="input-action-btn"
                onClick={handleClearRoute}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {searchFocused && (
            <div className="lf-search-dropdown" style={{ maxHeight: '360px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0.65rem', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ink-500)' }}>
                  All Campus Blueprint Routes ({totalMatches})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '0.15rem 0.45rem', fontSize: '0.72rem' }}
                  onClick={() => setSearchFocused(false)}
                >
                  Close
                </button>
              </div>

              {totalMatches === 0 ? (
                <div style={{ padding: '0.8rem', fontSize: '0.82rem', color: 'var(--ink-500)', textAlign: 'center' }}>
                  No matching place or route found.
                </div>
              ) : (
                <>
                  {renderGroup('Main Gate → Academic Blocks', 'var(--teal-700)', routeOptions.mainGateBlocks)}
                  {renderGroup('Block → Block Routes', 'var(--blue-700)', routeOptions.blockPairs)}
                  {renderGroup('Main Gate → Other Campus Places', 'var(--navy-900)', routeOptions.mainGateOthers)}
                  {renderGroup('Other Location Routes', 'var(--ink-700)', routeOptions.otherPairs)}
                </>
              )}
            </div>
          )}
        </div>
      </LeafletBlueprintMap>

      <div className="placeholder-grid">
        <section className="nav-panel">
          <div className="nav-panel-head">
            <h2>
              <Navigation size={17} /> Route Selector (All Places)
            </h2>
            {destCode && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearRoute}>
                Clear Route
              </button>
            )}
          </div>

          <div className="route-selector-stack">
            <div className="form-group">
              <label htmlFor="bp-start" className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span className="pin-dot pin-dot-start" /> Starting Point
                {qrDetected && (
                  <span className="badge badge-teal" style={{ marginLeft: 'auto', fontSize: '0.68rem' }}>
                    QR Verified
                  </span>
                )}
              </label>
              <select
                id="bp-start"
                className="nav-select"
                value={startCode}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setStartCode(nextStart);
                  setQrDetected(false);
                  if (nextStart === destCode) setDestCode('');
                }}
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.code}>
                    {loc.name} ({loc.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="bp-dest" className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span className="pin-dot pin-dot-dest" /> Destination
              </label>
              <select
                id="bp-dest"
                className="nav-select"
                value={destCode}
                onChange={(e) => {
                  const code = e.target.value;
                  if (!code) {
                    handleClearRoute();
                    return;
                  }
                  const fromLoc = locations.find((l) => l.code === startCode) || mainGate;
                  const toLoc = locations.find((l) => l.code === code);
                  if (fromLoc && toLoc) handleSelectRoutePair(fromLoc, toLoc);
                }}
              >
                <option value="">— Select Any Campus Place —</option>
                {locations
                  .filter((l) => l.code !== startCode)
                  .map((loc) => (
                    <option key={loc.id} value={loc.code}>
                      {loc.name} ({loc.code})
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </section>

        <section className="nav-panel">
          <div className="nav-panel-head">
            <h2>
              <Footprints size={17} /> Walking Directions
            </h2>
          </div>

          {routingLoading ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <div className="spinner" style={{ margin: '0 auto 0.5rem' }} />
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-500)' }}>
                Calculating blueprint route...
              </p>
            </div>
          ) : route ? (
            <div>
              <div className="route-metrics">
                <div className="route-metric-tile">
                  <MapPin size={18} style={{ color: 'var(--blue-700)' }} />
                  <div>
                    <div className="route-metric-value">{formatDistance(route.totalDistanceMeters)}</div>
                    <div className="route-metric-label">Walkway Distance</div>
                  </div>
                </div>
                <div className="route-metric-tile">
                  <Clock size={18} style={{ color: 'var(--teal-700)' }} />
                  <div>
                    <div className="route-metric-value">
                      {route.estimatedWalkMinutes === 0 ? 'Here' : `~${route.estimatedWalkMinutes} min`}
                    </div>
                    <div className="route-metric-label">Est. Walk Time</div>
                  </div>
                </div>
              </div>
              <ol className="route-steps-list">
                {route.instructions.map((text, idx) => (
                  <li key={idx} className="route-step-item">
                    <span className="route-step-marker">{idx + 1}</span>
                    <span>{text}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="empty-state-box" style={{ minHeight: '140px' }}>
              <Navigation size={26} />
              <p style={{ fontSize: '0.86rem' }}>
                Select any route from the search bar or tap any marker on the blueprint to highlight
                walking directions.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
