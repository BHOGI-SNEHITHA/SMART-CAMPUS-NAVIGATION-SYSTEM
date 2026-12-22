import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Briefcase,
  Building2,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  UserPlus,
  Database,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import AitamLogo from '../../components/AitamLogo.jsx';
import { apiV2 } from '../../api/client.js';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiV2
      .getAdminAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const k = data?.kpis;
  const c = data?.charts;
  const totalCabin = (c?.facultyCabinStatus || []).reduce((acc, x) => acc + x.count, 0);

  return (
    <AdminLayout pageTitle="Admin Dashboard — Campus Analytics">
      <div className="pro-dashboard">
        <section className="pro-hero-card">
          <div className="pro-hero-left">
            <AitamLogo size={64} variant="dark" />
            <div>
              <div className="pro-hero-badges">
                <span className="pro-pill">Admin Console</span>
                <span className="pro-pill pro-pill-live">SQLite Connected</span>
              </div>
              <h1 className="pro-hero-title">AITAM Smart Campus Administration</h1>
              <p className="pro-hero-sub">
                Manage student &amp; faculty accounts, campus QR blueprint, and real-time database
                backups from one console.
              </p>
            </div>
          </div>
          <div className="pro-hero-actions">
            <Link to="/admin/students" className="btn btn-light btn-sm">
              <UserPlus size={16} />
              <span>Add Student</span>
            </Link>
            <Link to="/admin/faculty" className="btn btn-outline-light btn-sm">
              <Briefcase size={16} />
              <span>Add Faculty</span>
            </Link>
            <Link to="/admin/database" className="btn btn-outline-light btn-sm">
              <Database size={16} />
              <span>Database</span>
            </Link>
          </div>
        </section>

        {error && (
          <div className="alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="nav-loading-card">
            <div className="spinner" />
          </div>
        ) : k && (
          <>
            {/* Real-DB KPI Tiles */}
            <section className="admin-kpi-grid">
              <div className="stat-tile">
                <div className="icon-box"><GraduationCap size={20} /></div>
                <div>
                  <div className="stat-tile-label">Total Students</div>
                  <div className="stat-tile-value">{k.totalStudents}</div>
                </div>
              </div>
              <div className="stat-tile">
                <div className="icon-box icon-box-navy"><Briefcase size={20} /></div>
                <div>
                  <div className="stat-tile-label">Total Faculty</div>
                  <div className="stat-tile-value">{k.totalFaculty}</div>
                </div>
              </div>
              <div className="stat-tile">
                <div className="icon-box"><Building2 size={20} /></div>
                <div>
                  <div className="stat-tile-label">Departments</div>
                  <div className="stat-tile-value">{k.totalDepartments}</div>
                </div>
              </div>
              <div className="stat-tile">
                <div className="icon-box"><MapPin size={20} /></div>
                <div>
                  <div className="stat-tile-label">Campus Locations</div>
                  <div className="stat-tile-value">{k.totalCampusLocations}</div>
                </div>
              </div>
              <div className="stat-tile">
                <div className="icon-box" style={{ background: '#DCFCE7', color: '#15803D' }}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="stat-tile-label">Faculty Available Now</div>
                  <div className="stat-tile-value" style={{ color: '#15803D' }}>{k.facultyAvailableNow}</div>
                </div>
              </div>
              <div className="stat-tile">
                <div className="icon-box" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
                  <XCircle size={20} />
                </div>
                <div>
                  <div className="stat-tile-label">Not Available Now</div>
                  <div className="stat-tile-value" style={{ color: '#B91C1C' }}>{k.facultyNotAvailableNow}</div>
                </div>
              </div>
            </section>

            {/* Quick Admin Module Links */}
            <section className="cards-grid-3">
              <Link to="/admin/students" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Student Management</h3>
                <p>Add, edit, deactivate, or bulk-import students via Excel/CSV.</p>
              </Link>
              <Link to="/admin/faculty" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Faculty Management</h3>
                <p>Manage faculty profiles, cabin numbers, subjects, and status.</p>
              </Link>
              <Link to="/admin/academics" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Departments &amp; Academics</h3>
                <p>Departments, academic years, subjects, rooms, and class assignments.</p>
              </Link>
              <Link to="/admin/navigation" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Campus Locations &amp; QR</h3>
                <p>Manage map nodes, pathways, PNG/SVG/PDF QR codes, and print sheet.</p>
              </Link>
              <Link to="/admin/cabin-monitoring" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Faculty Cabin Monitoring</h3>
                <p>Real-time SSE dashboard with audited administrative overrides.</p>
              </Link>
              <Link to="/admin/database" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>Database Viewer &amp; Backups</h3>
                <p>Browse SQLite tables, inspect schemas, export CSV/JSON, and download backups.</p>
              </Link>
              <Link to="/admin/settings" className="info-card" style={{ gap: '0.4rem' }}>
                <h3>System Settings</h3>
                <p>Configure institution name, active academic year, and cabin logout rule.</p>
              </Link>
            </section>

            {/* Real-Database Cabin Availability Chart */}
            <section className="nav-panel">
              <div className="nav-panel-head">
                <h2>Faculty Cabin Availability Statistics</h2>
              </div>
              <div className="chart-bars-list">
                {(c.facultyCabinStatus || []).map((item) => {
                  const pct = totalCabin > 0 ? Math.round((item.count / totalCabin) * 100) : 0;
                  return (
                    <div key={item.label} className="chart-bar-row">
                      <div className="chart-bar-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                          <span className="status-color-dot" style={{ background: item.color }} />
                          {item.label}
                        </span>
                        <strong>{item.count} ({pct}%)</strong>
                      </div>
                      <div className="progress-track" style={{ height: 10 }}>
                        <div className="progress-fill" style={{ width: `${pct}%`, background: item.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
