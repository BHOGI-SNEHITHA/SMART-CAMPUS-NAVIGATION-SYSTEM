import {
  fbApi,
  fbApiV2,
  fbDatabaseApi,
  subscribeFirestoreFaculty,
} from './firestoreClient.js';

export const IS_FIREBASE_DIRECT =
  import.meta.env.VITE_FIREBASE_DIRECT === 'true' ||
  (typeof window !== 'undefined' &&
    (window.location.hostname.endsWith('.web.app') ||
      window.location.hostname.endsWith('.firebaseapp.com')));

export function subscribeFacultyStatus(onUpdate, onStatusChange) {
  if (IS_FIREBASE_DIRECT) {
    return subscribeFirestoreFaculty(onUpdate, onStatusChange);
  }
  const es = new EventSource('/api/faculty-status/stream', { withCredentials: true });
  es.addEventListener('connected', () => onStatusChange?.(true));
  es.addEventListener('faculty_status', (event) => {
    try {
      onUpdate(JSON.parse(event.data));
    } catch {
      // ignore malformed frame
    }
  });
  es.onerror = () => onStatusChange?.(false);
  return () => es.close();
}

/**
 * Lightweight API client for AITAM Smart Campus System backend.
 * Uses direct Cloud Firestore when deployed on Firebase Hosting (*.web.app),
 * or Express/SQLite API when running locally.
 */
