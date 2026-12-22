import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  DoorOpen,
  BadgeCheck,
  Building2,
  MapPin,
  ArrowRight,
  Map,
  Clock,
  Radio,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import AitamLogo from '../../components/AitamLogo.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../api/client.js';
import { getFacultyStatusMeta, formatLastUpdated } from '../../utils/statusMeta.js';

export const FACULTY_NAV_ITEMS = [
  { label: 'College Navigation', to: '/faculty/navigation', icon: Compass },
  { label: 'Faculty Cabin Activation', to: '/faculty/cabin-availability', icon: DoorOpen },
];

export default function FacultyDashboard() {
  const { user } = useAuth();
  const [cabin, setCabin] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .getMyCabinStatus()
      .then((data) => {
        if (active && data?.faculty) setCabin(data.faculty);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const profile = user?.profile;
  const currentStatus = cabin?.availabilityStatus || profile?.availabilityStatus || 'not_available';
  const meta = getFacultyStatusMeta(currentStatus);
  const StatusIcon = meta.icon;
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <DashboardLayout
      role="faculty"
      pageTitle="Faculty Dashboard"
      navItems={FACULTY_NAV_ITEMS}
    >
      <div className="pro-dashboard">
        {/* Executive Welcome Header */}
        <section className="pro-hero-card">
          <div className="pro-hero-left">
            <AitamLogo size={64} variant="dark" />
            <div>
              <div className="pro-hero-badges">
                <span className="pro-pill">Faculty Portal</span>
                <span
                  className="pro-pill"
                  style={{
                    background: meta.bg,
                    color: meta.color,
                    borderColor: meta.border,
                  }}
                >
                  <StatusIcon size={12} /> {meta.label}
                </span>
                <span className="pro-pill">{todayLabel}</span>
              </div>
              <h1 className="pro-hero-title">Welcome, {user?.fullName}</h1>
              <p className="pro-hero-sub">
                {profile?.designation || 'Faculty Member'} • {user?.department}
              </p>
            </div>
          </div>

          <div className="pro-hero-actions">
            <Link to="/faculty/cabin-availability" className="btn btn-light btn-sm">
              <DoorOpen size={16} />
              <span>Update Cabin Status</span>
            </Link>
            <a href="/blueprint.html" className="btn btn-outline-light btn-sm">
              <Map size={16} />
              <span>Full Blueprint</span>
            </a>
          </div>
        </section>

        {/* Clean 4-Metric KPI Row */}
        <section className="pro-kpi-grid" aria-label="Faculty overview metrics">
          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-navy">
              <BadgeCheck size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Faculty ID</span>
              <strong className="pro-kpi-value">{user?.externalId}</strong>
            </div>
          </div>

          <div className="pro-kpi-card">
            <div className="pro-kpi-icon pro-kpi-blue">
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
              <MapPin size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Assigned Cabin</span>
              <strong className="pro-kpi-value">
                {cabin?.cabinNumber || profile?.cabinNumber || 'Not assigned'}
              </strong>
            </div>
          </div>

          <div className="pro-kpi-card">
            <div
              className="pro-kpi-icon"
              style={{ background: meta.bg, color: meta.color }}
            >
              <StatusIcon size={20} />
            </div>
            <div>
              <span className="pro-kpi-label">Cabin Status</span>
              <strong className="pro-kpi-value" style={{ color: meta.color }}>
                {meta.label}
              </strong>
            </div>
          </div>
        </section>

        {/* Primary Workspace Cards */}
        <section>
          <div className="pro-section-head">
            <div>
              <h2>Faculty Workspaces</h2>
              <p>Broadcast your live cabin status and navigate campus buildings seamlessly.</p>
            </div>
          </div>

          <div className="pro-workspace-grid">
            <Link to="/faculty/cabin-availability" className="pro-workspace-card">
              <div className="pro-workspace-top">
                <div
                  className="pro-workspace-icon"
                  style={{ background: meta.bg, color: meta.color }}
                >
                  <DoorOpen size={24} />
                </div>
                <span className="badge badge-teal">
                  <Radio size={12} /> Live Sync
                </span>
              </div>
              <h3>Faculty Cabin Activation</h3>
              <p>
                Set your availability in one click — Available, In Class, Temporarily Away, or
                Not Available. Persists across sessions and updates students instantly.
              </p>
              <span className="pro-workspace-cta">
                Manage Status <ArrowRight size={16} />
              </span>
            </Link>

            <Link to="/faculty/navigation" className="pro-workspace-card">
              <div className="pro-workspace-top">
                <div className="pro-workspace-icon">
                  <Compass size={24} />
                </div>
                <span className="badge badge-teal">QR + Blueprint</span>
              </div>
              <h3>College Navigation</h3>
              <p>
                Search academic blocks, laboratories, libraries, seminar halls, and administrative
                offices with interactive blueprint routing across AITAM Tekkali.
              </p>
              <span className="pro-workspace-cta">
                Open Campus Map <ArrowRight size={16} />
              </span>
            </Link>
          </div>
        </section>

        {/* Last Updated Strip */}
        {cabin && (
          <section className="pro-live-card" style={{ padding: '1rem 1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.88rem', color: 'var(--ink-700)' }}>
                <Clock size={16} style={{ color: 'var(--blue-700)' }} />
                <span>
                  Last status update: <strong>{formatLastUpdated(cabin.lastUpdated)}</strong>
                  {cabin.expectedReturnTime ? ` • Expected Return: ${cabin.expectedReturnTime}` : ''}
                </span>
              </div>
              <Link to="/faculty/cabin-availability" className="btn btn-primary btn-sm">
                Change Status
              </Link>
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
