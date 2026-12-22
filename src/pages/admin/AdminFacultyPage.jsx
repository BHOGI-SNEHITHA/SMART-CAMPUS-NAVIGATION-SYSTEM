import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiV2 } from '../../api/client.js';

const EMPTY = {
  id: null,
  facultyId: '',
  fullName: '',
  department: 'Computer Science and Engineering',
  designation: 'Assistant Professor',
  cabinNumber: '',
  building: 'Academic Block B',
  floor: '2nd Floor',
  password: '',
  isActive: true,
};

export default function AdminFacultyPage() {
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [fRes, aRes] = await Promise.all([apiV2.getAdminFaculty(), apiV2.getAcademics()]);
      setFaculty(fRes.faculty || []);
      setDepartments(aRes.departments || []);
    } catch (err) {
      setError(err?.message || 'Unable to load faculty.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!form.id && form.password.length < 6) {
      setError('Please enter a login password of at least 6 characters for this faculty member.');
      return;
    }
    if (form.id && form.password && form.password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    try {
      const normalizedId = form.facultyId.trim().toUpperCase();
      if (form.id) {
        await apiV2.updateAdminFaculty(form.id, {
          ...form,
          password: form.password || undefined,
        });
        setSuccess(
          form.password
            ? `Updated faculty ${normalizedId} and saved new password to database.`
            : `Updated faculty ${normalizedId} in database.`
        );
      } else {
        await apiV2.createAdminFaculty({
          ...form,
          facultyId: normalizedId,
        });
        setSuccess(
          `Faculty account "${normalizedId}" created and saved in database. They can now sign in at Faculty Login.`
        );
      }
      setModalOpen(false);
      setShowPassword(false);
      await load();
    } catch (err) {
      setError(err?.message || 'Save failed.');
    }
  };

  const handleDeactivate = async (fac) => {
    if (!window.confirm(`Deactivate "${fac.full_name}" (${fac.faculty_id})?`)) return;
    try {
      await apiV2.deactivateAdminFaculty(fac.id);
      setSuccess(`Deactivated ${fac.faculty_id}.`);
      await load();
    } catch (err) {
      setError(err?.message || 'Deactivation failed.');
    }
  };

  return (
    <AdminLayout
      pageTitle="Faculty Management"
      headerActions={
        <button type="button" className="btn btn-primary btn-sm" onClick={() => { setError(''); setShowPassword(false); setForm(EMPTY); setModalOpen(true); }}>
          <Plus size={15} /> Add Faculty
        </button>
      }
    >
      <div className="module-stack">
        {error && <div className="alert-error"><AlertCircle size={18} /><span>{error}</span></div>}
        {success && <div className="alert-success"><CheckCircle2 size={18} /><span>{success}</span></div>}

        <section className="admin-table-card">
          {loading ? (
            <div className="nav-loading-card"><div className="spinner" /></div>
          ) : (
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr><th>Faculty ID</th><th>Name &amp; Designation</th><th>Department</th><th>Cabin</th><th>Assigned Subjects</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
                </thead>
                <tbody>
                  {faculty.map((f) => (
                    <tr key={f.id}>
                      <td><code className="code-pill">{f.faculty_id}</code></td>
                      <td><strong>{f.full_name}</strong><div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>{f.designation}</div></td>
                      <td style={{ fontSize: '0.84rem' }}>{f.department}</td>
                      <td>{f.cabin_number}<div style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>{f.building}</div></td>
                      <td style={{ fontSize: '0.78rem' }}>{(f.assignedCourses || []).map((c) => c.subject).join(', ') || 'None yet'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="map-ctrl-btn"
                            onClick={() => {
                              setError('');
                              setShowPassword(false);
                              setForm({
                                id: f.id,
                                facultyId: f.faculty_id,
                                fullName: f.full_name,
                                department: f.department,
                                designation: f.designation,
                                cabinNumber: f.cabin_number,
                                building: f.building,
                                floor: f.floor,
                                password: '',
                                isActive: Boolean(f.is_active),
                              });
                              setModalOpen(true);
                            }}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => handleDeactivate(f)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>{form.id ? `Edit Faculty: ${form.facultyId}` : 'Add New Faculty Member'}</h2>
              <button type="button" className="map-ctrl-btn" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSave} className="form-stack">
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Faculty ID *</label>
                    <input className="form-input" style={{ paddingLeft: '0.85rem' }} required disabled={Boolean(form.id)} value={form.facultyId} onChange={(e) => setForm((p) => ({ ...p, facultyId: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" style={{ paddingLeft: '0.85rem' }} required value={form.fullName} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Department *</label>
                  <select className="nav-select" value={form.department} onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}>
                    {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                  </select>
                </div>
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Designation</label>
                    <input className="form-input" style={{ paddingLeft: '0.85rem' }} value={form.designation} onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Cabin Number</label>
                    <input className="form-input" style={{ paddingLeft: '0.85rem' }} required value={form.cabinNumber} onChange={(e) => setForm((p) => ({ ...p, cabinNumber: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Building</label>
                  <input className="form-input" style={{ paddingLeft: '0.85rem' }} value={form.building} onChange={(e) => setForm((p) => ({ ...p, building: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    {form.id ? 'Reset Login Password (optional)' : 'Login Password * (min 6 chars)'}
                  </label>
                  <div className="input-wrapper">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-input has-trailing"
                      style={{ paddingLeft: '0.85rem' }}
                      required={!form.id}
                      minLength={form.id && !form.password ? undefined : 6}
                      placeholder={form.id ? 'Leave blank to keep existing password' : 'Enter faculty login password'}
                      value={form.password}
                      onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
                {form.id && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} />
                    Account Active
                  </label>
                )}
                <button type="submit" className="btn btn-primary">{form.id ? 'Save Changes' : 'Create Faculty Account'}</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
