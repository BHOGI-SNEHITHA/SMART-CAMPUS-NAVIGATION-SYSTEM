import { Link } from 'react-router-dom';
import AitamLogo from './AitamLogo.jsx';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '0.9rem' }}>
              <AitamLogo size={40} variant="dark" />
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: '#fff', fontSize: '1.02rem' }}>
                  AITAM Smart Campus System
                </div>
                <div style={{ fontSize: '0.8rem', color: 'rgba(191, 219, 254, 0.85)' }}>
                  Aditya Institute of Technology and Management
                </div>
              </div>
            </div>
            <p style={{ fontSize: '0.87rem', lineHeight: 1.65, maxWidth: '42ch' }}>
              K. Kotturu, Tekkali, Srikakulam District, Andhra Pradesh – 532201. An Autonomous
              Institution approved by AICTE, accredited by NAAC with &apos;A+&apos; Grade, and
              affiliated to JNTU-GV.
            </p>
          </div>

          <div>
            <h4 className="footer-heading">Portals</h4>
            <ul className="footer-links">
              <li>
                <Link to="/">Homepage</Link>
              </li>
              <li>
                <Link to="/student/login">Student Login</Link>
              </li>
              <li>
                <Link to="/faculty/login">Faculty Login</Link>
              </li>
              <li>
                <Link to="/navigate">Campus QR Navigation</Link>
              </li>
              <li>
                <Link to="/admin/login">Admin Location &amp; QR Portal</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Platform Roadmap</h4>
            <ul className="footer-links">
              <li>Core Auth &amp; Portals (Active)</li>
              <li>Campus Navigation &amp; QR (Active)</li>
              <li>Faculty Cabin Activation (Active)</li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {year} Aditya Institute of Technology and Management (AITAM). All rights reserved.</span>
          <span>AITAM Smart Campus System</span>
        </div>
      </div>
    </footer>
  );
}
