import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function FeatureCard({ icon: Icon, title, description, to, badgeText, ctaText }) {
  return (
    <article className="feature-card">
      <div className="feature-card-top">
        <div className="icon-box icon-box-lg">
          <Icon size={26} />
        </div>
        {badgeText && (
          <span
            className={`badge ${
              badgeText.toLowerCase().includes('active') ? 'badge-teal' : 'badge-amber'
            }`}
          >
            {badgeText}
          </span>
        )}
      </div>

      <h3>{title}</h3>
      <p>{description}</p>

      <Link to={to} className="feature-card-cta">
        <span>{ctaText || 'Open Module'}</span>
        <ArrowRight size={17} />
      </Link>
    </article>
  );
}
