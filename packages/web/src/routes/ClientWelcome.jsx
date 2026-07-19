import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';

// First-run experience for a newly-signed-up client, before they land in the
// project view. Explains what they can and can't do, links into their project.
//
// Displayed on /onboarding. App.jsx redirects a fresh client here after signup;
// they can also revisit it via the "How to use this" link in the dashboard.

export function ClientWelcome() {
  const nav = useNavigate();
  const user = useAuth(s => s.user);
  const memberships = useAuth(s => s.memberships);
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    Api.listProjects().then(r => setProjects(r.projects)).catch(() => {});
  }, []);

  const project = projects[0] || memberships.find(m => m.role === 'client');
  const projectId = project?.id || project?.projectId;

  return (
    <div className="welcome-shell">
      <div className="welcome-card card hero stack" style={{ gap: 'var(--space-5)' }}>
        <div>
          <div className="landing-eyebrow" style={{ color: 'var(--clay)' }}>Welcome</div>
          <h1 className="display" style={{ fontSize: '2.5rem', margin: 'var(--space-2) 0 0' }}>
            Hi {user?.displayName?.split(' ')[0] || 'there'} — glad you're here.
          </h1>
          <p className="muted" style={{ marginTop: 'var(--space-3)' }}>
            Your designer added you to <b style={{ color: 'var(--text-primary)' }}>
              {projects[0]?.name || 'their project'}
            </b>. Here's what you can do from your side.
          </p>
        </div>

        <div className="welcome-grid">
          <WelcomeCapability icon="👁"
            title="Review the plan"
            body="Open the project to see the current 2D floor plan and a live 3D preview. Rotate, zoom, and walk through it — no login needed after this one." />
          <WelcomeCapability icon="💬"
            title="Leave feedback"
            body="Every floor has its own comment thread. Note what you love, ask for changes, and mark things resolved once they're done." />
          <WelcomeCapability icon="🔒"
            title="You can't accidentally break anything"
            body="Your account is read-only on this project — you can view and comment, but only the designer can edit the drawings." />
          <WelcomeCapability icon="🔔"
            title="Notifications"
            body="You'll be notified when the designer updates the plan or replies to a comment. Manage these under Settings." />
        </div>

        <div className="row" style={{ gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          {projectId ? (
            <button className="primary" onClick={() => nav(`/projects/${projectId}`)}>
              Open my project →
            </button>
          ) : (
            <button onClick={() => nav('/')}>Go to dashboard</button>
          )}
          <Link to="/settings" className="ghost" style={{
            padding: 'var(--space-3) var(--space-5)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--r-2)',
            color: 'var(--text-primary)',
            textDecoration: 'none'
          }}>Notification preferences</Link>
        </div>
      </div>

      <style>{welcomeStyles}</style>
    </div>
  );
}

function WelcomeCapability({ icon, title, body }) {
  return (
    <div className="welcome-cap">
      <div className="welcome-cap-icon">{icon}</div>
      <div>
        <div className="welcome-cap-title">{title}</div>
        <div className="welcome-cap-body">{body}</div>
      </div>
    </div>
  );
}

const welcomeStyles = /* css */`
.welcome-shell {
  min-height: calc(100vh - 60px);
  display: grid; place-items: center;
  padding: var(--space-5) var(--space-4);
  background: var(--surface-0);
}
.welcome-card {
  max-width: 780px; width: 100%;
  padding: var(--space-7);
}
@media (max-width: 720px) { .welcome-card { padding: var(--space-5); } }
.welcome-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-4);
}
@media (max-width: 620px) { .welcome-grid { grid-template-columns: 1fr; } }
.welcome-cap {
  display: flex; gap: var(--space-3);
  padding: var(--space-3);
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-3);
}
.welcome-cap-icon {
  width: 36px; height: 36px;
  display: grid; place-items: center;
  background: var(--ink-quiet);
  color: var(--ink);
  border-radius: var(--r-pill);
  font-size: 1rem;
  flex-shrink: 0;
}
.welcome-cap-title { font-weight: 600; color: var(--text-primary); margin-bottom: 2px; }
.welcome-cap-body { color: var(--text-secondary); font-size: 0.875rem; line-height: 1.45; }
`;
