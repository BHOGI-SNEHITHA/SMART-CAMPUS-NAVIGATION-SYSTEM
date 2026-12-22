import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import CampusNavigationView from '../components/CampusNavigationView.jsx';

/**
 * Direct QR-scan landing page (/navigate?loc=CODE and /navigate/:code).
 * Opens immediately when a student scans a physical AITAM campus QR code,
 * automatically identifying the scanned location as the starting point.
 */
export default function QrNavigatePage() {
  const { code } = useParams();

  return (
    <div className="page-shell">
      <Navbar showTopStrip={false} />
      <main className="page-main">
        <div className="container" style={{ paddingTop: '1.75rem', paddingBottom: '3rem' }}>
          <CampusNavigationView routeCodeParam={code || ''} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
