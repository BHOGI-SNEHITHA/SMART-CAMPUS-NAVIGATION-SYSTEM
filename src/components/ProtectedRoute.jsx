import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function getHomeForRole(role) {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'faculty') return '/faculty/dashboard';
  return '/student/dashboard';
}

function getLoginForRole(role) {
  if (role === 'admin') return '/admin/login';
  if (role === 'faculty') return '/faculty/login';
  return '/student/login';
}

export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <div className="spinner" />
        <p style={{ fontSize: '0.92rem', color: 'var(--ink-500)' }}>
          Verifying your campus session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={getLoginForRole(role)} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={getHomeForRole(user.role)} replace />;
  }

  return children;
}
