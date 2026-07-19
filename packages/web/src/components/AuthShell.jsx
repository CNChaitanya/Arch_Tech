import { Link } from 'react-router-dom';

// Shared frame for /login and /signup. Wraps the form in a drafting-sheet
// aesthetic that matches the Landing: title block, sheet number, corner
// registration marks, muted blueprint grid.
export function AuthShell({ sheet, title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-grid" aria-hidden />

      <Link to="/welcome" className="auth-brand">
        <span aria-hidden>◧</span>
        <span>Arch Tech</span>
        <span className="auth-brand-tag mono">v2</span>
      </Link>

      <div className="auth-sheet">
        <span className="auth-corner tl" aria-hidden />
        <span className="auth-corner tr" aria-hidden />
        <span className="auth-corner bl" aria-hidden />
        <span className="auth-corner br" aria-hidden />

        <div className="auth-titleblock">
          <div className="auth-titleblock-cell">
            <em>Sheet</em>
            <b>{sheet}</b>
          </div>
          <div className="auth-titleblock-cell">
            <em>Rev</em>
            <b>2026.07 · C</b>
          </div>
          <div className="auth-titleblock-cell">
            <em>Status</em>
            <b><span className="auth-pulse" /> preview</b>
          </div>
        </div>

        <header className="auth-head">
          <div className="auth-eyebrow mono">{sheet} · {subtitle}</div>
          <h1 className="auth-title">{title}</h1>
        </header>

        <div className="auth-body">
          {children}
        </div>

        {footer && <div className="auth-foot">{footer}</div>}
      </div>

      <div className="auth-page-foot mono">
        <span>◧ Arch Tech</span>
        <span className="auth-dot" />
        <span>drafting-first architectural design</span>
      </div>
    </div>
  );
}
