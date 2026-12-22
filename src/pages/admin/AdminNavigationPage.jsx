import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Plus,
  QrCode,
  Edit3,
  Trash2,
  Printer,
  Route as RouteIcon,
  LogOut,
  X,
  Download,
  Copy,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Search,
  Home,
  Compass,
  Link2,
} from 'lucide-react';
import AitamLogo from '../../components/AitamLogo.jsx';
import LeafletCampusMap from '../../components/LeafletCampusMap.jsx';
import { api, mapApi } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { LOCATION_CATEGORIES, getCategoryMeta } from '../../utils/navigationMeta.js';

const EMPTY_FORM = {
  id: null,
  code: '',
  name: '',
  shortName: '',
  category: 'academic',
  building: '',
  department: '',
  cabinNumber: '',
  floor: 'Ground Floor',
  description: '',
  mapX: 500,
  mapY: 325,
  latitude: '',
  longitude: '',
  isQrEnabled: true,
  isActive: true,
};

export default function AdminNavigationPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('locations');
  const [locations, setLocations] = useState([]);
  const [edges, setEdges] = useState([]);
  const [shapes, setShapes] = useState([]);
  const [shapeForm, setShapeForm] = useState({ name: '', shapeType: 'path', strokeColor: '#1554A1', geojson: '', notes: '' });
  const [summary, setSummary] = useState({
    totalLocations: 0,
    activeLocations: 0,
    qrEnabledLocations: 0,
    verifiedCoordinates: 0,
    totalPathways: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Configurable Base URL encoded into generated QR codes
  const [qrBaseUrl, setQrBaseUrl] = useState(() => window.location.origin);

  // Add/Edit Location Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // QR Preview Modal
  const [qrModal, setQrModal] = useState({ open: false, loading: false, data: null, error: '' });
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Pathway Add Form
  const [edgeForm, setEdgeForm] = useState({
    fromLocationId: '',
    toLocationId: '',
    distanceMeters: '60',
    pathNotes: '',
  });
  const [savingEdge, setSavingEdge] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getAdminLocations();
      setLocations(data.locations || []);
      setEdges(data.edges || []);
      setShapes(data.shapes || []);
      setSummary(data.summary || {});
    } catch (err) {
      setError(err?.message || 'Unable to load campus locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const locationById = useMemo(() => {
    const map = new Map();
    for (const loc of locations) map.set(loc.id, loc);
    return map;
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      if (categoryFilter !== 'all' && loc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.code.toLowerCase().includes(q) ||
        loc.building.toLowerCase().includes(q) ||
        loc.shortName.toLowerCase().includes(q)
      );
    });
  }, [locations, searchQuery, categoryFilter]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (loc) => {
    setForm({
      id: loc.id,
      code: loc.code,
      name: loc.name,
      shortName: loc.shortName,
      category: loc.category,
      building: loc.building || '',
      department: loc.department || '',
      cabinNumber: loc.cabinNumber || '',
      floor: loc.floor || 'Ground Floor',
      description: loc.description || '',
      mapX: loc.mapX,
      mapY: loc.mapY,
      latitude: loc.latitude !== null && loc.latitude !== undefined ? String(loc.latitude) : '',
      longitude: loc.longitude !== null && loc.longitude !== undefined ? String(loc.longitude) : '',
      isQrEnabled: Boolean(loc.isQrEnabled),
      isActive: Boolean(loc.isActive),
    });
    setFormError('');
    setEditorOpen(true);
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        shortName: form.shortName.trim() || form.name.trim().slice(0, 20),
        category: form.category,
        building: form.building.trim(),
        department: form.department.trim(),
        cabinNumber: form.cabinNumber.trim(),
        floor: form.floor.trim() || 'Ground Floor',
        description: form.description.trim(),
        mapX: Number(form.mapX),
        mapY: Number(form.mapY),
        latitude: form.latitude === '' ? '' : Number(form.latitude),
        longitude: form.longitude === '' ? '' : Number(form.longitude),
        isQrEnabled: form.isQrEnabled,
        isActive: form.isActive,
      };

      if (form.id) {
        await api.updateLocation(form.id, payload);
        setSuccess(`Updated location "${payload.name}" (${payload.code}).`);
      } else {
        await api.createLocation(payload);
        setSuccess(
          `Created location "${payload.name}" (${payload.code}). Don't forget to connect pathways in the Pathways tab!`
        );
      }
      setEditorOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err?.message || 'Could not save location.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLocation = async (loc) => {
    if (
      !window.confirm(
        `Delete "${loc.name}" (${loc.code})? This will also remove all pathways connected to this location.`
      )
    ) {
      return;
    }
    setError('');
    setSuccess('');
    try {
      const res = await api.deleteLocation(loc.id);
      setSuccess(res.message || 'Location deleted.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to delete location.');
    }
  };

  const handleOpenQr = async (loc) => {
    setCopiedUrl(false);
    setQrModal({ open: true, loading: true, data: null, error: '' });
    try {
      const data = await api.getLocationQr(loc.code, qrBaseUrl);
      setQrModal({ open: true, loading: false, data, error: '' });
    } catch (err) {
      setQrModal({
        open: true,
        loading: false,
        data: null,
        error: err?.message || 'Failed to generate QR code.',
      });
    }
  };

  const handleCopyQrUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleAddEdge = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingEdge(true);
    try {
      await api.createEdge({
        fromLocationId: Number(edgeForm.fromLocationId),
        toLocationId: Number(edgeForm.toLocationId),
        distanceMeters: Number(edgeForm.distanceMeters),
        pathNotes: edgeForm.pathNotes,
        isBidirectional: true,
      });
      setEdgeForm({ fromLocationId: '', toLocationId: '', distanceMeters: '60', pathNotes: '' });
      setSuccess('Added new walkable campus pathway.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Could not add pathway.');
    } finally {
      setSavingEdge(false);
    }
  };

  const handleDeleteEdge = async (edgeId) => {
    setError('');
    setSuccess('');
    try {
      await api.deleteEdge(edgeId);
      setSuccess('Removed campus pathway.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to remove pathway.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar" aria-label="Admin Portal navigation">
        <div className="portal-sidebar-brand">
          <Link to="/admin/navigation" className="brand-link">
            <AitamLogo size={38} variant="dark" />
            <div className="brand-text">
              <span className="brand-title" style={{ color: '#fff', fontSize: '0.98rem' }}>
                AITAM Smart Campus
              </span>
              <span className="brand-subtitle" style={{ color: 'rgba(191,219,254,0.82)' }}>
                Navigation Admin
              </span>
            </div>
          </Link>
        </div>

        <span className="portal-role-pill">Admin Console</span>

        <nav className="portal-nav">
          <button
            type="button"
            className={`portal-nav-link ${activeTab === 'locations' ? 'active' : ''}`}
            style={{ width: '100%', border: 'none', background: activeTab === 'locations' ? undefined : 'transparent', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => setActiveTab('locations')}
          >
            <MapPin size={18} />
            <span>Locations &amp; QR Codes</span>
          </button>

          <button
            type="button"
            className={`portal-nav-link ${activeTab === 'pathways' ? 'active' : ''}`}
            style={{ width: '100%', border: 'none', background: activeTab === 'pathways' ? undefined : 'transparent', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => setActiveTab('pathways')}
          >
            <RouteIcon size={18} />
            <span>Walkable Pathways</span>
          </button>

          <Link
            to="/admin/dashboard"
            className="portal-nav-link"
          >
            <Home size={18} />
            <span>Admin Dashboard</span>
          </Link>

          <Link
            to="/admin/navigation/print-qr?baseUrl="
            style={{ display: 'none' }}
          />

          <Link
            to={`/admin/navigation/print-qr?baseUrl=${encodeURIComponent(qrBaseUrl)}`}
            className="portal-nav-link"
          >
            <Printer size={18} />
            <span>Print All QR Codes</span>
          </Link>

          <Link to="/navigate" className="portal-nav-link">
            <Compass size={18} />
            <span>Preview Student Map</span>
          </Link>

          <Link
            to="/"
            className="portal-nav-link"
            style={{ marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.95rem' }}
          >
            <Home size={18} />
            <span>College Homepage</span>
          </Link>
        </nav>

        <div className="portal-sidebar-footer">
          <div className="sidebar-user-card">
            <div className="sidebar-avatar">AD</div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.fullName}</div>
              <div className="sidebar-user-id">{user?.externalId}</div>
            </div>
          </div>

          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div className="portal-topbar-left">
            <span className="portal-topbar-title">Admin — Campus Locations &amp; QR Manager</span>
          </div>
          <div className="portal-topbar-right">
            <Link
              to={`/admin/navigation/print-qr?baseUrl=${encodeURIComponent(qrBaseUrl)}`}
              className="btn btn-secondary btn-sm"
            >
              <Printer size={15} />
              <span>Print QR Sheet</span>
            </Link>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Plus size={15} />
              <span>Add Location</span>
            </button>
          </div>
        </header>

        <main className="portal-content">
          {error && (
            <div className="alert-error" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="alert-success" role="status" style={{ marginBottom: '1rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <span>{success}</span>
              <button
                type="button"
                className="alert-dismiss"
                onClick={() => setSuccess('')}
                aria-label="Dismiss"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <section className="admin-kpi-grid">
            <div className="stat-tile">
              <div className="icon-box">
                <MapPin size={21} />
              </div>
              <div>
                <div className="stat-tile-label">Total Locations</div>
                <div className="stat-tile-value">{summary.totalLocations}</div>
              </div>
            </div>
            <div className="stat-tile">
              <div className="icon-box">
                <CheckCircle2 size={21} />
              </div>
              <div>
                <div className="stat-tile-label">Verified GPS Pins</div>
                <div className="stat-tile-value">{summary.verifiedCoordinates || 0}/{summary.totalLocations}</div>
              </div>
            </div>
            <div className="stat-tile">
              <div className="icon-box icon-box-navy">
                <QrCode size={21} />
              </div>
              <div>
                <div className="stat-tile-label">QR Checkpoints</div>
                <div className="stat-tile-value">{summary.qrEnabledLocations}</div>
              </div>
            </div>
            <div className="stat-tile">
              <div className="icon-box">
                <RouteIcon size={21} />
              </div>
              <div>
                <div className="stat-tile-label">Walkable Pathways</div>
                <div className="stat-tile-value">{summary.totalPathways}</div>
              </div>
            </div>
          </section>

          {/* QR Base URL Config Strip */}
          <section className="admin-base-url-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Link2 size={18} style={{ color: 'var(--blue-700)', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--navy-900)' }}>
                  QR Code Target Base URL
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                  Use your deployed domain or local Wi-Fi IP (e.g., <code>http://192.168.1.10:3001</code>) so student phones open the navigation page when scanning.
                </div>
              </div>
            </div>
            <input
              type="url"
              className="form-input"
              style={{ paddingLeft: '0.9rem', maxWidth: '320px' }}
              value={qrBaseUrl}
              onChange={(e) => setQrBaseUrl(e.target.value)}
              placeholder="http://localhost:3001"
              aria-label="QR Code Target Base URL"
            />
          </section>

          {/* Inline Tab Switcher for Mobile/Tablet */}
          <div className="admin-tabs">
            <button
              type="button"
              className={`modal-tab ${activeTab === 'locations' ? 'active' : ''}`}
              onClick={() => setActiveTab('locations')}
            >
              <MapPin size={15} />
              <span>Locations &amp; QR Codes ({locations.length})</span>
            </button>
            <button
              type="button"
              className={`modal-tab ${activeTab === 'pathways' ? 'active' : ''}`}
              onClick={() => setActiveTab('pathways')}
            >
              <RouteIcon size={15} />
              <span>Pathways ({edges.length})</span>
            </button>
            <button
              type="button"
              className={`modal-tab ${activeTab === 'shapes' ? 'active' : ''}`}
              onClick={() => setActiveTab('shapes')}
            >
              <Compass size={15} />
              <span>Paths &amp; Outlines ({shapes.length})</span>
            </button>
          </div>

          {loading ? (
            <div className="nav-loading-card">
              <div className="spinner" />
              <p style={{ color: 'var(--ink-500)' }}>Loading campus location database...</p>
            </div>
          ) : activeTab === 'locations' ? (
            <section className="admin-table-card">
              <div className="admin-table-toolbar">
                <div className="input-wrapper" style={{ flex: 1, minWidth: '220px' }}>
                  <span className="input-icon">
                    <Search size={16} />
                  </span>
                  <input
                    type="search"
                    className="form-input"
                    placeholder="Filter by name, ID, or building..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <select
                  className="nav-select"
                  style={{ width: 'auto', minWidth: '170px' }}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="all">All Categories</option>
                  {LOCATION_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Location ID</th>
                      <th>Name &amp; Building</th>
                      <th>Category</th>
                      <th>Coords</th>
                      <th>Links</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLocations.map((loc) => {
                      const meta = getCategoryMeta(loc.category);
                      return (
                        <tr key={loc.id}>
                          <td>
                            <code className="code-pill">{loc.code}</code>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--navy-900)' }}>
                              {loc.name}
                            </div>
                            <div style={{ fontSize: '0.79rem', color: 'var(--ink-500)' }}>
                              {loc.building || '—'} • {loc.floor}
                            </div>
                          </td>
                          <td>
                            <span
                              className="badge"
                              style={{ background: meta.bg, color: meta.color }}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td style={{ fontSize: '0.78rem', color: 'var(--ink-500)', whiteSpace: 'nowrap' }}>
                            {loc.latitude !== null && loc.longitude !== null ? (
                              <span className="badge badge-teal" title={`${loc.latitude}, ${loc.longitude}`}>
                                {Number(loc.latitude).toFixed(5)}, {Number(loc.longitude).toFixed(5)}
                              </span>
                            ) : (
                              <span className="badge badge-amber">Needs GPS</span>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-blue">{loc.connectionCount}</span>
                          </td>
                          <td>
                            {loc.isActive ? (
                              <span className="badge badge-teal">Active</span>
                            ) : (
                              <span className="badge badge-amber">Hidden</span>
                            )}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                style={{ padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
                                onClick={() => handleOpenQr(loc)}
                                title="Generate QR Code"
                              >
                                <QrCode size={14} /> QR
                              </button>
                              <button
                                type="button"
                                className="map-ctrl-btn"
                                onClick={() => openEditModal(loc)}
                                title="Edit location"
                                aria-label={`Edit ${loc.name}`}
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                className="map-ctrl-btn map-ctrl-danger"
                                onClick={() => handleDeleteLocation(loc)}
                                title="Delete location"
                                aria-label={`Delete ${loc.name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : activeTab === 'shapes' ? (
            <div className="admin-pathways-layout">
              <section className="nav-panel">
                <div className="nav-panel-head">
                  <h2><Plus size={17} /> Add Verified Path / Building Outline</h2>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError('');
                    setSuccess('');
                    try {
                      await mapApi.createShape(shapeForm);
                      setShapeForm({ name: '', shapeType: 'path', strokeColor: '#1554A1', geojson: '', notes: '' });
                      setSuccess('Added verified map shape to OpenStreetMap layer.');
                      await loadData();
                    } catch (err) {
                      setError(err?.message || 'Could not add shape.');
                    }
                  }}
                  className="form-stack"
                >
                  <input className="nav-select" required placeholder="Name (e.g., Central Walkway)" value={shapeForm.name} onChange={(e) => setShapeForm((p) => ({ ...p, name: e.target.value }))} />
                  <select className="nav-select" value={shapeForm.shapeType} onChange={(e) => setShapeForm((p) => ({ ...p, shapeType: e.target.value }))}>
                    <option value="path">Campus Path (LineString)</option>
                    <option value="building">Building Outline (Polygon)</option>
                  </select>
                  <textarea
                    rows="5"
                    required
                    className="nav-select"
                    placeholder='GeoJSON e.g. {"type":"LineString","coordinates":[[84.196,18.565],[84.1965,18.566]]}'
                    value={shapeForm.geojson}
                    onChange={(e) => setShapeForm((p) => ({ ...p, geojson: e.target.value }))}
                  />
                  <input className="nav-select" placeholder="Notes (optional)" value={shapeForm.notes} onChange={(e) => setShapeForm((p) => ({ ...p, notes: e.target.value }))} />
                  <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Save GeoJSON Layer</button>
                </form>
              </section>
              <section className="admin-table-card">
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead><tr><th>Name</th><th>Type</th><th>Notes</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                    <tbody>
                      {shapes.length === 0 ? (
                        <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--ink-500)', padding: '1.75rem' }}>No custom paths or building outlines added yet.</td></tr>
                      ) : shapes.map((sh) => (
                        <tr key={sh.id}>
                          <td style={{ fontWeight: 600 }}>{sh.name}</td>
                          <td><span className="badge badge-blue">{sh.shapeType}</span></td>
                          <td style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>{sh.notes || '—'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={async () => { await mapApi.deleteShape(sh.id); await loadData(); }}><Trash2 size={15} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          ) : (
            <div className="admin-pathways-layout">
              <section className="nav-panel">
                <div className="nav-panel-head">
                  <h2>
                    <Plus size={17} />
                    Connect New Pathway
                  </h2>
                </div>
                <form onSubmit={handleAddEdge} className="form-stack">
                  <div className="form-group">
                    <label className="form-label" htmlFor="edge-from">
                      From Location
                    </label>
                    <select
                      id="edge-from"
                      className="nav-select"
                      required
                      value={edgeForm.fromLocationId}
                      onChange={(e) =>
                        setEdgeForm((p) => ({ ...p, fromLocationId: e.target.value }))
                      }
                    >
                      <option value="">Select starting location...</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edge-to">
                      To Location
                    </label>
                    <select
                      id="edge-to"
                      className="nav-select"
                      required
                      value={edgeForm.toLocationId}
                      onChange={(e) => setEdgeForm((p) => ({ ...p, toLocationId: e.target.value }))}
                    >
                      <option value="">Select destination location...</option>
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} ({l.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edge-dist">
                      Walking Distance (meters)
                    </label>
                    <input
                      id="edge-dist"
                      type="number"
                      min="1"
                      max="5000"
                      required
                      className="form-input"
                      style={{ paddingLeft: '0.9rem' }}
                      value={edgeForm.distanceMeters}
                      onChange={(e) =>
                        setEdgeForm((p) => ({ ...p, distanceMeters: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="edge-note">
                      Direction Note (optional)
                    </label>
                    <input
                      id="edge-note"
                      type="text"
                      className="form-input"
                      style={{ paddingLeft: '0.9rem' }}
                      placeholder="e.g., Along covered corridor"
                      value={edgeForm.pathNotes}
                      onChange={(e) => setEdgeForm((p) => ({ ...p, pathNotes: e.target.value }))}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={savingEdge}>
                    <Plus size={16} />
                    <span>{savingEdge ? 'Saving...' : 'Add Bidirectional Pathway'}</span>
                  </button>
                </form>
              </section>

              <section className="admin-table-card">
                <div className="nav-panel-head" style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', marginBottom: 0 }}>
                  <h2>
                    <RouteIcon size={17} />
                    Saved Walkable Pathways ({edges.length})
                  </h2>
                </div>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Connected Locations</th>
                        <th>Distance</th>
                        <th>Note</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {edges.map((edge) => {
                        const a = locationById.get(edge.fromLocationId);
                        const b = locationById.get(edge.toLocationId);
                        return (
                          <tr key={edge.id}>
                            <td style={{ fontWeight: 600, color: 'var(--navy-900)', fontSize: '0.88rem' }}>
                              {a?.shortName || edge.fromLocationId} ↔{' '}
                              {b?.shortName || edge.toLocationId}
                            </td>
                            <td>
                              <span className="badge badge-blue">{edge.distanceMeters} m</span>
                            </td>
                            <td style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                              {edge.pathNotes || '—'}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="map-ctrl-btn map-ctrl-danger"
                                onClick={() => handleDeleteEdge(edge.id)}
                                aria-label="Remove pathway"
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Location Modal */}
      {editorOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="loc-editor-title">
          <div className="modal-panel modal-panel-wide">
            <div className="modal-header">
              <h2 id="loc-editor-title" style={{ fontSize: '1.15rem', color: 'var(--navy-900)' }}>
                {form.id ? `Edit Location: ${form.code}` : 'Add New Campus Location'}
              </h2>
              <button
                type="button"
                className="map-ctrl-btn"
                onClick={() => setEditorOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {formError && (
                <div className="alert-error" style={{ marginBottom: '1rem' }}>
                  <AlertCircle size={17} />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSaveLocation} className="editor-grid">
                <div className="form-stack">
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-code">
                        Unique Location ID *
                      </label>
                      <input
                        id="loc-code"
                        required
                        className="form-input"
                        style={{ paddingLeft: '0.85rem', textTransform: 'uppercase' }}
                        placeholder="AITAM-LAB-AI"
                        value={form.code}
                        onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-cat">
                        Category *
                      </label>
                      <select
                        id="loc-cat"
                        className="nav-select"
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                      >
                        {LOCATION_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="loc-name">
                      Full Location Name *
                    </label>
                    <input
                      id="loc-name"
                      required
                      className="form-input"
                      style={{ paddingLeft: '0.85rem' }}
                      placeholder="e.g., AI Research & Robotics Lab"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-short">
                        Map Label (Short)
                      </label>
                      <input
                        id="loc-short"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="e.g., AI Lab"
                        value={form.shortName}
                        onChange={(e) => setForm((p) => ({ ...p, shortName: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-floor">
                        Floor
                      </label>
                      <input
                        id="loc-floor"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="Ground Floor"
                        value={form.floor}
                        onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="loc-building">
                      Building / Wing
                    </label>
                    <input
                      id="loc-building"
                      className="form-input"
                      style={{ paddingLeft: '0.85rem' }}
                      placeholder="e.g., Block E — North Wing"
                      value={form.building}
                      onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="loc-desc">
                      Description
                    </label>
                    <textarea
                      id="loc-desc"
                      rows="2"
                      className="form-input"
                      style={{ paddingLeft: '0.85rem', resize: 'vertical' }}
                      placeholder="Short note shown to students..."
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    />
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-dept">
                        Department
                      </label>
                      <input
                        id="loc-dept"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="e.g., CSE"
                        value={form.department}
                        onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-cabin">
                        Cabin Number
                      </label>
                      <input
                        id="loc-cabin"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="e.g., B-204"
                        value={form.cabinNumber}
                        onChange={(e) => setForm((p) => ({ ...p, cabinNumber: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-lat">
                        Latitude (verified GPS)
                      </label>
                      <input
                        id="loc-lat"
                        type="number"
                        step="any"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="18.56599"
                        value={form.latitude}
                        onChange={(e) => setForm((p) => ({ ...p, latitude: e.target.value }))}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="loc-lng">
                        Longitude (verified GPS)
                      </label>
                      <input
                        id="loc-lng"
                        type="number"
                        step="any"
                        className="form-input"
                        style={{ paddingLeft: '0.85rem' }}
                        placeholder="84.19628"
                        value={form.longitude}
                        onChange={(e) => setForm((p) => ({ ...p, longitude: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={form.isQrEnabled}
                        onChange={(e) => setForm((p) => ({ ...p, isQrEnabled: e.target.checked }))}
                      />
                      Enable QR Code Signage
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                      />
                      Active on Student Map
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '0.7rem', marginTop: '0.5rem' }}>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Location'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setEditorOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                <div>
                  <LeafletCampusMap
                    locations={locations.filter((l) => l.isActive)}
                    pickerMode={true}
                    showLegend={false}
                    height="420px"
                    pickedLatLng={
                      form.latitude !== '' && form.longitude !== ''
                        ? { latitude: Number(form.latitude), longitude: Number(form.longitude) }
                        : null
                    }
                    onPickLatLng={({ latitude, longitude }) =>
                      setForm((p) => ({ ...p, latitude: String(latitude), longitude: String(longitude) }))
                    }
                  />
                  <p style={{ fontSize: '0.78rem', color: 'var(--ink-500)', marginTop: '0.5rem' }}>
                    Click directly on the real OpenStreetMap campus view of AITAM Tekkali (18.56599, 84.19628) to capture verified latitude &amp; longitude coordinates.
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Single Location QR Code Preview & Download Modal */}
      {qrModal.open && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qr-preview-title">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 id="qr-preview-title" style={{ fontSize: '1.1rem', color: 'var(--navy-900)' }}>
                Generated Location QR Code
              </h2>
              <button
                type="button"
                className="map-ctrl-btn"
                onClick={() => setQrModal({ open: false, loading: false, data: null, error: '' })}
                aria-label="Close QR preview"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ textAlign: 'center' }}>
              {qrModal.loading && (
                <div style={{ padding: '2.5rem 0' }}>
                  <div className="spinner" style={{ margin: '0 auto 0.7rem' }} />
                  <p style={{ color: 'var(--ink-500)' }}>Generating high-resolution QR code...</p>
                </div>
              )}

              {qrModal.error && <div className="alert-error">{qrModal.error}</div>}

              {qrModal.data && (
                <div>
                  <div className="qr-poster-preview">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                      <AitamLogo size={28} variant="light" />
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--navy-900)', fontSize: '0.9rem' }}>
                        AITAM SMART CAMPUS
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.15rem', color: 'var(--navy-900)' }}>
                      {qrModal.data.location.name}
                    </h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', marginBottom: '0.75rem' }}>
                      Location ID: <strong>{qrModal.data.location.code}</strong>
                    </div>
                    <img
                      src={qrModal.data.dataUrl}
                      alt={`QR code for ${qrModal.data.location.name}`}
                      style={{ width: 220, height: 220, margin: '0 auto', borderRadius: 10, border: '1px solid var(--border)' }}
                    />
                    <p style={{ fontSize: '0.76rem', color: 'var(--ink-500)', marginTop: '0.65rem' }}>
                      Scan to start campus navigation from here
                    </p>
                  </div>

                  <div className="qr-url-box">
                    <code style={{ fontSize: '0.75rem', wordBreak: 'break-all', color: 'var(--navy-900)' }}>
                      {qrModal.data.qrUrl}
                    </code>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleCopyQrUrl(qrModal.data.qrUrl)}
                    >
                      <Copy size={14} /> {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
                    <a
                      href={`/api/navigation/locations/${encodeURIComponent(qrModal.data.location.code)}/qr?format=png&download=1&baseUrl=${encodeURIComponent(qrBaseUrl)}`}
                      className="btn btn-primary btn-sm"
                    >
                      <Download size={14} /> Download PNG
                    </a>
                    <a
                      href={`/api/navigation/locations/${encodeURIComponent(qrModal.data.location.code)}/qr?format=pdf&download=1&baseUrl=${encodeURIComponent(qrBaseUrl)}`}
                      className="btn btn-secondary btn-sm"
                    >
                      <Download size={14} /> Download PDF
                    </a>
                    <a
                      href={`/api/navigation/locations/${encodeURIComponent(qrModal.data.location.code)}/qr?format=svg&download=1&baseUrl=${encodeURIComponent(qrBaseUrl)}`}
                      className="btn btn-secondary btn-sm"
                    >
                      <Download size={14} /> Download SVG
                    </a>
                    <Link
                      to={`/navigate?loc=${encodeURIComponent(qrModal.data.location.code)}`}
                      className="btn btn-secondary btn-sm"
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={14} /> Test Scan Link
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
