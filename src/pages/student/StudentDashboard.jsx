import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  DoorOpen,
  GraduationCap,
  Building2,
  BookOpen,
  ArrowRight,
  Map,
  Radio,
  Users,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import AitamLogo from '../../components/AitamLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api, subscribeFacultyStatus } from '../../api/client.js';
import { getFacultyStatusMeta, formatLastUpdated } from '../../utils/statusMeta.js';

export const STUDENT_NAV_ITEMS = [
  { label: 'College Navigation', to: '/student/navigation', icon: Compass },
  { label: 'Find Faculty', to: '/student/cabin-status', icon: DoorOpen },
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const [facultyList, setFacultyList] = useState([]);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getFacultyDirectory()
      .then((data) => {
        if (active && Array.isArray(data?.faculty)) {
          setFacultyList(data.faculty);
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeFacultyStatus(
      (updated) => {
        setFacultyList((prev) => {
          const exists = prev.some((f) => f.userId === updated.userId);
          if (!exists) return [...prev, updated];
          return prev.map((f) => (f.userId === updated.userId ? updated : f));
        });
      },
      (connected) => setLiveConnected(connected)
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const availableCount = useMemo(
    () => facultyList.filter((f) => f.availabilityStatus === 'available').length,
    [facultyList]
  );

  const profile = user?.profile;
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <DashboardLayout
      role="student"
      pageTitle="Student Dashboard"
      navItems={STUDENT_NAV_ITEMS}
    >
      <div className="pro-dashboard">
        {/* Executive Welcome Header */}
        <section className="pro-hero-card">
          <div className="pro-hero-left">
            <AitamLogo size={64} variant="dark" />
            <div>
              <div className="pro-hero-badges">
                <span className="pro-pill">Student Portal</span>
                <span className={`pro-pill ${liveConnected ? 'pro-pill-live' : ''}`}>
                  <Radio size={12} /> {liveConnected ? 'Live Sync Active' : 'Connecting...'}
                </span>
                <span className="pro-pill">{todayLabel}</span>
              </div>
              <h1 className="pro-hero-title">Welcome back, {user?.fullName}</h1>
              <p className="pro-hero-sub">
                Aditya Institute of Technology and Management • {user?.department}
              </p>
            </div>
          </div>

          <div className="pro-hero-actions">
            <Link to="/student/navigation" className="btn btn-light btn-sm">
              <Compass size={16} />
              <span>Navigate Campus</span>
            </Link>
            <a href="/blueprint.html" className="btn btn-outline-light btn-sm">
              <Map size={16} />
              <span>Full Blueprint</span>
            </a>
          </div>
        </section>

        {/* Clean 4-Metric KPI Row */}
        <section className="pro-kpi-grid" aria-label="Student overview metrics">
          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-blue">
              <GraduationCap size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Student ID</span>
              <strong className="pro-kpi-value">{profile?.rollNumber || user?.externalId}</strong>
            </div>
          </div>

          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-navy">
              <Building2 size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Department</span>
              <strong className="pro-kpi-value pro-kpi-truncate" title={user?.department}>
                {user?.department}
              </strong>
            </div>
          </div>

          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-slate">
              <BookOpen size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Class</span>
              <strong className="pro-kpi-value">
                {profile ? `Year ${profile.yearOfStudy} • Sec ${profile.section}` : 'Active Student'}
              </strong>
            </div>
          </div>

          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-green">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Faculty Available</span>
              <strong className="pro-kpi-value" style={{ color: '#15803D' }}>
                {availableCount} / {facultyList.length}
              </strong>
            </div>
          </div>
        </section>

        {/* Primary Workspace Cards */}
        <section>
          <div className="pro-section-head">
            <div>
              <h2>Campus Workspaces</h2>
              <p>Quick access to navigation routes and live faculty cabin tracking.</p>
            </div>
          </div>

          <div className="pro-workspace-grid">
            <Link to="/student/navigation" className="pro-workspace-card">
              <div className="pro-workspace-top">
                <div className="pro-workspace-icon">
                  <Compass size={24} />
                </div>
                <span className="badge badge-teal">QR + Blueprint</span>
              </div>
              <h3>College Navigation</h3>
              <p>
                Explore all 19 AITAM blocks, labs, canteen, library, and facilities on the
                interactive Leaflet blueprint map with step-by-step walking routes.
              </p>
              <span className="pro-workspace-cta">
                Open Campus Map <ArrowRight size={16} />
              </span>
            </Link>

            <Link to="/student/cabin-status" className="pro-workspace-card">
              <div className="pro-workspace-top">
                <div className="pro-workspace-icon pro-workspace-icon-green">
                  <DoorOpen size={24} />
                </div>
                <span className="badge badge-teal">Real-Time SSE</span>
              </div>
              <h3>Find Faculty</h3>
              <p>
                Check live availability status (Available, In Class, Temporarily Away, Not
                Available), filter by department, and route straight to any cabin.
              </p>
              <span className="pro-workspace-cta">
                View Faculty Status <ArrowRight size={16} />
              </span>
            </Link>
          </div>
        </section>

        {/* Live Faculty Availability Snapshot */}
        <section className="pro-live-card">
          <div className="pro-live-head">
            <div>
              <h2>
                <Users size={18} /> Live Faculty Availability
              </h2>
              <p>Real-time status synced directly from the Faculty Portal.</p>
            </div>
            <Link to="/student/cabin-status" className="btn btn-secondary btn-sm">
              View All ({facultyList.length})
            </Link>
          </div>

          {facultyList.length === 0 ? (
            <div className="pro-live-empty">
              No faculty accounts have been added by the administrator yet.
            </div>
          ) : (
            <div className="pro-live-list">
              {facultyList.slice(0, 6).map((fac) => {
                const meta = getFacultyStatusMeta(fac.availabilityStatus);
                return (
                  <div key={fac.facultyId} className="pro-live-row">
                    <div className="pro-live-info">
                      <span
                        className="status-color-dot"
                        style={{ background: meta.dot }}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="pro-live-name">{fac.facultyName}</div>
                        <div className="pro-live-meta">
                          {fac.department} • Cabin {fac.cabinNumber}
                        </div>
                      </div>
                    </div>

                    <div className="pro-live-right">
                      <span
                        className="status-badge-lg"
                        style={{
                          background: meta.bg,
                          color: meta.color,
                          borderColor: meta.border,
                        }}
                      >
                        {meta.label}
                      </span>
                      <span className="pro-live-time">
                        <Clock size={12} /> {formatLastUpdated(fac.lastUpdated)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
