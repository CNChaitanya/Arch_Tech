import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';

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
    <div className="center-page">
      <form className="card stack" onSubmit={submit}>
        <h2 style={{ margin: 0 }}>Sign in to Arch Tech</h2>
        {err && <div className="error-banner">{err}</div>}
        <div>
          <label>Email</label>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div>
          <label>Password</label>
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="muted small">
          Don't have an account? <a href="/signup">Create one</a>
        </div>
      </form>
    </div>
  );
}
