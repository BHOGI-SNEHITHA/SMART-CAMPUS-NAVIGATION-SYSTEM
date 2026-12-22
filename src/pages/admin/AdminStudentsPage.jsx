import { useCallback, useEffect, useState } from 'react';
import { Plus, Upload, Edit3, Trash2, Search, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiV2 } from '../../api/client.js';

const EMPTY = {
  id: null,
  studentId: '',
  fullName: '',
  department: 'Computer Science and Engineering',
  yearOfStudy: '3',
  section: 'A',
  password: '',
  isActive: true,
};

export default function AdminStudentsPage() {
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [q, setQ] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, aRes] = await Promise.all([
        apiV2.getAdminStudents({ q, department: deptFilter }),
        apiV2.getAcademics(),
      ]);
      setStudents(sRes.students || []);
      setDepartments(aRes.departments || []);
    } catch (err) {
      setError(err?.message || 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  }, [q, deptFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!form.id && form.password.length < 6) {
      setError('Please enter a login password of at least 6 characters for this student.');
      return;
    }
    if (form.id && form.password && form.password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    try {
      const normalizedId = form.studentId.trim().toUpperCase();
      if (form.id) {
        await apiV2.updateAdminStudent(form.id, {
          fullName: form.fullName,
          department: form.department,
          yearOfStudy: Number(form.yearOfStudy),
          section: form.section,
          isActive: form.isActive,
          password: form.password || undefined,
        });
        setSuccess(
          form.password
            ? `Updated student ${normalizedId} and saved new password to database.`
            : `Updated student ${normalizedId} in database.`
        );
      } else {
        await apiV2.createAdminStudent({
          studentId: normalizedId,
          fullName: form.fullName,
          department: form.department,
          yearOfStudy: Number(form.yearOfStudy),
          section: form.section,
          password: form.password,
        });
        setSuccess(
          `Student account "${normalizedId}" created and saved in database. They can now sign in at Student Login.`
        );
      }
      setModalOpen(false);
      setShowPassword(false);
      await load();
    } catch (err) {
      setError(err?.message || 'Save failed.');
    }
  };

  const handleDeactivate = async (stu) => {
    if (!window.confirm(`Deactivate student account "${stu.full_name}" (${stu.student_id})?`)) return;
    try {
      await apiV2.deactivateAdminStudent(stu.id);
      setSuccess(`Deactivated ${stu.student_id}.`);
      await load();
    } catch (err) {
      setError(err?.message || 'Deactivation failed.');
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      setError('');
      setSuccess('');
      try {
        const res = await apiV2.importAdminStudents(reader.result);
        setSuccess(
          `Import complete: ${res.imported} imported, ${res.skipped} skipped (total ${res.total}).`
        );
        await load();
      } catch (err) {
        setError(err?.message || 'Import failed.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <AdminLayout
      pageTitle="Student Management"
      headerActions={
        <>
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> Import Excel/CSV
            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={handleImportFile} />
          </label>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setError(''); setShowPassword(false); setForm(EMPTY); setModalOpen(true); }}>
            <Plus size={15} /> Add Student
          </button>
        </>
      }
    >
      <div className="module-stack">
        {error && <div className="alert-error"><AlertCircle size={18} /><span>{error}</span></div>}
        {success && <div className="alert-success"><CheckCircle2 size={18} /><span>{success}</span></div>}

        <section className="admin-table-card">
          <div className="admin-table-toolbar">
            <div className="input-wrapper" style={{ flex: 1, minWidth: 220 }}>
              <span className="input-icon"><Search size={15} /></span>
              <input className="form-input" placeholder="Search Student ID or name..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className="nav-select" style={{ width: 'auto', minWidth: 210 }} value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
              <option value="all">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </select>
          </div>

          {loading ? (
            <div className="nav-loading-card"><div className="spinner" /></div>
          ) : (
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr><th>Student ID</th><th>Name</th><th>Department</th><th>Class</th><th>Account</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td><code className="code-pill">{s.student_id}</code></td>
                      <td><strong>{s.full_name}</strong></td>
                      <td style={{ fontSize: '0.84rem' }}>{s.department}</td>
                      <td>Year {s.year_of_study} - {s.section}</td>
                      <td><span className={`badge ${s.is_active ? 'badge-teal' : 'status-pill-red'}`}>{s.is_active ? 'Active' : 'Inactive'}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="map-ctrl-btn"
                            onClick={() => {
                              setError('');
                              setShowPassword(false);
                              setForm({
                                id: s.id,
                                studentId: s.student_id,
                                fullName: s.full_name,
                                department: s.department,
                                yearOfStudy: String(s.year_of_study),
                                section: s.section,
                                password: '',
                                isActive: Boolean(s.is_active),
                              });
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${s.student_id}`}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => handleDeactivate(s)} aria-label={`Deactivate ${s.student_id}`}>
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

        <p style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
          CSV/Excel import columns supported: <code>student_id</code>, <code>full_name</code>, <code>department</code>, <code>email</code>, <code>year</code>, <code>semester</code>, <code>section</code>, <code>password</code>. Duplicate IDs are skipped automatically.
        </p>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2>{form.id ? `Edit Student: ${form.studentId}` : 'Add New Student'}</h2>
              <button type="button" className="map-ctrl-btn" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSave} className="form-stack">
                <div className="form-row-2">
                  <div className="form-group">
                    <label className="form-label">Student ID *</label>
                    <input className="form-input" style={{ paddingLeft: '0.85rem' }} required disabled={Boolean(form.id)} value={form.studentId} onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))} />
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
                    <label className="form-label">Year</label>
                    <select className="nav-select" value={form.yearOfStudy} onChange={(e) => setForm((p) => ({ ...p, yearOfStudy: e.target.value }))}>
                      {[1, 2, 3, 4].map((n) => <option key={n} value={n}>Year {n}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section</label>
                    <select className="nav-select" value={form.section} onChange={(e) => setForm((p) => ({ ...p, section: e.target.value }))}>
                      {['A', 'B', 'C'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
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
                      placeholder={form.id ? 'Leave blank to keep existing password' : 'Enter student login password'}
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
                <button type="submit" className="btn btn-primary">{form.id ? 'Save Changes' : 'Create Student Account'}</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
