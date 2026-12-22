import QRCode from 'qrcode';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { db, firebaseConfig } from '../lib/firebase.js';
import { hashPasswordBrowser, verifyPasswordBrowser } from '../lib/crypto.js';

const SESSION_KEY = 'aitam_fb_session_v1';

function normId(val) {
  return String(val || '').trim().toUpperCase();
}

function saveSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ user, savedAt: Date.now() }));
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user || null;
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function fail(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function mapStudentUser(d) {
  return {
    id: d.studentId,
    externalId: d.studentId,
    role: 'student',
    fullName: d.fullName,
    email: d.email || `${d.studentId.toLowerCase()}@aitam.edu.in`,
    department: d.department,
    createdAt: d.createdAt || null,
    profile: {
      rollNumber: d.studentId,
      program: d.program || 'B.Tech',
      yearOfStudy: Number(d.yearOfStudy) || 1,
      semester: Number(d.semester) || 1,
      section: d.section || 'A',
    },
  };
}

function mapFacultyUser(d) {
  return {
    id: d.facultyId,
    externalId: d.facultyId,
    role: 'faculty',
    fullName: d.fullName,
    email: d.email || `${d.facultyId.toLowerCase()}@aitam.edu.in`,
    department: d.department,
    createdAt: d.createdAt || null,
    profile: {
      designation: d.designation || 'Assistant Professor',
      cabinNumber: d.cabinNumber || 'TBA',
      building: d.building || 'Academic Block',
      floor: d.floor || 'Ground Floor',
      cabinLocationCode: d.cabinLocationCode || null,
      availabilityStatus: d.availabilityStatus || 'not_available',
      statusNote: d.statusNote || '',
      expectedReturnTime: d.expectedReturnTime || '',
      statusUpdatedAt: d.lastUpdated || null,
    },
  };
}

function mapFacultyCard(d) {
  return {
    userId: d.facultyId,
    facultyId: d.facultyId,
    facultyName: d.fullName,
    email: d.email || `${d.facultyId.toLowerCase()}@aitam.edu.in`,
    department: d.department,
    designation: d.designation || 'Assistant Professor',
    cabinNumber: d.cabinNumber || 'TBA',
    building: d.building || 'Academic Block',
    floor: d.floor || 'Ground Floor',
    cabinLocationCode: d.cabinLocationCode || null,
    availabilityStatus: d.availabilityStatus || 'not_available',
    statusNote: d.statusNote || '',
    expectedReturnTime: d.expectedReturnTime || '',
    lastUpdated: d.lastUpdated || d.syncedAt || null,
  };
}

function mapLocation(d, docId) {
  return {
    id: d.id ?? d.code ?? docId,
    code: d.code || docId,
    name: d.name,
    shortName: d.shortName || d.name,
    category: d.category || 'facility',
    building: d.building || '',
    floor: d.floor || 'Ground Floor',
    description: d.description || '',
    mapX: Number(d.mapX) || 500,
    mapY: Number(d.mapY) || 320,
    isQrEnabled: d.isQrEnabled !== false,
    isActive: d.isActive !== false,
  };
}

async function fetchMapData() {
  const [locSnap, edgeSnap, shapeSnap] = await Promise.all([
    getDocs(collection(db, 'campus_locations')),
    getDocs(collection(db, 'campus_edges')),
    getDocs(collection(db, 'campus_map_shapes')).catch(() => ({ docs: [] })),
  ]);

  const locations = locSnap.docs
    .map((x) => mapLocation(x.data(), x.id))
    .filter((l) => l.isActive)
    .sort((a, b) => a.name.localeCompare(b.name));

  const byId = new Map();
  const byCode = new Map();
  for (const l of locations) {
    byId.set(String(l.id), l);
    byCode.set(l.code.toUpperCase(), l);
  }

  const edges = edgeSnap.docs
    .map((x) => {
      const e = x.data();
      const fromLoc = (e.fromCode && byCode.get(String(e.fromCode).toUpperCase())) || byId.get(String(e.fromLocationId));
      const toLoc = (e.toCode && byCode.get(String(e.toCode).toUpperCase())) || byId.get(String(e.toLocationId));
      if (!fromLoc || !toLoc) return null;
      return {
        id: x.id,
        fromLocationId: fromLoc.id,
        toLocationId: toLoc.id,
        fromCode: fromLoc.code,
        toCode: toLoc.code,
        fromName: fromLoc.name,
        toName: toLoc.name,
        distanceMeters: Number(e.distanceMeters) || 50,
        pathNotes: e.pathNotes || '',
        isBidirectional: e.isBidirectional !== false,
      };
    })
    .filter(Boolean);

  const shapes = shapeSnap.docs.map((x) => ({ id: x.id, ...x.data() }));
  return { locations, edges, shapes };
}

function computeDijkstraRoute(locations, edges, fromCode, toCode) {
  const byCode = new Map(locations.map((l) => [l.code.toUpperCase(), l]));
  const start = byCode.get(String(fromCode || '').trim().toUpperCase());
  const dest = byCode.get(String(toCode || '').trim().toUpperCase());
  if (!start || !dest) throw fail('Starting location or destination not found.', 404);

  if (start.code === dest.code) {
    return {
      start,
      destination: dest,
      stops: [start],
      segments: [],
      totalDistanceMeters: 0,
      estimatedWalkMinutes: 0,
      instructions: [`You are already at ${start.name}.`],
    };
  }

  const adj = new Map();
  for (const l of locations) adj.set(l.code, []);
  for (const e of edges) {
    adj.get(e.fromCode)?.push({ to: e.toCode, dist: e.distanceMeters, note: e.pathNotes });
    if (e.isBidirectional) {
      adj.get(e.toCode)?.push({ to: e.fromCode, dist: e.distanceMeters, note: e.pathNotes });
    }
  }

  const dist = new Map([[start.code, 0]]);
  const prev = new Map();
  const visited = new Set();

  while (true) {
    let bestCode = null;
    let bestD = Infinity;
    for (const [code, d] of dist.entries()) {
      if (!visited.has(code) && d < bestD) {
        bestD = d;
        bestCode = code;
      }
    }
    if (!bestCode || bestCode === dest.code) break;
    visited.add(bestCode);
    for (const edge of adj.get(bestCode) || []) {
      const nd = bestD + edge.dist;
      if (nd < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, nd);
        prev.set(edge.to, { from: bestCode, dist: edge.dist, note: edge.note });
      }
    }
  }

  if (!prev.has(dest.code)) {
    throw fail(`No walkway route found between ${start.shortName} and ${dest.shortName}.`, 404);
  }

  const stops = [];
  const segments = [];
  let cur = dest.code;
  while (cur) {
    stops.unshift(byCode.get(cur));
    const step = prev.get(cur);
    if (!step) break;
    segments.unshift({
      from: byCode.get(step.from),
      to: byCode.get(cur),
      distanceMeters: step.dist,
      pathNotes: step.note || '',
    });
    cur = step.from;
  }

  const totalDistanceMeters = dist.get(dest.code);
  const estimatedWalkMinutes = Math.max(1, Math.ceil(totalDistanceMeters / 70));
  const instructions = [
    `Start at ${start.name}.`,
    ...segments.map(
      (s) =>
        `Walk ${s.distanceMeters} m from ${s.from.shortName} to ${s.to.shortName}${s.pathNotes ? ` (${s.pathNotes})` : ''}.`
    ),
    `Arrive at ${dest.name}.`,
  ];

  return { start, destination: dest, stops, segments, totalDistanceMeters, estimatedWalkMinutes, instructions };
}

