import { useEffect } from 'react';
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth.js';
import { Api } from './api.js';
import { useToasts } from './toast.js';
import { Login } from './routes/Login.jsx';
import { Signup } from './routes/Signup.jsx';
import { DesignerDashboard } from './routes/DesignerDashboard.jsx';
import { ClientDashboard } from './routes/ClientDashboard.jsx';
import { ProjectView } from './routes/ProjectView.jsx';
import { Editor } from './routes/Editor.jsx';

// Module-scoped guard. React StrictMode intentionally mounts effects twice in
// dev; without this the second POST /auth/refresh runs with a cookie the first
// already rotated → 401 → user gets kicked to /login on every hard reload.
let bootstrapPromise = null;

export function App() {
  const { user, ready, markReady, setSession, logout, memberships } = useAuth();

  // Bootstrap: try to refresh the session on first mount. If cookie is valid we
  // land signed-in; otherwise we drop the user on /login. The dedupe is
  // module-scoped so StrictMode's double-invoke shares one in-flight promise.
  useEffect(() => {
    if (!bootstrapPromise) {
      bootstrapPromise = (async () => {
        try {
          const r = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' });
          if (!r.ok) throw new Error('no session');
          const { accessToken } = await r.json();
          useAuth.getState().setAccessToken(accessToken);
          const me = await Api.me();
          return { user: me.user, accessToken, memberships: me.memberships };
        } catch { return null; }
      })();
    }
    let mounted = true;
    bootstrapPromise.then((result) => {
      if (!mounted) return;
      if (result) setSession(result);
      else markReady();
    });
    return () => { mounted = false; };
  }, [markReady, setSession]);

  if (!ready) {
    return <div className="center-page"><div className="muted">Loading…</div></div>;
  }

  // A fresh account has no memberships yet — treat them as a designer so they
  // can create their first project. A user is "client-only" only if they have
  // memberships and none are designer.
  const isDesigner = memberships.length === 0 || memberships.some(m => m.role === 'designer');

  return (
    <div className="app-shell">
      {user && (
        <header className="app-header">
          <div className="brand">◧ Arch Tech</div>
          <nav>
            <Link to="/">Dashboard</Link>
          </nav>
          <div className="grow" />
          <div className="muted small">{user.displayName} · {user.email}</div>
          <button onClick={async () => { try { await Api.logout(); } catch {} logout(); }}>
            Log out
          </button>
        </header>
      )}
      <main className="app-body" style={{ padding: user ? undefined : 0 }}>
        <Routes>
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/signup" element={<PublicOnly><Signup /></PublicOnly>} />
          <Route path="/" element={<RequireAuth>{isDesigner ? <DesignerDashboard /> : <ClientDashboard />}</RequireAuth>} />
          <Route path="/projects/:projectId" element={<RequireAuth><ProjectView /></RequireAuth>} />
          <Route path="/projects/:projectId/edit/:floorId?" element={<RequireAuth><Editor /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Toaster />
    </div>
  );
}

function RequireAuth({ children }) {
  const user = useAuth(s => s.user);
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}
function PublicOnly({ children }) {
  const user = useAuth(s => s.user);
  if (user) return <Navigate to="/" replace />;
  return children;
}

function Toaster() {
  const items = useToasts(s => s.items);
  const dismiss = useToasts(s => s.dismiss);
  return (
    <div className="toast-container">
      {items.map(t => (
        <div key={t.id} className={`toast ${t.kind}`} onClick={() => dismiss(t.id)}>{t.msg}</div>
      ))}
    </div>
  );
}
