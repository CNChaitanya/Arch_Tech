import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { DevAccess } from '../components/DevAccess.jsx';
import { AuthShell } from '../components/AuthShell.jsx';

export function Login() {
  const nav = useNavigate();
  const setSession = useAuth(s => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await Api.login({ email, password });
      setSession({ user: r.user, accessToken: r.accessToken, memberships: r.memberships });
      nav('/', { replace: true });
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell
      sheet="A-000·L"
      subtitle="Authenticate"
      title="Sign in."
      footer={
        <div className="auth-foot-row mono">
          <span>No account?</span>
          <Link to="/signup">Draft a new one →</Link>
        </div>
      }
    >
      <form onSubmit={submit} className="auth-form">
        {err && <div className="error-banner">{err}</div>}
        <label className="auth-field">
          <span className="auth-field-k mono">01 · email</span>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@studio.com" />
        </label>
        <label className="auth-field">
          <span className="auth-field-k mono">02 · password</span>
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
        </label>
        <button className="auth-submit" disabled={busy}>
          <span>{busy ? 'Signing in…' : 'Sign in'}</span>
          <span className="auth-submit-arrow" aria-hidden>→</span>
        </button>

        <div className="auth-divider mono"><span>or</span></div>
        <div className="devaccess-inline">
          <DevAccess label="Developer access — skip auth" />
        </div>
      </form>
    </AuthShell>
  );
}
