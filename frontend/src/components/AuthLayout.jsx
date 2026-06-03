import { Shield, FileSearch, AlertTriangle, Sparkles } from 'lucide-react';

const AuthLayout = ({ children, title, subtitle }) => (
  <div className="auth-shell">
    <div className="auth-hero glass-panel">
      <div className="auth-hero__blob1" />
      <div className="auth-hero__blob2" />
      <div>
        <div className="auth-hero__brand">
          <div className="auth-hero__logo">
            <Shield color="#fff" size={28} />
          </div>
          <div>
            <h1 className="navbar__title" style={{ fontSize: '1.5rem' }}>Contract Intel</h1>
            <p className="text-sm text-muted">AI-powered contract intelligence</p>
          </div>
        </div>
        <h2 className="auth-hero__headline">
          Understand every clause.
          <span className="gradient-text" style={{ display: 'block', marginTop: '0.5rem' }}>
            Before you sign.
          </span>
        </h2>
        <p className="auth-hero__desc">
          Extract risks, spot missing terms, and get plain-English summaries — built for legal and business teams.
        </p>
        <ul className="auth-hero__features">
          {[
            { icon: FileSearch, text: 'Automatic clause extraction from PDFs' },
            { icon: AlertTriangle, text: 'Risk scoring with red-flag dashboard' },
            { icon: Sparkles, text: 'Ask AI anything about your contract' },
          ].map(({ icon: Icon, text }) => (
            <li key={text}>
              <span className="auth-hero__feature-icon">
                <Icon size={18} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted">© Contract Intel · For review purposes only, not legal advice</p>
    </div>

    <div className="auth-form-side">
      <div className="auth-form-wrap">
        <div className="auth-mobile-brand">
          <Shield className="icon-primary" size={32} />
          <span className="navbar__title">Contract Intel</span>
        </div>
        {title && (
          <div className="auth-form-header">
            <h2 className="page-title" style={{ fontSize: '1.5rem' }}>{title}</h2>
            {subtitle && <p className="text-muted mt-2">{subtitle}</p>}
          </div>
        )}
        <div className="glass-panel auth-form-card">{children}</div>
      </div>
    </div>
  </div>
);

export default AuthLayout;
