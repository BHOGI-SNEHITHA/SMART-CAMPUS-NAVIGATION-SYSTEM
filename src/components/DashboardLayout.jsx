import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, LayoutDashboard, Home } from 'lucide-react';
import AitamLogo from './AitamLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function getInitials(name = '') {
  const parts = name
    .replace(/^(Dr\.|Prof\.|Sri\.|Mr\.|Ms\.|Mrs\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardLayout({ role, pageTitle, navItems, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isFaculty = role === 'faculty';
  const roleLabel = isFaculty ? 'Faculty Portal' : 'Student Portal';
  const loginRedirect = isFaculty ? '/faculty/login' : '/student/login';
  const dashboardPath = isFaculty ? '/faculty/dashboard' : '/student/dashboard';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate(loginRedirect, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="portal-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label={`${roleLabel} navigation`}>
        <div className="portal-sidebar-brand">
          <Link to={dashboardPath} className="brand-link" onClick={() => setSidebarOpen(false)}>
            <AitamLogo size={38} variant="dark" />
            <div className="brand-text">
              <span className="brand-title" style={{ color: '#fff', fontSize: '0.98rem' }}>
                AITAM Smart Campus
              </span>
              <span className="brand-subtitle" style={{ color: 'rgba(191,219,254,0.82)' }}>
                Tekkali • Autonomous
              </span>
            </div>
          </Link>
        </div>

        <span className="portal-role-pill">{roleLabel}</span>

        <nav className="portal-nav">
          <NavLink
            to={dashboardPath}
            end
            className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <Link
            to="/"
            className="portal-nav-link"
            style={{ marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.95rem' }}
            onClick={() => setSidebarOpen(false)}
          >
            <Home size={18} />
            <span>College Homepage</span>
          </Link>
        </nav>

        <div className="portal-sidebar-footer">
          <div className="sidebar-user-card">
            <div className="sidebar-avatar">{getInitials(user?.fullName)}</div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.fullName}</div>
              <div className="sidebar-user-id">{user?.externalId}</div>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={16} />
            <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div className="portal-topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <span className="portal-topbar-title">{pageTitle}</span>
          </div>

          <div className="portal-topbar-right">
            <span className="badge badge-blue">{user?.externalId}</span>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
}
