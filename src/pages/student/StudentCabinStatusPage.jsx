import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Clock,
  Navigation,
  Radio,
  AlertCircle,
  DoorOpen,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { STUDENT_NAV_ITEMS } from './StudentDashboard.jsx';
import { api, subscribeFacultyStatus } from '../../api/client.js';
import {
  FACULTY_STATUS_OPTIONS,
  getFacultyStatusMeta,
  formatLastUpdated,
} from '../../utils/statusMeta.js';

export default function StudentCabinStatusPage() {
  const [facultyList, setFacultyList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [liveConnected, setLiveConnected] = useState(false);

  const loadDirectory = useCallback(async () => {
    setError('');
    try {
      const data = await api.getFacultyDirectory();
      setFacultyList(data.faculty || []);
      setDepartments(data.departments || []);
    } catch (err) {
      setError(err?.message || 'Unable to load faculty availability directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  // Real-time subscription (Firestore onSnapshot on Firebase Hosting, SSE locally)
  useEffect(() => {
    return subscribeFacultyStatus(
      (updated) => {
        setFacultyList((prev) => {
          const exists = prev.some((f) => f.userId === updated.userId);
          if (!exists) return [...prev, updated];
          return prev.map((f) => (f.userId === updated.userId ? updated : f));
        });
      },
      (connected) => setLiveConnected(connected)
    );
  }, []);

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return facultyList.filter((fac) => {
      if (departmentFilter !== 'all' && fac.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && fac.availabilityStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        fac.facultyName.toLowerCase().includes(q) ||
        fac.facultyId.toLowerCase().includes(q) ||
        fac.cabinNumber.toLowerCase().includes(q) ||
        fac.department.toLowerCase().includes(q)
      );
    });
  }, [facultyList, searchQuery, departmentFilter, statusFilter]);

  const counts = useMemo(() => {
    const map = { available: 0, in_class: 0, temporarily_away: 0, not_available: 0 };
    for (const f of facultyList) {
      if (map[f.availabilityStatus] !== undefined) map[f.availabilityStatus] += 1;
    }
    return map;
  }, [facultyList]);

  return (
    <DashboardLayout
      role="student"
      pageTitle="Find Faculty"
      navItems={STUDENT_NAV_ITEMS}
    >
      <div className="module-stack">
        <section className="module-header-card">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
              <span className="badge badge-teal">Phase 3 Active</span>
              <span className={`live-indicator ${liveConnected ? 'is-live' : ''}`}>
                <Radio size={13} />
                {liveConnected ? 'Live Updates Connected' : 'Connecting Live Stream...'}
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.35rem, 2.3vw, 1.75rem)', color: 'var(--navy-900)' }}>
              Find Faculty
            </h1>
            <p style={{ fontSize: '0.93rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
              Check real-time cabin availability across AITAM departments and navigate directly to
              any faculty cabin using the campus map.
            </p>
          </div>
        </section>

        {/* Live Status Counter Pills */}
        <div className="faculty-counts-row">
          {FACULTY_STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === opt.value ? 'all' : opt.value))}
              className={`count-pill-card ${statusFilter === opt.value ? 'active' : ''}`}
              style={{
                borderColor: statusFilter === opt.value ? opt.dot : undefined,
                background: statusFilter === opt.value ? opt.bg : undefined,
              }}
            >
              <span className="status-color-dot" style={{ background: opt.dot }} />
              <span style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--ink-900)' }}>
                {opt.label}
              </span>
              <strong style={{ marginLeft: 'auto', color: opt.color }}>{counts[opt.value]}</strong>
            </button>
          ))}
        </div>

        {/* Search & Department Filter Bar */}
        <section className="nav-panel">
          <div className="faculty-filter-bar">
            <div className="input-wrapper" style={{ flex: 1, minWidth: '220px' }}>
              <span className="input-icon">
                <Search size={16} />
              </span>
              <input
                type="search"
                className="form-input"
                placeholder="Search faculty by name, Faculty ID, or cabin..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              className="nav-select"
              style={{ width: 'auto', minWidth: '230px' }}
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="all">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            {(statusFilter !== 'all' || departmentFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setStatusFilter('all');
                  setDepartmentFilter('all');
                  setSearchQuery('');
                }}
              >
                Reset
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="nav-loading-card">
            <div className="spinner" />
            <p style={{ color: 'var(--ink-500)' }}>Loading live faculty status...</p>
          </div>
        ) : filteredFaculty.length === 0 ? (
          <div className="nav-panel" style={{ textAlign: 'center', padding: '2.5rem 1.25rem' }}>
            <DoorOpen size={30} style={{ color: 'var(--ink-400)', margin: '0 auto 0.6rem' }} />
            <p style={{ color: 'var(--ink-500)' }}>No faculty members match your search filters.</p>
          </div>
        ) : (
          <div className="cards-grid-2">
            {filteredFaculty.map((fac) => {
              const meta = getFacultyStatusMeta(fac.availabilityStatus);
              const StatusIcon = meta.icon;
              const navTo = fac.cabinLocationCode
                ? `/student/navigation?to=${encodeURIComponent(fac.cabinLocationCode)}`
                : '/student/navigation';

              return (
                <article key={fac.facultyId} className="faculty-status-card">
                  <div className="faculty-card-top">
                    <div>
                      <h2 className="faculty-card-name">{fac.facultyName}</h2>
                      <p className="faculty-card-sub">
                        {fac.designation} • <code>{fac.facultyId}</code>
                      </p>
                    </div>
                    <span
                      className="status-badge-lg"
                      style={{
                        background: meta.bg,
                        color: meta.color,
                        borderColor: meta.border,
                      }}
                    >
                      <StatusIcon size={14} />
                      <span>{meta.label}</span>
                    </span>
                  </div>

                  <div className="faculty-card-details">
                    <div className="faculty-detail-line">
                      <span className="detail-key">Department</span>
                      <span className="detail-val">{fac.department}</span>
                    </div>
                    <div className="faculty-detail-line">
                      <span className="detail-key">Cabin</span>
                      <span className="detail-val">
                        <MapPin size={13} style={{ color: 'var(--blue-700)' }} />
                        {fac.cabinNumber} ({fac.building}, {fac.floor})
                      </span>
                    </div>
                    <div className="faculty-detail-line">
                      <span className="detail-key">Last Updated</span>
                      <span className="detail-val">
                        <Clock size={13} style={{ color: 'var(--ink-400)' }} />
                        {formatLastUpdated(fac.lastUpdated)}
                      </span>
                    </div>
                    {fac.expectedReturnTime && (
                      <div className="faculty-detail-line">
                        <span className="detail-key">Expected Return</span>
                        <span className="detail-val" style={{ color: meta.color, fontWeight: 700 }}>
                          {fac.expectedReturnTime}
                        </span>
                      </div>
                    )}
                    {fac.statusNote && (
                      <div className="faculty-status-note">“{fac.statusNote}”</div>
                    )}
                  </div>

                  <Link to={navTo} className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }}>
                    <Navigation size={15} />
                    <span>Navigate to Cabin</span>
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
