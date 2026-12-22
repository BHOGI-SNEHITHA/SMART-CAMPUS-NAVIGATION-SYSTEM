import { useCallback, useEffect, useState } from 'react';
import {
  DoorOpen,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { FACULTY_NAV_ITEMS } from './FacultyDashboard.jsx';
import { api } from '../../api/client.js';
import {
  FACULTY_STATUS_OPTIONS,
  getFacultyStatusMeta,
  formatLastUpdated,
} from '../../utils/statusMeta.js';

export default function FacultyCabinAvailabilityPage() {
  const [faculty, setFaculty] = useState(null);
  const [autoOfflineOnLogout, setAutoOfflineOnLogout] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState('');
  const [expectedReturnTime, setExpectedReturnTime] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadMyStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getMyCabinStatus();
      setFaculty(data.faculty);
      setAutoOfflineOnLogout(Boolean(data.autoOfflineOnLogout));
      setExpectedReturnTime(data.faculty?.expectedReturnTime || '');
      setStatusNote(data.faculty?.statusNote || '');
    } catch (err) {
      setError(err?.message || 'Unable to load your cabin status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyStatus();
  }, [loadMyStatus]);

  const handleStatusUpdate = async (newStatus) => {
    setError('');
    setSuccess('');
    setUpdatingStatus(newStatus);
    try {
      const data = await api.updateMyCabinStatus({
        availabilityStatus: newStatus,
        expectedReturnTime: newStatus === 'available' ? '' : expectedReturnTime,
        statusNote,
      });
      setFaculty(data.faculty);
      if (newStatus === 'available') {
        setExpectedReturnTime('');
      }
      const meta = getFacultyStatusMeta(newStatus);
      setSuccess(`Status updated to "${meta.label}" and broadcast in real time to students.`);
    } catch (err) {
      setError(err?.message || 'Could not update your availability status.');
    } finally {
      setUpdatingStatus('');
    }
  };

  const currentMeta = getFacultyStatusMeta(faculty?.availabilityStatus);
  const CurrentIcon = currentMeta.icon;

  return (
    <DashboardLayout
      role="faculty"
      pageTitle="Faculty Cabin Activation"
      navItems={FACULTY_NAV_ITEMS}
    >
      <div className="module-stack">
        <section className="module-header-card">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
              <span className="badge badge-teal">Phase 3 Active</span>
              <span className="live-indicator">
                <Radio size={13} /> Real-Time Sync Enabled
              </span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.35rem, 2.3vw, 1.75rem)', color: 'var(--navy-900)' }}>
              Faculty Cabin Activation
            </h1>
            <p style={{ fontSize: '0.93rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
              Update your live availability status with one click. Changes are saved immediately
              in SQLite and pushed in real time to the Student &quot;Find Faculty&quot; screen.
            </p>
          </div>
        </section>

        {error && (
          <div className="alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert-success" role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        {loading ? (
          <div className="nav-loading-card">
            <div className="spinner" />
            <p style={{ color: 'var(--ink-500)' }}>Loading your cabin details...</p>
          </div>
        ) : faculty && (
          <div className="cabin-activation-grid">
            {/* Faculty Profile & Current Status Card */}
            <section className="nav-panel cabin-summary-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.25rem' }}>
                <div className="icon-box icon-box-lg icon-box-navy">
                  <DoorOpen size={26} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.2rem', color: 'var(--navy-900)' }}>
                    {faculty.facultyName}
                  </h2>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-500)' }}>
                    {faculty.designation} • ID: <strong>{faculty.facultyId}</strong>
                  </p>
                </div>
              </div>

              <div className="cabin-detail-rows">
                <div className="cabin-detail-row">
                  <span>Department</span>
                  <strong>{faculty.department}</strong>
                </div>
                <div className="cabin-detail-row">
                  <span>Cabin Number</span>
                  <strong>{faculty.cabinNumber}</strong>
                </div>
                <div className="cabin-detail-row">
                  <span>Building &amp; Floor</span>
                  <strong>
                    {faculty.building} • {faculty.floor}
                  </strong>
                </div>
                <div className="cabin-detail-row">
                  <span>Last Updated</span>
                  <strong>{formatLastUpdated(faculty.lastUpdated)}</strong>
                </div>
              </div>

              <div
                className="current-status-banner"
                style={{
                  background: currentMeta.bg,
                  borderColor: currentMeta.border,
                  color: currentMeta.color,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <CurrentIcon size={22} />
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.85 }}>
                      Current Availability Status
                    </div>
                    <div style={{ fontSize: '1.18rem', fontWeight: 800 }}>
                      {currentMeta.label}
                    </div>
                  </div>
                </div>
                {faculty.expectedReturnTime && (
                  <span
                    className="badge"
                    style={{ background: '#FFFFFF', color: currentMeta.color, border: `1px solid ${currentMeta.border}` }}
                  >
                    <Clock size={12} /> Returns: {faculty.expectedReturnTime}
                  </span>
                )}
              </div>

              <div className="info-note-strip">
                <ShieldCheck size={16} />
                <span>
                  {autoOfflineOnLogout
                    ? 'Institution rule active: Your status automatically switches to Not Available when you log out.'
                    : 'Your status persists across sessions until you update it manually.'}
                </span>
              </div>
            </section>

            {/* One-Click Status Controls */}
            <section className="nav-panel">
              <div className="nav-panel-head">
                <h2>
                  <Building2 size={17} />
                  One-Click Status Activation
                </h2>
              </div>

              <div className="form-row-2" style={{ marginBottom: '1.15rem' }}>
                <div className="form-group">
                  <label htmlFor="expected-return" className="form-label">
                    Expected Return Time (Optional)
                  </label>
                  <input
                    id="expected-return"
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '0.9rem' }}
                    placeholder="e.g., 2:30 PM"
                    value={expectedReturnTime}
                    onChange={(e) => setExpectedReturnTime(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="status-note" className="form-label">
                    Short Note for Students (Optional)
                  </label>
                  <input
                    id="status-note"
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '0.9rem' }}
                    placeholder="e.g., Project reviews open"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </div>
              </div>

              <div className="status-buttons-grid">
                {FACULTY_STATUS_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = faculty.availabilityStatus === opt.value;
                  const isBusy = updatingStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={Boolean(updatingStatus)}
                      onClick={() => handleStatusUpdate(opt.value)}
                      className={`status-option-btn ${isActive ? 'is-active' : ''}`}
                      style={{
                        borderColor: isActive ? opt.dot : undefined,
                        background: isActive ? opt.bg : undefined,
                      }}
                    >
                      <div className="status-option-top">
                        <span
                          className="status-option-icon"
                          style={{ background: opt.bg, color: opt.color }}
                        >
                          <Icon size={20} />
                        </span>
                        <span
                          className="status-color-dot"
                          style={{ background: opt.dot }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="status-option-title" style={{ color: opt.color }}>
                        {isBusy ? 'Updating...' : opt.label}
                      </div>
                      <div className="status-option-desc">{opt.description}</div>
                      {isActive && (
                        <span
                          className="badge"
                          style={{
                            marginTop: '0.45rem',
                            background: '#FFFFFF',
                            color: opt.color,
                            border: `1px solid ${opt.border}`,
                          }}
                        >
                          Active Now
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p style={{ fontSize: '0.8rem', color: 'var(--ink-500)', marginTop: '1rem' }}>
                Security note: You can only modify your own cabin status ({faculty.facultyId}).
              </p>
            </section>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
