import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LandingPage from './pages/LandingPage.jsx';
import QrNavigatePage from './pages/QrNavigatePage.jsx';
import StudentLoginPage from './pages/student/StudentLoginPage.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';
import StudentNavigationPage from './pages/student/StudentNavigationPage.jsx';
import StudentCabinStatusPage from './pages/student/StudentCabinStatusPage.jsx';
import FacultyLoginPage from './pages/faculty/FacultyLoginPage.jsx';
import FacultyDashboard from './pages/faculty/FacultyDashboard.jsx';
import FacultyNavigationPage from './pages/faculty/FacultyNavigationPage.jsx';
import FacultyCabinAvailabilityPage from './pages/faculty/FacultyCabinAvailabilityPage.jsx';
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import AdminStudentsPage from './pages/admin/AdminStudentsPage.jsx';
import AdminFacultyPage from './pages/admin/AdminFacultyPage.jsx';
import AdminAcademicsPage from './pages/admin/AdminAcademicsPage.jsx';
import AdminNavigationPage from './pages/admin/AdminNavigationPage.jsx';
import AdminPrintQrPage from './pages/admin/AdminPrintQrPage.jsx';
import AdminCabinMonitoringPage from './pages/admin/AdminCabinMonitoringPage.jsx';
import AdminDatabasePage from './pages/admin/AdminDatabasePage.jsx';
import AdminSettingsPage from './pages/admin/AdminSettingsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public Landing Page */}
      <Route path="/" element={<LandingPage />} />

      {/* Direct QR-Scan Navigation Routes (mobile-friendly, no GPS) */}
      <Route path="/navigate" element={<QrNavigatePage />} />
      <Route path="/navigate/:code" element={<QrNavigatePage />} />

      {/* Separate Authentication Pages */}
      <Route path="/student/login" element={<StudentLoginPage />} />
      <Route path="/faculty/login" element={<FacultyLoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Protected Student Portal */}
      <Route path="/student/dashboard" element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>} />
      <Route path="/student/navigation" element={<ProtectedRoute role="student"><StudentNavigationPage /></ProtectedRoute>} />
      <Route path="/student/cabin-status" element={<ProtectedRoute role="student"><StudentCabinStatusPage /></ProtectedRoute>} />

      {/* Protected Faculty Portal */}
      <Route path="/faculty/dashboard" element={<ProtectedRoute role="faculty"><FacultyDashboard /></ProtectedRoute>} />
      <Route path="/faculty/navigation" element={<ProtectedRoute role="faculty"><FacultyNavigationPage /></ProtectedRoute>} />
      <Route path="/faculty/cabin-availability" element={<ProtectedRoute role="faculty"><FacultyCabinAvailabilityPage /></ProtectedRoute>} />

      {/* Protected Admin Portal */}
      <Route path="/admin/dashboard" element={<ProtectedRoute role="admin"><AdminDashboardPage /></ProtectedRoute>} />
      <Route path="/admin/students" element={<ProtectedRoute role="admin"><AdminStudentsPage /></ProtectedRoute>} />
      <Route path="/admin/faculty" element={<ProtectedRoute role="admin"><AdminFacultyPage /></ProtectedRoute>} />
      <Route path="/admin/academics" element={<ProtectedRoute role="admin"><AdminAcademicsPage /></ProtectedRoute>} />
      <Route path="/admin/navigation" element={<ProtectedRoute role="admin"><AdminNavigationPage /></ProtectedRoute>} />
      <Route path="/admin/navigation/print-qr" element={<ProtectedRoute role="admin"><AdminPrintQrPage /></ProtectedRoute>} />
      <Route path="/admin/cabin-monitoring" element={<ProtectedRoute role="admin"><AdminCabinMonitoringPage /></ProtectedRoute>} />
      <Route path="/admin/database" element={<ProtectedRoute role="admin"><AdminDatabasePage /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute role="admin"><AdminSettingsPage /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
