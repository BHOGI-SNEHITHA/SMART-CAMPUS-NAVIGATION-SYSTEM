import { useEffect, useState } from 'react';
import { Settings, CheckCircle2, AlertCircle } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiV2 } from '../../api/client.js';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    institution_name: 'Aditya Institute of Technology and Management (AITAM)',
    faculty_logout_set_offline: 'false',
    active_academic_year: '2026-27',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiV2
      .getAdminSettings()
      .then((res) => {
        setSettings((prev) => ({ ...prev, ...(res.settings || {}) }));
      })
      .catch((err) => setError(err?.message || 'Unable to load settings.'));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await apiV2.saveAdminSettings(settings);
      setSuccess('Institution settings saved and active immediately.');
    } catch (err) {
      setError(err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout pageTitle="System Settings">
      <div className="module-stack">
        {error && <div className="alert-error"><AlertCircle size={18} /><span>{error}</span></div>}
        {success && <div className="alert-success"><CheckCircle2 size={18} /><span>{success}</span></div>}

        <section className="nav-panel" style={{ maxWidth: 680 }}>
          <div className="nav-panel-head">
            <h2><Settings size={17} /> Institution Rules</h2>
          </div>
          <form onSubmit={handleSave} className="form-stack">
            <div className="form-group">
              <label className="form-label">Institution Name</label>
              <input
                className="form-input"
                style={{ paddingLeft: '0.9rem' }}
                value={settings.institution_name}
                onChange={(e) => setSettings((p) => ({ ...p, institution_name: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Active Academic Year</label>
              <input
                className="form-input"
                style={{ paddingLeft: '0.9rem' }}
                value={settings.active_academic_year}
                onChange={(e) => setSettings((p) => ({ ...p, active_academic_year: e.target.value }))}
              />
            </div>

            <label className="consent-checkbox-box" style={{ margin: '0.35rem 0' }}>
              <input
                type="checkbox"
                checked={settings.faculty_logout_set_offline === 'true'}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    faculty_logout_set_offline: e.target.checked ? 'true' : 'false',
                  }))
                }
              />
              <span>
                <strong>Auto-Set Faculty &quot;Not Available&quot; on Logout:</strong> Automatically
                updates a faculty member&apos;s cabin status to <em>Not Available</em> (Red) and
                broadcasts over SSE when they log out.
              </span>
            </label>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </section>
      </div>
    </AdminLayout>
  );
}
