import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';

export default function NotFoundPage() {
  return (
    <div className="page-shell">
      <Navbar showTopStrip={false} />
      <main
        className="page-main"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '4rem 1.5rem',
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: '460px' }}>
          <div className="icon-box icon-box-lg" style={{ margin: '0 auto 1.25rem' }}>
            <Compass size={28} />
          </div>
          <h1 style={{ fontSize: '2rem', color: 'var(--navy-900)', marginBottom: '0.6rem' }}>
            Page Not Found
          </h1>
          <p style={{ color: 'var(--ink-500)', marginBottom: '1.75rem' }}>
            The campus portal page you are looking for does not exist or has moved.
          </p>
          <Link to="/" className="btn btn-primary">
            <ArrowLeft size={16} />
            <span>Return to Homepage</span>
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
