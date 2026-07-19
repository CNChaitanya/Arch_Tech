import { useEffect } from 'react';
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from './auth.js';
import { Api } from './api.js';
import { useToasts } from './toast.js';
import { Login } from './routes/Login.jsx';
import { Signup } from './routes/Signup.jsx';
import { DesignerDashboard } from './routes/DesignerDashboard.jsx';
import { ClientDashboard } from './routes/ClientDashboard.jsx';
import { ProjectView } from './routes/ProjectView.jsx';
import { Editor } from './routes/Editor.jsx';
import { Landing } from './routes/Landing.jsx';
import { Settings } from './routes/Settings.jsx';
import { Activity } from './routes/Activity.jsx';
import { ProjectOverview } from './routes/ProjectOverview.jsx';
import { ClientWelcome } from './routes/ClientWelcome.jsx';
import { BootSequence } from './components/BootSequence.jsx';
import { ThemeToggle } from './components/ThemeToggle.jsx';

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
    return <BootSequence />;
  }

  // A fresh account has no memberships yet — treat them as a designer so they
  // can create their first project. A user is "client-only" only if they have
  // memberships and none are designer.
  const isDesigner = memberships.length === 0 || memberships.some(m => m.role === 'designer');

  return (
    <div className="app-shell">
      {user && <AppHeader onLogout={async () => { try { await Api.logout(); } catch {} logout(); }} user={user} />}
      <main className="app-body" style={{ padding: user ? undefined : 0 }}>
        <AnimatedRoutes user={user} isDesigner={isDesigner} />
      </main>
      <Toaster />
    </div>
  );
}

// Route element wrapped in a subtle fade-up. Editor and Landing opt out —
// their own boot animations own the entrance, and we don't want double motion.
function PageMotion({ children }) {
  const reduce = useReducedMotion();
  const loc = useLocation();
  const user = useAuth(s => s.user);
  const skip = loc.pathname === '/' ? !user : /^\/(welcome|projects\/.+\/edit)/.test(loc.pathname);
  if (skip) return children;
  return (
    <motion.div
      key={loc.pathname}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: reduce ? 0.15 : 0.24, ease: [0.2, 0.8, 0.2, 1] }}
      style={{ height: '100%' }}
    >
      {children}
    </motion.div>
  );
}

function AnimatedRoutes({ user, isDesigner }) {
  const loc = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={loc} key={loc.pathname}>
        <Route path="/welcome" element={<Navigate to="/" replace />} />
        <Route path="/login" element={<PublicOnly><PageMotion><Login /></PageMotion></PublicOnly>} />
        <Route path="/signup" element={<PublicOnly><PageMotion><Signup /></PageMotion></PublicOnly>} />
        <Route path="/onboarding" element={<RequireAuth><PageMotion><ClientWelcome /></PageMotion></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth><PageMotion><Settings /></PageMotion></RequireAuth>} />
        <Route path="/activity" element={<RequireAuth><PageMotion><Activity /></PageMotion></RequireAuth>} />
        <Route path="/" element={user ? <PageMotion>{isDesigner ? <DesignerDashboard /> : <ClientDashboard />}</PageMotion> : <Landing />} />
        <Route path="/projects/:projectId" element={<RequireAuth><PageMotion><ProjectOverview /></PageMotion></RequireAuth>} />
        <Route path="/projects/:projectId/design" element={<RequireAuth><PageMotion><ProjectView /></PageMotion></RequireAuth>} />
        <Route path="/projects/:projectId/edit/:floorId?" element={<RequireAuth><Editor /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

function AppHeader({ user, onLogout }) {
  const loc = useLocation();
  const linkClass = (path) =>
    loc.pathname === path || (path !== '/' && loc.pathname.startsWith(path)) ? 'active' : undefined;
  return (
    <header className="app-header">
      <Link to="/" className="brand" style={{ color: 'inherit' }}>◧ Arch Tech</Link>
      <nav>
        <Link to="/"          className={linkClass('/')}>Projects</Link>
        <Link to="/activity"  className={linkClass('/activity')}>Activity</Link>
        <Link to="/settings"  className={linkClass('/settings')}>Settings</Link>
      </nav>
      <div className="grow" />
      <ThemeToggle />
      <div className="muted small" style={{ marginLeft: 'var(--space-3)' }}>
        <b style={{ color: 'var(--text-primary)' }}>{user.displayName}</b>
      </div>
      <button className="ghost" onClick={onLogout}>Log out</button>
    </header>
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
