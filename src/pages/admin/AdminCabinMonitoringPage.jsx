import { useCallback, useEffect, useState } from 'react';
import { Radio, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { api, apiV2, subscribeFacultyStatus } from '../../api/client.js';
import { getFacultyStatusMeta, formatLastUpdated } from '../../utils/statusMeta.js';

export default function AdminCabinMonitoringPage() {
  const [faculty, setFaculty] = useState([]);
  const [live, setLive] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.getFacultyDirectory();
      setFaculty(res.faculty || []);
    } catch (err) {
      setError(err?.message || 'Unable to load faculty monitoring feed.');
    }
  }, []);

  useEffect(() => {
    load();
    return subscribeFacultyStatus(
      (updated) => {
        setFaculty((prev) => {
          const exists = prev.some((f) => f.userId === updated.userId);
          if (!exists) return [...prev, updated];
          return prev.map((f) => (f.userId === updated.userId ? updated : f));
        });
      },
      (connected) => setLive(connected)
    );
  }, [load]);

  const handleOverride = async (fac, targetStatus) => {
    const reason = window.prompt(
      `Authorized Admin Override for ${fac.facultyName} (${fac.facultyId}) → "${targetStatus}".\nEnter mandatory audit reason:`
    );
    if (!reason || reason.trim().length < 5) return;
    setError('');
    setSuccess('');
    try {
      const res = await apiV2.overrideFacultyCabinStatus(fac.userId, {
        availabilityStatus: targetStatus,
        reason: reason.trim(),
      });
      setSuccess(res.message);
    } catch (err) {
      setError(err?.message || 'Override failed.');
    }
  };

  return (
    <AdminLayout
      pageTitle="Faculty Cabin Monitoring"
      headerActions={
        <span className={`live-indicator ${live ? 'is-live' : ''}`}>
          <Radio size={13} /> {live ? 'Live SSE Stream' : 'Reconnecting...'}
        </span>
      }
    >
      <div className="module-stack">
        <div className="info-note-strip">
          <ShieldAlert size={16} />
          <span>
            Admins monitor faculty availability in real time. Status changes require an explicit
            administrative reason and are permanently logged in the audit trail.
          </span>
        </div>

        {error && <div className="alert-error"><AlertCircle size={18} /><span>{error}</span></div>}
        {success && <div className="alert-success"><CheckCircle2 size={18} /><span>{success}</span></div>}

        <section className="admin-table-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr><th>Faculty Name</th><th>Faculty ID</th><th>Department</th><th>Cabin</th><th>Current Status</th><th>Last Updated</th><th style={{ textAlign: 'right' }}>Admin Override</th></tr>
              </thead>
              <tbody>
                {faculty.map((fac) => {
                  const meta = getFacultyStatusMeta(fac.availabilityStatus);
                  return (
                    <tr key={fac.facultyId}>
                      <td style={{ fontWeight: 600 }}>{fac.facultyName}</td>
                      <td><code className="code-pill">{fac.facultyId}</code></td>
                      <td>{fac.department}</td>
                      <td>{fac.cabinNumber}</td>
                      <td>
                        <span className="status-badge-lg" style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}>
                          {meta.label}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>{formatLastUpdated(fac.lastUpdated)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <select
                          className="nav-select"
                          style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) handleOverride(fac, e.target.value);
                            e.target.value = '';
                          }}
                        >
                          <option value="">Change with reason...</option>
                          <option value="available">Set Available</option>
                          <option value="in_class">Set In Class</option>
                          <option value="temporarily_away">Set Temporarily Away</option>
                          <option value="not_available">Set Not Available</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