async function request(endpoint, options = {}) {
  const response = await fetch(endpoint, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed. Please try again.');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

const restApi = {
  // Core Auth
  getMe: () => request('/api/auth/me'),
  login: (userId, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId, password }),
    }),
  studentLogin: (studentId, password) =>
    request('/api/auth/student/login', {
      method: 'POST',
      body: JSON.stringify({ studentId, password }),
    }),
  facultyLogin: (facultyId, password) =>
    request('/api/auth/faculty/login', {
      method: 'POST',
      body: JSON.stringify({ facultyId, password }),
    }),
  adminLogin: (adminId, password) =>
    request('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ adminId, password }),
    }),
  logout: () =>
    request('/api/auth/logout', {
      method: 'POST',
    }),

  // Dashboards
  getStudentDashboard: () => request('/api/student/dashboard'),
  getFacultyDashboard: () => request('/api/faculty/dashboard'),
  getHealth: () => request('/api/health'),

  // Phase 2: Campus Navigation & QR Code Resolution
  getCampusMap: () => request('/api/navigation/map'),
  searchLocations: (q = '', category = 'all') => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'all') params.set('category', category);
    return request(`/api/navigation/locations?${params.toString()}`);
  },
  getLocationByCode: (code) =>
    request(`/api/navigation/locations/${encodeURIComponent(code)}`),
  getRoute: (fromCode, toCode) => {
    const params = new URLSearchParams({ from: fromCode, to: toCode });
    return request(`/api/navigation/route?${params.toString()}`);
  },
  getLocationQr: (code, baseUrl) => {
    const params = new URLSearchParams();
    if (baseUrl) params.set('baseUrl', baseUrl);
    return request(
      `/api/navigation/locations/${encodeURIComponent(code)}/qr?${params.toString()}`
    );
  },

  // Phase 2: Admin Location & QR Management
  getAdminLocations: () => request('/api/admin/locations'),
  createLocation: (payload) =>
    request('/api/admin/locations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateLocation: (id, payload) =>
    request(`/api/admin/locations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteLocation: (id) =>
    request(`/api/admin/locations/${id}`, {
      method: 'DELETE',
    }),
  createEdge: (payload) =>
    request('/api/admin/edges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteEdge: (id) =>
    request(`/api/admin/edges/${id}`, {
      method: 'DELETE',
    }),
  getAdminQrBatch: (baseUrl) => {
    const params = new URLSearchParams();
    if (baseUrl) params.set('baseUrl', baseUrl);
    return request(`/api/admin/qr-batch?${params.toString()}`);
  },

  // Phase 3: Faculty Cabin Activation & Real-Time Student "Find Faculty"
  getFacultyDirectory: ({ q = '', department = 'all', status = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (department && department !== 'all') params.set('department', department);
    if (status && status !== 'all') params.set('status', status);
    return request(`/api/faculty-status/directory?${params.toString()}`);
  },
  getMyCabinStatus: () => request('/api/faculty-status/me'),
  updateMyCabinStatus: (payload) =>
    request('/api/faculty-status/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  setLogoutOfflineSetting: (enabled) =>
    request('/api/faculty-status/settings/logout-offline', {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }),
};

// Phase 5 & Phase 6 API Extensions
const buildQs = (obj = {}) => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') params.set(k, v);
  }
  const str = params.toString();
  return str ? `?${str}` : '';
};

const restApiV2 = {
  // Admin Management & Analytics
  getAdminAnalytics: () => request('/api/admin-panel/analytics'),
  getAdminStudents: (filters) =>
    request(`/api/admin-panel/students${buildQs(filters)}`),
  createAdminStudent: (payload) =>
    request('/api/admin-panel/students', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminStudent: (id, payload) =>
    request(`/api/admin-panel/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deactivateAdminStudent: (id) =>
    request(`/api/admin-panel/students/${id}`, { method: 'DELETE' }),
  importAdminStudents: (fileBase64) =>
    request('/api/admin-panel/students/import', {
      method: 'POST',
      body: JSON.stringify({ fileBase64 }),
    }),

  getAdminFaculty: () => request('/api/admin-panel/faculty'),
  createAdminFaculty: (payload) =>
    request('/api/admin-panel/faculty', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminFaculty: (id, payload) =>
    request(`/api/admin-panel/faculty/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deactivateAdminFaculty: (id) =>
    request(`/api/admin-panel/faculty/${id}`, { method: 'DELETE' }),
  overrideFacultyCabinStatus: (id, payload) =>
    request(`/api/admin-panel/faculty/${id}/override-status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAcademics: () => request('/api/admin-panel/academics'),
  createDepartment: (payload) =>
    request('/api/admin-panel/departments', { method: 'POST', body: JSON.stringify(payload) }),
  deleteDepartment: (id) =>
    request(`/api/admin-panel/departments/${id}`, { method: 'DELETE' }),
  createSubject: (payload) =>
    request('/api/admin-panel/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSubject: (id) =>
    request(`/api/admin-panel/subjects/${id}`, { method: 'DELETE' }),
  createClassroom: (payload) =>
    request('/api/admin-panel/classrooms', { method: 'POST', body: JSON.stringify(payload) }),
  deleteClassroom: (id) =>
    request(`/api/admin-panel/classrooms/${id}`, { method: 'DELETE' }),
  createAcademicYear: (label) =>
    request('/api/admin-panel/academic-years', { method: 'POST', body: JSON.stringify({ label }) }),
  createCourseAssignment: (payload) =>
    request('/api/admin-panel/courses', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCourseAssignment: (id) =>
    request(`/api/admin-panel/courses/${id}`, { method: 'DELETE' }),

  getAdminSettings: () => request('/api/admin-panel/settings'),
  saveAdminSettings: (payload) =>
    request('/api/admin-panel/settings', { method: 'PUT', body: JSON.stringify(payload) }),
};

// Leaflet + OpenStreetMap Routing & Map Shapes API Extensions
export const mapApi = {
  getOsmRoute: ({ from, to, fromLat, fromLng }) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (fromLat !== undefined && fromLat !== null) params.set('fromLat', String(fromLat));
    if (fromLng !== undefined && fromLng !== null) params.set('fromLng', String(fromLng));
    if (to) params.set('to', to);
    return request(`/api/navigation/osm-route?${params.toString()}`);
  },
  createShape: (payload) =>
    request('/api/admin/shapes', { method: 'POST', body: JSON.stringify(payload) }),
  deleteShape: (id) =>
    request(`/api/admin/shapes/${id}`, { method: 'DELETE' }),
};

// Admin SQLite Database Viewer & Backup API
const restDatabaseApi = {
  getOverview: () => request('/api/admin-panel/database/overview'),
  getTableRows: (table, { page = 1, limit = 25, q = '' } = {}) =>
    request(
      `/api/admin-panel/database/tables/${encodeURIComponent(table)}${buildQs({ page, limit, q })}`
    ),
  getTableExportUrl: (table, format = 'csv') =>
    `/api/admin-panel/database/tables/${encodeURIComponent(table)}/export?format=${encodeURIComponent(format)}`,
  getBackupUrl: () => '/api/admin-panel/database/backup',
  getFirebaseStatus: () => request('/api/admin-panel/database/firebase/status'),
  syncToFirebase: () =>
    request('/api/admin-panel/database/firebase/sync', { method: 'POST' }),
};

export const api = IS_FIREBASE_DIRECT ? fbApi : restApi;
export const apiV2 = IS_FIREBASE_DIRECT ? fbApiV2 : restApiV2;
export const databaseApi = IS_FIREBASE_DIRECT ? fbDatabaseApi : restDatabaseApi;