async function authenticateRole(expectedRole, rawId, password, idLabel) {
  const userId = normId(rawId);
  if (!userId || !password) throw fail(`Please enter both your ${idLabel} and password.`, 400);

  const col =
    expectedRole === 'student'
      ? 'students'
      : expectedRole === 'faculty'
        ? 'faculty'
        : 'admins';

  const snap = await getDoc(doc(db, col, userId));
  if (!snap.exists()) throw fail(`Invalid ${idLabel} or password.`, 401);

  const data = snap.data();
  if (data.isActive === false) throw fail('This account has been deactivated.', 403);

  const ok = await verifyPasswordBrowser(password, data.passwordHash);
  if (!ok) throw fail(`Invalid ${idLabel} or password.`, 401);

  const user =
    expectedRole === 'student'
      ? mapStudentUser(data)
      : expectedRole === 'faculty'
        ? mapFacultyUser(data)
        : {
            id: data.adminId,
            externalId: data.adminId,
            role: 'admin',
            fullName: data.fullName || 'Campus Administrator',
            email: data.email || 'admin@aitam.edu.in',
            department: data.department || 'Campus Administration',
          };

  saveSession(user);
  return { user };
}

export const fbApi = {
  getMe: async () => {
    const user = loadSession();
    if (!user) throw fail('Authentication required.', 401);
    return { user };
  },
  login: async (userId, password) => {
    const id = normId(userId);
    for (const role of ['admin', 'faculty', 'student']) {
      try {
        return await authenticateRole(role, id, password, 'User ID');
      } catch (e) {
        if (e.status === 403) throw e;
      }
    }
    throw fail('Invalid User ID or password.', 401);
  },
  studentLogin: (studentId, password) => authenticateRole('student', studentId, password, 'Student ID'),
  facultyLogin: (facultyId, password) => authenticateRole('faculty', facultyId, password, 'Faculty ID'),
  adminLogin: (adminId, password) => authenticateRole('admin', adminId, password, 'Admin ID'),
  logout: async () => {
    clearSession();
    return { message: 'Logged out successfully.' };
  },

  getStudentDashboard: async () => ({
    user: loadSession(),
    modules: [
      { id: 'college-navigation', title: 'College Navigation', route: '/student/navigation', phaseLabel: 'Active' },
      { id: 'faculty-cabin-status', title: 'Find Faculty', route: '/student/cabin-status', phaseLabel: 'Active' },
    ],
  }),
  getFacultyDashboard: async () => ({
    user: loadSession(),
    modules: [
      { id: 'college-navigation', title: 'College Navigation', route: '/faculty/navigation', phaseLabel: 'Active' },
      { id: 'update-cabin-availability', title: 'Faculty Cabin Activation', route: '/faculty/cabin-availability', phaseLabel: 'Active' },
    ],
  }),
  getHealth: async () => ({ ok: true, mode: 'firebase-direct', projectId: firebaseConfig.projectId }),

  // Navigation
  getCampusMap: fetchMapData,
  searchLocations: async (q = '', category = 'all') => {
    const { locations } = await fetchMapData();
    const ql = q.trim().toLowerCase();
    return {
      locations: locations.filter((l) => {
        if (category && category !== 'all' && l.category !== category) return false;
        if (!ql) return true;
        return `${l.name} ${l.shortName} ${l.code} ${l.building}`.toLowerCase().includes(ql);
      }),
    };
  },
  getLocationByCode: async (code) => {
    const { locations } = await fetchMapData();
    const match = locations.find((l) => l.code.toUpperCase() === String(code).toUpperCase());
    if (!match) throw fail('Location not found.', 404);
    return { location: match };
  },
  getRoute: async (fromCode, toCode) => {
    const { locations, edges } = await fetchMapData();
    return computeDijkstraRoute(locations, edges, fromCode, toCode);
  },
  getLocationQr: async (code, baseUrl) => {
    const origin = baseUrl || window.location.origin;
    const url = `${origin.replace(/\/$/, '')}/navigate?loc=${encodeURIComponent(code)}`;
    const qrSvg = await QRCode.toString(url, { type: 'svg', margin: 1 });
    const qrDataUrl = await QRCode.toDataURL(url, { width: 400, margin: 1 });
    return { code, url, qrSvg, qrDataUrl };
  },

  // Admin Location & QR Management
  getAdminLocations: async () => {
    const { locations, edges, shapes } = await fetchMapData();
    return { locations, edges, shapes };
  },
  createLocation: async (payload) => {
    const code = normId(payload.code);
    if (!code || !payload.name) throw fail('Code and name are required.');
    await setDoc(doc(db, 'campus_locations', code), {
      id: code,
      code,
      name: payload.name,
      shortName: payload.shortName || payload.name,
      category: payload.category || 'facility',
      building: payload.building || '',
      floor: payload.floor || 'Ground Floor',
      description: payload.description || '',
      mapX: Number(payload.mapX) || 500,
      mapY: Number(payload.mapY) || 320,
      isQrEnabled: true,
      isActive: true,
      updatedAt: new Date().toISOString(),
    });
    return { id: code, code };
  },
  updateLocation: async (id, payload) => {
    const ref = doc(db, 'campus_locations', String(id));
    await updateDoc(ref, { ...payload, updatedAt: new Date().toISOString() });
    return { message: 'Location updated.' };
  },
  deleteLocation: async (id) => {
    await deleteDoc(doc(db, 'campus_locations', String(id)));
    return { message: 'Location deleted.' };
  },
  createEdge: async (payload) => {
    const edgeId = `${payload.fromLocationId}__${payload.toLocationId}`;
    await setDoc(doc(db, 'campus_edges', edgeId), {
      fromLocationId: payload.fromLocationId,
      toLocationId: payload.toLocationId,
      fromCode: payload.fromCode || payload.fromLocationId,
      toCode: payload.toCode || payload.toLocationId,
      distanceMeters: Number(payload.distanceMeters) || 50,
      pathNotes: payload.pathNotes || '',
      isBidirectional: payload.isBidirectional !== false,
    });
    return { id: edgeId };
  },
  deleteEdge: async (id) => {
    await deleteDoc(doc(db, 'campus_edges', String(id)));
    return { message: 'Pathway deleted.' };
  },
  getAdminQrBatch: async (baseUrl) => {
    const { locations } = await fetchMapData();
    const origin = (baseUrl || window.location.origin).replace(/\/$/, '');
    const items = await Promise.all(
      locations.map(async (loc) => {
        const url = `${origin}/navigate?loc=${encodeURIComponent(loc.code)}`;
        const qrSvg = await QRCode.toString(url, { type: 'svg', margin: 1 });
        return { ...loc, url, qrSvg };
      })
    );
    return { locations: items };
  },

  // Faculty Status
  getFacultyDirectory: async ({ q = '', department = 'all', status = 'all' } = {}) => {
    const snap = await getDocs(collection(db, 'faculty'));
    const all = snap.docs
      .map((x) => x.data())
      .filter((f) => f.isActive !== false)
      .map(mapFacultyCard)
      .sort((a, b) => a.facultyName.localeCompare(b.facultyName));

    const departments = Array.from(new Set(all.map((f) => f.department))).sort();
    const ql = q.trim().toLowerCase();
    const filtered = all.filter((f) => {
      if (department !== 'all' && f.department !== department) return false;
      if (status !== 'all' && f.availabilityStatus !== status) return false;
      if (!ql) return true;
      return `${f.facultyName} ${f.facultyId} ${f.department} ${f.cabinNumber}`.toLowerCase().includes(ql);
    });
    return { faculty: filtered, departments, autoOfflineOnLogout: false };
  },
  getMyCabinStatus: async () => {
    const user = loadSession();
    if (!user || user.role !== 'faculty') throw fail('Faculty login required.', 401);
    const snap = await getDoc(doc(db, 'faculty', user.externalId));
    if (!snap.exists()) throw fail('Faculty profile not found.', 404);
    return { faculty: mapFacultyCard(snap.data()), autoOfflineOnLogout: false };
  },
  updateMyCabinStatus: async (payload) => {
    const user = loadSession();
    if (!user || user.role !== 'faculty') throw fail('Faculty login required.', 401);
    const ref = doc(db, 'faculty', user.externalId);
    const nowIso = new Date().toISOString();
    await updateDoc(ref, {
      availabilityStatus: payload.availabilityStatus,
      expectedReturnTime: payload.availabilityStatus === 'available' ? '' : (payload.expectedReturnTime || ''),
      statusNote: payload.statusNote || '',
      lastUpdated: nowIso,
    });
    const updated = await getDoc(ref);
    return { faculty: mapFacultyCard(updated.data()) };
  },
  setLogoutOfflineSetting: async (enabled) => {
    await setDoc(doc(db, 'system_settings', 'faculty_logout_set_offline'), {
      key: 'faculty_logout_set_offline',
      value: enabled ? 'true' : 'false',
    });
    return { autoOfflineOnLogout: Boolean(enabled) };
  },
};

