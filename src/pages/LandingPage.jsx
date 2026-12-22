import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Briefcase,
  Compass,
  DoorOpen,
  CheckCircle2,
  ShieldCheck,
  Building2,
  MapPin,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';

export default function LandingPage() {
  return (
    <div className="page-shell">
      <Navbar showTopStrip={true} />

      <main className="page-main">
        {/* Hero Section */}
        <section className="hero">
          <img
            src="/images/aitam-campus.jpg"
            alt=""
            aria-hidden="true"
            className="hero-bg-image"
          />
          <div className="hero-pattern" aria-hidden="true" />
          <div className="hero-gradient-overlay" aria-hidden="true" />

          <div className="container hero-grid">
            <div>
              <span className="hero-eyebrow">
                <Sparkles size={14} />
                Unified Digital Campus Portal
              </span>

              <h1 className="hero-title">AITAM Smart Campus System</h1>

              <p className="hero-college-name">
                Aditya Institute of Technology and Management
              </p>

              <p className="hero-description">
                A centralized, modern campus platform connecting students, faculty, and
                administrators across AITAM Tekkali. Access dedicated role-based portals for QR
                campus navigation and real-time faculty cabin availability.
              </p>

              <div className="hero-actions">
                <Link to="/student/login" className="btn btn-light btn-lg">
                  <GraduationCap size={20} />
                  <span>Student Login</span>
                </Link>
                <Link to="/faculty/login" className="btn btn-outline-light btn-lg">
                  <Briefcase size={20} />
                  <span>Faculty Login</span>
                </Link>
                <Link to="/admin/login" className="btn btn-outline-light btn-lg">
                  <ShieldCheck size={20} />
                  <span>Admin Panel</span>
                </Link>
              </div>

              <div className="hero-meta-row">
                <div className="hero-meta-item">
                  <span className="hero-meta-value">NAAC &apos;A+&apos;</span>
                  <span className="hero-meta-label">Accredited Institution</span>
                </div>
                <div className="hero-meta-item">
                  <span className="hero-meta-value">Est. 2001</span>
                  <span className="hero-meta-label">Autonomous • JNTU-GV</span>
                </div>
                <div className="hero-meta-item">
                  <span className="hero-meta-value">50 Acres</span>
                  <span className="hero-meta-label">Tekkali Green Campus</span>
                </div>
              </div>
            </div>

            <div className="hero-visual-card">
              <div className="hero-photo-wrap">
                <img
                  src="/images/aitam-campus.jpg"
                  alt="Aditya Institute of Technology and Management campus building"
                  className="hero-photo"
                />
                <span className="hero-photo-badge">
                  <MapPin size={13} />
                  AITAM Campus, Tekkali
                </span>
              </div>

              <div className="hero-card-body">
                <div className="hero-card-heading">Smart Campus Modules</div>
                <div className="hero-portal-list">
                  <div className="hero-portal-row">
                    <div className="hero-portal-row-left">
                      <span className="hero-portal-icon">
                        <Compass size={17} />
                      </span>
                      <div>
                        <div className="hero-portal-title">College Navigation</div>
                        <div className="hero-portal-sub">Blocks, labs &amp; indoor wayfinding</div>
                      </div>
                    </div>
                    <span className="badge badge-teal">Active</span>
                  </div>

                  <div className="hero-portal-row">
                    <div className="hero-portal-row-left">
                      <span className="hero-portal-icon">
                        <DoorOpen size={17} />
                      </span>
                      <div>
                        <div className="hero-portal-title">Faculty Cabin Status</div>
                        <div className="hero-portal-sub">Live cabin availability updates</div>
                      </div>
                    </div>
                    <span className="badge badge-teal">Active</span>
                  </div>

                  <div className="hero-portal-row">
                    <div className="hero-portal-row-left">
                      <span className="hero-portal-icon">
                        <ShieldCheck size={17} />
                      </span>
                      <div>
                        <div className="hero-portal-title">Admin Console</div>
                        <div className="hero-portal-sub">Accounts, QR codes &amp; database</div>
                      </div>
                    </div>
                    <span className="badge badge-teal">Active</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules Overview */}
        <section id="modules" className="section">
          <div className="container">
            <div className="section-header section-header-center">
              <span className="section-eyebrow">Platform Architecture</span>
              <h2 className="section-title">Designed for a Connected Campus</h2>
              <p className="section-subtitle">
                Secure database-backed authentication powers dedicated student, faculty, and admin
                portals for seamless campus wayfinding and live cabin visibility.
              </p>
            </div>

            <div className="cards-grid-3">
              <article className="info-card">
                <div className="icon-box icon-box-lg">
                  <Compass size={26} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h3>College Navigation</h3>
                  <span className="badge badge-teal">Active</span>
                </div>
                <p>
                  Guided navigation across AITAM academic blocks, laboratories, seminar halls,
                  libraries, and administrative offices for students and faculty.
                </p>
              </article>

              <article className="info-card">
                <div className="icon-box icon-box-lg">
                  <DoorOpen size={26} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h3>Faculty Cabin Status</h3>
                  <span className="badge badge-teal">Active</span>
                </div>
                <p>
                  Faculty can broadcast availability from their dashboard while students view
                  current cabin status, block details, and office-hour notes before visiting.
                </p>
              </article>

              <article className="info-card">
                <div className="icon-box icon-box-lg">
                  <ShieldCheck size={26} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <h3>Admin Management</h3>
                  <span className="badge badge-teal">Active</span>
                </div>
                <p>
                  Manage student and faculty accounts, campus QR codes, departments, real-time
                  cabin monitoring, and SQLite database backups in one place.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Dedicated Portals Band */}
        <section id="portals" className="section section-white">
          <div className="container">
            <div className="section-header">
              <span className="section-eyebrow">Role-Based Access</span>
              <h2 className="section-title">Choose Your Campus Portal</h2>
              <p className="section-subtitle">
                Students, faculty, and administrators sign in through dedicated portals backed by
                SQLite database records and secure HTTP-only sessions.
              </p>
            </div>

            <div className="cards-grid-3">
              <div className="portal-card portal-card-accent">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <div className="icon-box icon-box-lg">
                      <GraduationCap size={28} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.22rem', color: 'var(--navy-900)' }}>Student Portal</h3>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                        Sign in with Student ID
                      </span>
                    </div>
                  </div>
                  <span className="badge badge-teal">Active</span>
                </div>

                <ul className="portal-feature-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>College Navigation &amp; Campus Blueprint</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Live Faculty Cabin Availability</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Campus Blueprint &amp; Block Routes</span>
                  </li>
                </ul>

                <Link to="/student/login" className="btn btn-primary btn-lg">
                  <span>Student Login</span>
                  <ArrowRight size={18} />
                </Link>
              </div>

              <div className="portal-card portal-card-navy">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <div className="icon-box icon-box-lg icon-box-navy">
                      <Briefcase size={26} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.22rem', color: 'var(--navy-900)' }}>Faculty Portal</h3>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                        Sign in with Faculty ID
                      </span>
                    </div>
                  </div>
                  <span className="badge badge-teal">Active</span>
                </div>

                <ul className="portal-feature-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Faculty Cabin Activation</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Real-Time Availability Broadcast</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>College Navigation &amp; QR Map</span>
                  </li>
                </ul>

                <Link to="/faculty/login" className="btn btn-secondary btn-lg">
                  <span>Faculty Login</span>
                  <ArrowRight size={18} />
                </Link>
              </div>

              <div className="portal-card portal-card-navy">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <div className="icon-box icon-box-lg icon-box-navy">
                      <ShieldCheck size={26} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.22rem', color: 'var(--navy-900)' }}>Admin Panel</h3>
                      <span style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                        Create accounts &amp; manage campus
                      </span>
                    </div>
                  </div>
                  <span className="badge badge-teal">Active</span>
                </div>

                <ul className="portal-feature-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Create Student &amp; Faculty Accounts</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Manage Locations &amp; QR Codes</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Database Viewer &amp; Backups</span>
                  </li>
                </ul>

                <Link to="/admin/login" className="btn btn-primary btn-lg">
                  <span>Admin Panel</span>
                  <ArrowRight size={18} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Institutional Trust / About Section */}
        <section id="about" className="section">
          <div className="container">
            <div className="cards-grid-3">
              <div className="info-card">
                <div className="icon-box">
                  <Building2 size={22} />
                </div>
                <h3>About AITAM</h3>
                <p>
                  Established in 2001 by the Sri Aditya Educational Society in Tekkali, Srikakulam,
                  AITAM offers AICTE-approved UG, PG, and Diploma programs across a serene 50-acre
                  campus.
                </p>
              </div>

              <div className="info-card">
                <div className="icon-box">
                  <ShieldCheck size={22} />
                </div>
                <h3>Secure Authentication</h3>
                <p>
                  Built with scrypt salted password hashing, SHA-256 hashed server-side sessions,
                  strict role separation, and HTTP-only cookies stored in a relational SQLite
                  database.
                </p>
              </div>

              <div className="info-card">
                <div className="icon-box">
                  <GraduationCap size={22} />
                </div>
                <h3>Built to Expand</h3>
                <p>
                  Modular routes, isolated API layers, and structured student/faculty profiles allow
                  QR navigation and live cabin status modules to operate cleanly.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
