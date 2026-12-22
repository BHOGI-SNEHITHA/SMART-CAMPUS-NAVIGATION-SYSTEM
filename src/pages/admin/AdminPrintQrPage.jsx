import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Printer, AlertCircle } from 'lucide-react';
import AitamLogo from '../../components/AitamLogo.jsx';
import { api } from '../../api/client.js';
import { getCategoryMeta } from '../../utils/navigationMeta.js';

/**
 * Print-ready QR Code signage sheet for physical installation across AITAM campus.
 */
export default function AdminPrintQrPage() {
  const [searchParams] = useSearchParams();
  const baseUrl = searchParams.get('baseUrl') || window.location.origin;

  const [items, setItems] = useState([]);
  const [resolvedBase, setResolvedBase] = useState(baseUrl);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getAdminQrBatch(baseUrl)
      .then((res) => {
        if (!active) return;
        setItems(res.items || []);
        setResolvedBase(res.baseUrl || baseUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to generate printable QR batch.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [baseUrl]);

  return (
    <div className="print-sheet-page">
      <div className="print-toolbar no-print">
        <div className="container print-toolbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Link to="/admin/navigation" className="btn btn-secondary btn-sm">
              <ArrowLeft size={15} /> Back to Admin Manager
            </Link>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-500)' }}>
              Encoding URL: <code>{resolvedBase}/navigate?loc=&lt;ID&gt;</code>
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Print QR Sheet ({items.length} cards)
          </button>
        </div>
      </div>

      <div className="container" style={{ paddingTop: '1.75rem', paddingBottom: '3rem' }}>
        {loading && (
          <div className="nav-loading-card">
            <div className="spinner" />
            <p style={{ color: 'var(--ink-500)' }}>Generating high-resolution QR signage...</p>
          </div>
        )}

        {error && (
          <div className="alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && (
          <div className="qr-print-grid">
            {items.map(({ location, dataUrl }) => {
              const meta = getCategoryMeta(location.category);
              return (
                <article key={location.id} className="qr-signage-card">
                  <div className="qr-signage-header">
                    <AitamLogo size={30} variant="dark" />
                    <div>
                      <div className="qr-signage-brand">AITAM SMART CAMPUS</div>
                      <div className="qr-signage-college">
                        Aditya Institute of Technology &amp; Management
                      </div>
                    </div>
                  </div>

                  <div className="qr-signage-body">
                    <span
                      className="badge"
                      style={{ background: meta.bg, color: meta.color, marginBottom: '0.45rem' }}
                    >
                      {meta.label}
                    </span>
                    <h2 className="qr-signage-title">{location.name}</h2>
                    <div className="qr-signage-sub">
                      {location.building ? `${location.building} • ` : ''}
                      {location.floor}
                    </div>

                    <img
                      src={dataUrl}
                      alt={`QR Code for ${location.name}`}
                      className="qr-signage-img"
                    />

                    <div className="qr-signage-code">{location.code}</div>
                    <p className="qr-signage-hint">
                      Scan with your phone camera to set this spot as your starting point
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