export const fbApiV2 = {
  getAdminAnalytics: async () => {
    const [stuSnap, facSnap, deptSnap, locSnap] = await Promise.all([
      getDocs(collection(db, 'students')),
      getDocs(collection(db, 'faculty')),
      getDocs(collection(db, 'departments')),
      getDocs(collection(db, 'campus_locations')),
    ]);
    const facRows = facSnap.docs.map((x) => x.data()).filter((f) => f.isActive !== false);
    const cabinMap = { available: 0, in_class: 0, temporarily_away: 0, not_available: 0 };
    for (const f of facRows) {
      const s = f.availabilityStatus || 'not_available';
      if (cabinMap[s] !== undefined) cabinMap[s] += 1;
    }
    return {
      kpis: {
        totalStudents: stuSnap.docs.filter((x) => x.data().isActive !== false).length,
        totalFaculty: facRows.length,
        totalDepartments: deptSnap.size,
        totalCampusLocations: locSnap.size,
        facultyAvailableNow: cabinMap.available,
        facultyNotAvailableNow: cabinMap.in_class + cabinMap.temporarily_away + cabinMap.not_available,
      },
      charts: {
        facultyCabinStatus: [
          { label: 'Available', count: cabinMap.available, color: '#16A34A' },
          { label: 'In Class', count: cabinMap.in_class, color: '#EAB308' },
          { label: 'Temporarily Away', count: cabinMap.temporarily_away, color: '#F97316' },
          { label: 'Not Available', count: cabinMap.not_available, color: '#DC2626' },
        ],
      },
    };
  },

  getAdminStudents: async ({ q = '', department = 'all' } = {}) => {
    const snap = await getDocs(collection(db, 'students'));
    const ql = q.trim().toLowerCase();
    const students = snap.docs
      .map((x) => {
        const d = x.data();
        return {
          id: d.studentId,
          student_id: d.studentId,
          full_name: d.fullName,
          email: d.email || '',
          department: d.department,
          program: d.program || 'B.Tech',
          year_of_study: Number(d.yearOfStudy) || 1,
          semester: Number(d.semester) || 1,
          section: d.section || 'A',
          is_active: d.isActive !== false ? 1 : 0,
        };
      })
      .filter((s) => {
        if (department && department !== 'all' && s.department !== department) return false;
        if (!ql) return true;
        return `${s.student_id} ${s.full_name}`.toLowerCase().includes(ql);
      })
      .sort((a, b) => a.student_id.localeCompare(b.student_id));
    return { students };
  },
  createAdminStudent: async (payload) => {
    const studentId = normId(payload.studentId);
    if (!studentId || !payload.fullName || !payload.department) {
      throw fail('Student ID, full name, and department are required.');
    }
    if (!payload.password || payload.password.length < 6) {
      throw fail('Please enter a login password (6 to 128 characters) for this student.');
    }
    const existing = await getDoc(doc(db, 'students', studentId));
    if (existing.exists()) {
      throw fail(`Duplicate prevented: Student ID "${studentId}" already exists.`, 409);
    }
    const year = Math.min(4, Math.max(1, Number(payload.yearOfStudy) || 1));
    await setDoc(doc(db, 'students', studentId), {
      studentId,
      fullName: payload.fullName.trim(),
      email: payload.email || `${studentId.toLowerCase()}@aitam.edu.in`,
      department: payload.department,
      program: payload.program || 'B.Tech',
      yearOfStudy: year,
      semester: Number(payload.semester) || year * 2 - 1,
      section: (payload.section || 'A').toUpperCase(),
      passwordHash: await hashPasswordBrowser(payload.password),
      isActive: true,
      createdAt: new Date().toISOString(),
    });
    return { id: studentId, studentId };
  },
  updateAdminStudent: async (id, payload) => {
    const ref = doc(db, 'students', String(id));
    const updates = {
      fullName: payload.fullName,
      department: payload.department,
      yearOfStudy: Number(payload.yearOfStudy) || 1,
      section: payload.section || 'A',
      isActive: payload.isActive !== false,
      updatedAt: new Date().toISOString(),
    };
    if (payload.password) {
      if (payload.password.length < 6) throw fail('New password must be at least 6 characters.');
      updates.passwordHash = await hashPasswordBrowser(payload.password);
    }
    await updateDoc(ref, updates);
    return { message: 'Student updated.' };
  },
  deactivateAdminStudent: async (id) => {
    await updateDoc(doc(db, 'students', String(id)), { isActive: false });
    return { message: 'Student deactivated.' };
  },
  importAdminStudents: async (fileBase64) => {
    const clean = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const wb = XLSX.read(bytes, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    let imported = 0;
    let skipped = 0;
    for (const r of rows) {
      const studentId = normId(r.student_id || r.StudentID || r['Student ID']);
      const fullName = String(r.full_name || r.name || r.Name || r['Student Name'] || '').trim();
      const department = String(r.department || r.Department || '').trim();
      const pw = String(r.password || r.Password || 'Student@123');
      if (!studentId || !fullName || !department) {
        skipped += 1;
        continue;
      }
      const ex = await getDoc(doc(db, 'students', studentId));
      if (ex.exists()) {
        skipped += 1;
        continue;
      }
      await setDoc(doc(db, 'students', studentId), {
        studentId,
        fullName,
        department,
        yearOfStudy: Number(r.year || r.Year || 1),
        section: String(r.section || r.Section || 'A').toUpperCase(),
        passwordHash: await hashPasswordBrowser(pw),
        isActive: true,
        createdAt: new Date().toISOString(),
      });
      imported += 1;
    }
    return { imported, skipped, total: rows.length };
  },

  getAdminFaculty: async () => {
    const snap = await getDocs(collection(db, 'faculty'));
    const faculty = snap.docs
      .map((x) => {
        const d = x.data();
        return {
          id: d.facultyId,
          faculty_id: d.facultyId,
          full_name: d.fullName,
          email: d.email || '',
          department: d.department,
          designation: d.designation || 'Assistant Professor',
          cabin_number: d.cabinNumber || 'TBA',
          building: d.building || 'Academic Block',
          floor: d.floor || 'Ground Floor',
          cabin_location_code: d.cabinLocationCode || '',
          availability_status: d.availabilityStatus || 'not_available',
          is_active: d.isActive !== false ? 1 : 0,
          assignedCourses: [],
        };
      })
      .sort((a, b) => a.faculty_id.localeCompare(b.faculty_id));
    return { faculty };
  },
  createAdminFaculty: async (payload) => {
    const facultyId = normId(payload.facultyId);
    if (!facultyId || !payload.fullName || !payload.department) {
      throw fail('Faculty ID, full name, and department are required.');
    }
    if (!payload.password || payload.password.length < 6) {
      throw fail('Please enter a login password (6 to 128 characters) for this faculty member.');
    }
    const ex = await getDoc(doc(db, 'faculty', facultyId));
    if (ex.exists()) throw fail(`Duplicate prevented: Faculty ID "${facultyId}" already exists.`, 409);
    await setDoc(doc(db, 'faculty', facultyId), {
      facultyId,
      fullName: payload.fullName.trim(),
      email: payload.email || `${facultyId.toLowerCase()}@aitam.edu.in`,
      department: payload.department,
      designation: payload.designation || 'Assistant Professor',
      cabinNumber: payload.cabinNumber || 'TBA',
      building: payload.building || 'Academic Block',
      floor: payload.floor || 'Ground Floor',
      availabilityStatus: 'not_available',
      passwordHash: await hashPasswordBrowser(payload.password),
      isActive: true,
      lastUpdated: new Date().toISOString(),
    });
    return { id: facultyId, facultyId };
  },
  updateAdminFaculty: async (id, payload) => {
    const ref = doc(db, 'faculty', String(id));
    const updates = {
      fullName: payload.fullName,
      department: payload.department,
      designation: payload.designation || 'Assistant Professor',
      cabinNumber: payload.cabinNumber || 'TBA',
      building: payload.building || 'Academic Block',
      floor: payload.floor || 'Ground Floor',
      isActive: payload.isActive !== false,
    };
    if (payload.password) {
      if (payload.password.length < 6) throw fail('New password must be at least 6 characters.');
      updates.passwordHash = await hashPasswordBrowser(payload.password);
    }
    await updateDoc(ref, updates);
    return { message: 'Faculty updated.' };
  },
  deactivateAdminFaculty: async (id) => {
    await updateDoc(doc(db, 'faculty', String(id)), { isActive: false });
    return { message: 'Faculty account deactivated.' };
  },
  overrideFacultyCabinStatus: async (id, payload) => {
    await updateDoc(doc(db, 'faculty', String(id)), {
      availabilityStatus: payload.availabilityStatus,
      statusNote: `Admin override: ${payload.reason}`,
      lastUpdated: new Date().toISOString(),
    });
    return { message: 'Faculty status overridden.' };
  },

  getAcademics: async () => {
    const [dSnap, sSnap, rSnap, cSnap, ySnap] = await Promise.all([
      getDocs(collection(db, 'departments')),
      getDocs(collection(db, 'subjects')).catch(() => ({ docs: [] })),
      getDocs(collection(db, 'classrooms')).catch(() => ({ docs: [] })),
      getDocs(collection(db, 'faculty_courses')).catch(() => ({ docs: [] })),
      getDocs(collection(db, 'academic_years')).catch(() => ({ docs: [] })),
    ]);
    return {
      departments: dSnap.docs.map((x) => ({ id: x.id, ...x.data() })),
      subjects: sSnap.docs.map((x) => ({ id: x.id, ...x.data() })),
      classrooms: rSnap.docs.map((x) => ({ id: x.id, ...x.data() })),
      courses: cSnap.docs.map((x) => ({ id: x.id, ...x.data() })),
      academicYears: ySnap.docs.length
        ? ySnap.docs.map((x) => ({ id: x.id, ...x.data() }))
        : [{ id: '2026-27', label: '2026-27', is_current: 1 }],
      semesters: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: n, number: n, label: `Semester ${n}` })),
      sections: ['A', 'B', 'C'].map((s) => ({ id: s, name: s })),
    };
  },
  createDepartment: async (payload) => {
    const code = normId(payload.code);
    await setDoc(doc(db, 'departments', code), { code, name: payload.name, building: payload.building || '', hod_name: payload.hodName || '' });
    return { message: 'Department created.' };
  },
  deleteDepartment: async (id) => {
    await deleteDoc(doc(db, 'departments', String(id)));
    return { message: 'Department removed.' };
  },
  createSubject: async (payload) => {
    const code = normId(payload.code);
    await setDoc(doc(db, 'subjects', code), { code, name: payload.name, department: payload.department, year_of_study: payload.yearOfStudy, semester: payload.semester });
    return { message: 'Subject created.' };
  },
  deleteSubject: async (id) => {
    await deleteDoc(doc(db, 'subjects', String(id)));
    return { message: 'Subject removed.' };
  },
  createClassroom: async (payload) => {
    const code = normId(payload.roomCode);
    await setDoc(doc(db, 'classrooms', code), { room_code: code, name: payload.name, building: payload.building, floor: payload.floor || 'Ground Floor', capacity: payload.capacity || 60 });
    return { message: 'Classroom created.' };
  },
  deleteClassroom: async (id) => {
    await deleteDoc(doc(db, 'classrooms', String(id)));
    return { message: 'Classroom removed.' };
  },
  createAcademicYear: async (label) => {
    await setDoc(doc(db, 'academic_years', label), { label, is_current: 0 });
    return { message: 'Academic year added.' };
  },
  createCourseAssignment: async (payload) => {
    const id = `${payload.facultyUserId}_${Date.now()}`;
    await setDoc(doc(db, 'faculty_courses', id), { ...payload, id });
    return { message: 'Assignment added.' };
  },
  deleteCourseAssignment: async (id) => {
    await deleteDoc(doc(db, 'faculty_courses', String(id)));
    return { message: 'Assignment removed.' };
  },

  getAdminSettings: async () => {
    const snap = await getDocs(collection(db, 'system_settings')).catch(() => ({ docs: [] }));
    const settings = {
      institution_name: 'Aditya Institute of Technology and Management (AITAM)',
      faculty_logout_set_offline: 'false',
      active_academic_year: '2026-27',
    };
    for (const d of snap.docs) {
      settings[d.id] = d.data().value;
    }
    return { settings };
  },
  saveAdminSettings: async (payload) => {
    for (const [k, v] of Object.entries(payload || {})) {
      await setDoc(doc(db, 'system_settings', k), { key: k, value: String(v) });
    }
    return { message: 'System settings saved.' };
  },
};

