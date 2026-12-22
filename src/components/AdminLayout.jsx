import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Briefcase,
  Building2,
  MapPin,
  QrCode,
  DoorOpen,
  Database,
  Settings,
  LogOut,
  Menu,
  X,
  Home,
} from 'lucide-react';
import AitamLogo from './AitamLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export const ADMIN_NAV_ITEMS = [
  { label: 'Reports & Analytics', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Student Management', to: '/admin/students', icon: GraduationCap },
  { label: 'Faculty Management', to: '/admin/faculty', icon: Briefcase },
  { label: 'Departments & Academics', to: '/admin/academics', icon: Building2 },
  { label: 'Locations & QR Codes', to: '/admin/navigation', icon: MapPin },
  { label: 'Print QR Signage', to: '/admin/navigation/print-qr', icon: QrCode },
  { label: 'Faculty Cabin Monitor', to: '/admin/cabin-monitoring', icon: DoorOpen },
  { label: 'Database Viewer', to: '/admin/database', icon: Database },
  { label: 'System Settings', to: '/admin/settings', icon: Settings },
];

export default function AdminLayout({ pageTitle, headerActions = null, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="portal-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`portal-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Admin Portal navigation">
        <div className="portal-sidebar-brand">
          <Link to="/admin/dashboard" className="brand-link" onClick={() => setSidebarOpen(false)}>
            <AitamLogo size={38} variant="dark" />
            <div className="brand-text">
              <span className="brand-title" style={{ color: '#fff', fontSize: '0.98rem' }}>
                AITAM Smart Campus
              </span>
              <span className="brand-subtitle" style={{ color: 'rgba(191,219,254,0.82)' }}>
                Admin Console
              </span>
            </div>
          </Link>
        </div>

        <span className="portal-role-pill">Administrator</span>

        <nav className="portal-nav" style={{ overflowY: 'auto' }}>
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin/navigation'}
                className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <Link
            to="/"
            className="portal-nav-link"
            style={{ marginTop: '0.45rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.85rem' }}
          >
            <Home size={17} />
            <span>College Homepage</span>
          </Link>
        </nav>

        <div className="portal-sidebar-footer">
          <div className="sidebar-user-card">
            <div className="sidebar-avatar">AD</div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.fullName}</div>
              <div className="sidebar-user-id">{user?.externalId}</div>
            </div>
          </div>

          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div className="portal-topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label="Toggle admin navigation"
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <span className="portal-topbar-title">{pageTitle}</span>
          </div>
          <div className="portal-topbar-right">
            {headerActions}
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleLogout}>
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
