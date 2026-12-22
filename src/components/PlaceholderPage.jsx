import { Link } from 'react-router-dom';
import { ArrowLeft, Info, CheckCircle2, Layers } from 'lucide-react';

export default function PlaceholderPage({
  icon: Icon,
  title,
  subtitle,
  phaseBadge,
  backTo,
  backLabel,
  plannedFeatures = [],
  previewTitle,
  previewDescription,
  integrationNote,
  contextMeta = [],
}) {
  return (
    <div>
      <Link to={backTo} className="auth-back-link" style={{ marginBottom: '1.15rem' }}>
        <ArrowLeft size={16} />
        <span>{backLabel}</span>
      </Link>

      <section className="placeholder-hero">
        <div className="placeholder-hero-head">
          <div className="placeholder-hero-title-group">
            <div className="icon-box icon-box-lg icon-box-navy">
              <Icon size={26} />
            </div>
            <div>
              <h1>{title}</h1>
              <p style={{ color: 'var(--ink-500)', fontSize: '0.96rem', maxWidth: '60ch' }}>
                {subtitle}
              </p>
            </div>
          </div>

          <span className="badge badge-amber">{phaseBadge}</span>
        </div>

        {contextMeta.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.9rem' }}>
            {contextMeta.map((item) => (
              <span key={item.label} className="badge badge-blue">
                {item.label}: {item.value}
              </span>
            ))}
          </div>
        )}

        <div className="placeholder-banner-note" role="note">
          <Info size={19} />
          <div>
            <strong>Phase 1 Placeholder Module:</strong> {integrationNote}
          </div>
        </div>
      </section>

      <div className="placeholder-grid">
        <section className="preview-panel">
          <h2>
            <CheckCircle2 size={18} style={{ color: 'var(--blue-700)' }} />
            Planned Capabilities
          </h2>
          <ul className="roadmap-list">
            {plannedFeatures.map((feature) => (
              <li key={feature}>
                <CheckCircle2 size={16} />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="preview-panel">
          <h2>
            <Layers size={18} style={{ color: 'var(--blue-700)' }} />
            Module Workspace Preview
          </h2>
          <div className="wireframe-card">
            <div className="icon-box icon-box-lg">
              <Icon size={26} />
            </div>
            <h3>{previewTitle}</h3>
            <p>{previewDescription}</p>
            <span className="badge badge-blue">Architecture Ready • API Slot Reserved</span>
          </div>
        </section>
      </div>
    </div>
  );
}
