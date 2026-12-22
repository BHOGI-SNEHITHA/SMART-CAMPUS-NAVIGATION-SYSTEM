import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiV2 } from '../../api/client.js';

export default function AdminAcademicsPage() {
  const [tab, setTab] = useState('departments');
  const [data, setData] = useState({
    departments: [],
    academicYears: [],
    semesters: [],
    sections: [],
    subjects: [],
    classrooms: [],
    courses: [],
  });
  const [faculty, setFaculty] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [deptForm, setDeptForm] = useState({ code: '', name: '', building: '', hodName: '' });
  const [subForm, setSubForm] = useState({ code: '', name: '', department: '', yearOfStudy: '3', semester: '6' });
  const [roomForm, setRoomForm] = useState({ roomCode: '', name: '', building: '', floor: '1st Floor', capacity: '60', locationCode: '' });
  const [yearLabel, setYearLabel] = useState('');
  const [courseForm, setCourseForm] = useState({ facultyUserId: '', subject: '', department: '', yearOfStudy: '3', section: 'A', classLabel: '' });

  const load = useCallback(async () => {
    try {
      const [a, f] = await Promise.all([apiV2.getAcademics(), apiV2.getAdminFaculty()]);
      setData(a);
      setFaculty(f.faculty || []);
      if (a.departments?.length > 0 && !subForm.department) {
        setSubForm((p) => ({ ...p, department: a.departments[0].name }));
        setCourseForm((p) => ({ ...p, department: a.departments[0].name }));
      }
      if (f.faculty?.length > 0 && !courseForm.facultyUserId) {
        setCourseForm((p) => ({ ...p, facultyUserId: String(f.faculty[0].id) }));
      }
    } catch (err) {
      setError(err?.message || 'Unable to load academic data.');
    }
  }, [subForm.department, courseForm.facultyUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (fn, msg) => {
    setError('');
    setSuccess('');
    try {
      await fn();
      setSuccess(msg);
      await load();
    } catch (err) {
      setError(err?.message || 'Action failed.');
    }
  };

  return (
    <AdminLayout pageTitle="Department & Academic Management">
      <div className="module-stack">
        {error && <div className="alert-error"><AlertCircle size={18} /><span>{error}</span></div>}
        {success && <div className="alert-success"><CheckCircle2 size={18} /><span>{success}</span></div>}

        <div className="admin-tabs" style={{ flexWrap: 'wrap' }}>
          {[
            ['departments', `Departments (${data.departments.length})`],
            ['subjects', `Subjects (${data.subjects.length})`],
            ['classrooms', `Classrooms (${data.classrooms.length})`],
            ['assignments', `Faculty Assignments (${data.courses.length})`],
            ['years', `Years & Semesters`],
          ].map(([k, l]) => (
            <button key={k} type="button" className={`modal-tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'departments' && (
          <div className="module-stack">
            <section className="nav-panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiV2.createDepartment(deptForm);
                    setDeptForm({ code: '', name: '', building: '', hodName: '' });
                  }, 'Department added.');
                }}
                className="report-filters-grid"
              >
                <input className="nav-select" required placeholder="Code (e.g., AI)" value={deptForm.code} onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value }))} />
                <input className="nav-select" required placeholder="Department Name" value={deptForm.name} onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))} />
                <input className="nav-select" placeholder="Block / Building" value={deptForm.building} onChange={(e) => setDeptForm((p) => ({ ...p, building: e.target.value }))} />
                <input className="nav-select" placeholder="HoD Name" value={deptForm.hodName} onChange={(e) => setDeptForm((p) => ({ ...p, hodName: e.target.value }))} />
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Add Dept</button>
              </form>
            </section>
            <section className="admin-table-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead><tr><th>Code</th><th>Name</th><th>Building</th><th>HoD</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                  <tbody>
                    {data.departments.map((d) => (
                      <tr key={d.id}>
                        <td><code className="code-pill">{d.code}</code></td>
                        <td style={{ fontWeight: 600 }}>{d.name}</td>
                        <td>{d.building || '—'}</td>
                        <td>{d.hod_name || '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => runAction(() => apiV2.deleteDepartment(d.id), 'Department deleted.')}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'subjects' && (
          <div className="module-stack">
            <section className="nav-panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiV2.createSubject({ ...subForm, yearOfStudy: Number(subForm.yearOfStudy), semester: Number(subForm.semester) });
                    setSubForm((p) => ({ ...p, code: '', name: '' }));
                  }, 'Subject added.');
                }}
                className="report-filters-grid"
              >
                <input className="nav-select" required placeholder="Code (CS304)" value={subForm.code} onChange={(e) => setSubForm((p) => ({ ...p, code: e.target.value }))} />
                <input className="nav-select" required placeholder="Subject Name" value={subForm.name} onChange={(e) => setSubForm((p) => ({ ...p, name: e.target.value }))} />
                <select className="nav-select" value={subForm.department} onChange={(e) => setSubForm((p) => ({ ...p, department: e.target.value }))}>
                  {data.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
                <select className="nav-select" value={subForm.semester} onChange={(e) => setSubForm((p) => ({ ...p, semester: e.target.value, yearOfStudy: String(Math.ceil(Number(e.target.value) / 2)) }))}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
                </select>
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Add Subject</button>
              </form>
            </section>
            <section className="admin-table-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead><tr><th>Code</th><th>Subject</th><th>Department</th><th>Year / Sem</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                  <tbody>
                    {data.subjects.map((s) => (
                      <tr key={s.id}>
                        <td><code className="code-pill">{s.code}</code></td>
                        <td style={{ fontWeight: 600 }}>{s.name}</td>
                        <td>{s.department}</td>
                        <td>Y{s.year_of_study} • Sem {s.semester}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => runAction(() => apiV2.deleteSubject(s.id), 'Subject deleted.')}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'classrooms' && (
          <div className="module-stack">
            <section className="nav-panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiV2.createClassroom({ ...roomForm, capacity: Number(roomForm.capacity) });
                    setRoomForm({ roomCode: '', name: '', building: '', floor: '1st Floor', capacity: '60', locationCode: '' });
                  }, 'Classroom added.');
                }}
                className="report-filters-grid"
              >
                <input className="nav-select" required placeholder="Room Code (B-205)" value={roomForm.roomCode} onChange={(e) => setRoomForm((p) => ({ ...p, roomCode: e.target.value }))} />
                <input className="nav-select" required placeholder="Room Name" value={roomForm.name} onChange={(e) => setRoomForm((p) => ({ ...p, name: e.target.value }))} />
                <input className="nav-select" required placeholder="Building" value={roomForm.building} onChange={(e) => setRoomForm((p) => ({ ...p, building: e.target.value }))} />
                <input className="nav-select" placeholder="Location ID (AITAM-BLK-B)" value={roomForm.locationCode} onChange={(e) => setRoomForm((p) => ({ ...p, locationCode: e.target.value }))} />
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Add Room</button>
              </form>
            </section>
            <section className="admin-table-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead><tr><th>Room Code</th><th>Name</th><th>Building / Floor</th><th>Capacity</th><th>Map Code</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                  <tbody>
                    {data.classrooms.map((r) => (
                      <tr key={r.id}>
                        <td><code className="code-pill">{r.room_code}</code></td>
                        <td style={{ fontWeight: 600 }}>{r.name}</td>
                        <td>{r.building} • {r.floor}</td>
                        <td>{r.capacity}</td>
                        <td>{r.location_code || '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => runAction(() => apiV2.deleteClassroom(r.id), 'Room deleted.')}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'assignments' && (
          <div className="module-stack">
            <section className="nav-panel">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiV2.createCourseAssignment({
                      ...courseForm,
                      facultyUserId: Number(courseForm.facultyUserId),
                      yearOfStudy: Number(courseForm.yearOfStudy),
                    });
                    setCourseForm((p) => ({ ...p, subject: '', classLabel: '' }));
                  }, 'Faculty-subject assignment created.');
                }}
                className="report-filters-grid"
              >
                <select className="nav-select" value={courseForm.facultyUserId} onChange={(e) => setCourseForm((p) => ({ ...p, facultyUserId: e.target.value }))}>
                  {faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.faculty_id})</option>)}
                </select>
                <input className="nav-select" required placeholder="Subject Name" value={courseForm.subject} onChange={(e) => setCourseForm((p) => ({ ...p, subject: e.target.value }))} />
                <select className="nav-select" value={courseForm.department} onChange={(e) => setCourseForm((p) => ({ ...p, department: e.target.value }))}>
                  {data.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <select className="nav-select" value={courseForm.yearOfStudy} onChange={(e) => setCourseForm((p) => ({ ...p, yearOfStudy: e.target.value }))}>
                    {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Y{y}</option>)}
                  </select>
                  <select className="nav-select" value={courseForm.section} onChange={(e) => setCourseForm((p) => ({ ...p, section: e.target.value }))}>
                    {['A', 'B', 'C'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <input className="nav-select" placeholder="Class Label (CSE 3-A • B-201)" value={courseForm.classLabel} onChange={(e) => setCourseForm((p) => ({ ...p, classLabel: e.target.value }))} />
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Assign</button>
              </form>
            </section>
            <section className="admin-table-card">
              <div className="table-scroll">
                <table className="admin-table">
                  <thead><tr><th>Faculty</th><th>Subject</th><th>Department</th><th>Class</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
                  <tbody>
                    {data.courses.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.faculty_name}</strong><div><code className="code-pill">{c.faculty_id}</code></div></td>
                        <td style={{ fontWeight: 600 }}>{c.subject}</td>
                        <td>{c.department}</td>
                        <td>Y{c.year_of_study} Sec {c.section} • {c.class_label}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button type="button" className="map-ctrl-btn map-ctrl-danger" onClick={() => runAction(() => apiV2.deleteCourseAssignment(c.id), 'Assignment removed.')}><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'years' && (
          <div className="placeholder-grid">
            <section className="nav-panel">
              <h2 style={{ fontSize: '1rem', marginBottom: '0.8rem' }}>Academic Years</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiV2.createAcademicYear(yearLabel);
                    setYearLabel('');
                  }, 'Academic year added.');
                }}
                style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.9rem' }}
              >
                <input className="nav-select" required placeholder="e.g., 2027-28" value={yearLabel} onChange={(e) => setYearLabel(e.target.value)} />
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Add</button>
              </form>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {data.academicYears.map((y) => (
                  <span key={y.id} className={`badge ${y.is_current ? 'badge-teal' : 'badge-blue'}`}>
                    {y.label}{y.is_current ? ' (Current)' : ''}
                  </span>
                ))}
              </div>
            </section>
            <section className="nav-panel">
              <h2 style={{ fontSize: '1rem', marginBottom: '0.8rem' }}>Semesters &amp; Sections</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.85rem' }}>
                {data.semesters.map((s) => <span key={s.id} className="badge badge-blue">{s.label}</span>)}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {data.sections.map((s) => <span key={s.id} className="badge badge-teal">Section {s.name}</span>)}
              </div>
            </section>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
