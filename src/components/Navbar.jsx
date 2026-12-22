import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, GraduationCap, Briefcase, ShieldCheck, MapPin, Award } from 'lucide-react';
import AitamLogo from './AitamLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar({ showTopStrip = true }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const isHome = location.pathname === '/';

  const dashboardHref =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'faculty'
        ? '/faculty/dashboard'
        : '/student/dashboard';
  const dashboardLabel =
    user?.role === 'admin'
      ? 'Admin Console'
      : user?.role === 'faculty'
        ? 'Faculty Dashboard'
        : 'Student Dashboard';

  return (
    <>
      {showTopStrip && (
        <div className="top-strip">
          <div className="container top-strip-inner">
            <div className="top-strip-items">
              <span className="top-strip-item">
                <MapPin size={13} />
                K. Kotturu, Tekkali, Srikakulam Dist., Andhra Pradesh – 532201
              </span>
              <span className="top-strip-item">
                <Award size={13} />
                Autonomous Institution • Affiliated to JNTU-GV
              </span>
            </div>
            <span className="top-strip-badge">NAAC &apos;A+&apos; Accredited • Est. 2001</span>
          </div>
        </div>
      )}

      <header className="site-header">
        <div className="container site-header-inner">
          <Link to="/" className="brand-link" onClick={() => setMenuOpen(false)}>
            <AitamLogo size={42} variant="light" />
            <div className="brand-text">
              <span className="brand-title">AITAM Smart Campus</span>
              <span className="brand-subtitle">
                Aditya Institute of Technology and Management
              </span>
            </div>
          </Link>

          <nav className="site-nav" aria-label="Primary navigation">
            {isHome && (
              <div className="site-nav-links">
                <a href="#modules" className="nav-link">
                  Modules
                </a>
                <a href="#portals" className="nav-link">
                  Portals
                </a>
                <a href="#about" className="nav-link">
                  About AITAM
                </a>
              </div>
            )}

            {user ? (
              <Link to={dashboardHref} className="btn btn-primary btn-sm">
                Go to {dashboardLabel}
              </Link>
            ) : (
              <>
                <Link to="/student/login" className="btn btn-secondary btn-sm">
                  <GraduationCap size={16} />
                  Student Login
                </Link>
                <Link to="/faculty/login" className="btn btn-primary btn-sm">
                  <Briefcase size={16} />
                  Faculty Login
                </Link>
                <Link to="/admin/login" className="btn btn-secondary btn-sm">
                  <ShieldCheck size={16} />
                  Admin Panel
                </Link>
              </>
            )}
          </nav>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
          {isHome && (
            <>
              <a href="#modules" className="nav-link" onClick={() => setMenuOpen(false)}>
                Smart Campus Modules
              </a>
              <a href="#portals" className="nav-link" onClick={() => setMenuOpen(false)}>
                Login Portals
              </a>
              <a href="#about" className="nav-link" onClick={() => setMenuOpen(false)}>
                About AITAM
              </a>
            </>
          )}
          {user ? (
            <Link
              to={dashboardHref}
              className="btn btn-primary btn-block"
              onClick={() => setMenuOpen(false)}
            >
              Go to {dashboardLabel}
            </Link>
          ) : (
            <>
              <Link
                to="/student/login"
                className="btn btn-secondary btn-block"
                onClick={() => setMenuOpen(false)}
              >
                <GraduationCap size={16} />
                Student Login
              </Link>
              <Link
                to="/faculty/login"
                className="btn btn-primary btn-block"
                onClick={() => setMenuOpen(false)}
              >
                <Briefcase size={16} />
                Faculty Login
              </Link>
              <Link
                to="/admin/login"
                className="btn btn-secondary btn-block"
                onClick={() => setMenuOpen(false)}
              >
                <ShieldCheck size={16} />
                Admin Panel
              </Link>
            </>
          )}
        </div>
      </header>
    </>
  );
}