const DB_COLLECTIONS = ['students', 'faculty', 'departments', 'campus_locations', 'campus_edges', 'system_settings', 'admins'];

export const fbDatabaseApi = {
  getOverview: async () => {
    let totalRows = 0;
    const tables = await Promise.all(
      DB_COLLECTIONS.map(async (name) => {
        const snap = await getDocs(collection(db, name)).catch(() => ({ docs: [] }));
        totalRows += snap.docs.length;
        const first = snap.docs[0]?.data() || {};
        const columns = Object.keys(first).map((col) => ({
          name: col,
          type: typeof first[col],
          notNull: false,
          primaryKey: col.endsWith('Id') || col === 'code',
          redacted: col === 'passwordHash',
        }));
        return { name, rowCount: snap.docs.length, columnCount: columns.length, columns };
      })
    );
    return {
      engine: 'Cloud Firestore',
      sqliteVersion: firebaseConfig.projectId,
      fileName: firebaseConfig.projectId,
      sizeBytes: 0,
      journalMode: 'REALTIME',
      totalTables: tables.length,
      totalRows,
      tables,
    };
  },
  getTableRows: async (table, { page = 1, limit = 25, q = '' } = {}) => {
    const snap = await getDocs(collection(db, table));
    const allRows = snap.docs.map((d) => {
      const data = d.data();
      const row = { id: d.id };
      for (const [k, v] of Object.entries(data)) {
        row[k] = k === 'passwordHash' ? '[REDACTED]' : v;
      }
      return row;
    });
    const ql = q.trim().toLowerCase();
    const filtered = ql
      ? allRows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(ql)))
      : allRows;
    const columns = Object.keys(allRows[0] || {}).map((name) => ({
      name,
      type: 'field',
      redacted: name === 'passwordHash',
    }));
    const offset = (page - 1) * limit;
    return {
      table,
      columns,
      rows: filtered.slice(offset, offset + limit),
      total: filtered.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    };
  },
  getTableExportUrl: () => '#',
  getBackupUrl: () => '#',
  getFirebaseStatus: async () => ({
    connected: true,
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    status: 'connected',
    message: 'Direct Cloud Firestore mode active.',
  }),
  syncToFirebase: async () => ({
    projectId: firebaseConfig.projectId,
    syncedAt: new Date().toISOString(),
    counts: {},
  }),
};

export function subscribeFirestoreFaculty(onUpdate, onStatusChange) {
  onStatusChange?.(true);
  return onSnapshot(
    collection(db, 'faculty'),
    (snapshot) => {
      onStatusChange?.(true);
      for (const change of snapshot.docChanges()) {
        if (change.type === 'added' || change.type === 'modified') {
          const data = change.doc.data();
          if (data.isActive !== false) {
            onUpdate(mapFacultyCard(data));
          }
        }
      }
    },
    () => onStatusChange?.(false)
  );
}
