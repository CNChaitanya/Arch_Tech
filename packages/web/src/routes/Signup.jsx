import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';

export function Signup() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const inviteToken = params.get('invite');
  const setSession = useAuth(s => s.setSession);
  const [preview, setPreview] = useState(null);
  const [previewErr, setPreviewErr] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!inviteToken) return;
    Api.invitePreview(inviteToken)
      .then(setPreview)
      .catch(e => setPreviewErr(e.message));
  }, [inviteToken]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await Api.signup({ email, password, displayName, inviteToken });
      setSession({ user: r.user, accessToken: r.accessToken, memberships: r.memberships });
      // Clients who signed up via invite land on the onboarding page first.
      const isClient = r.memberships.length > 0 && r.memberships.every(m => m.role === 'client');
      nav(isClient ? '/onboarding' : '/', { replace: true });
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="center-page">
      <form className="card stack" onSubmit={submit}>
        <h2 style={{ margin: 0 }}>Create an Arch Tech account</h2>
        {inviteToken && preview && preview.valid && (
          <div className="muted small">
            You've been invited to join <b>{preview.projectName}</b> as a <b>{preview.role}</b>.
          </div>
        )}
        {inviteToken && preview && !preview.valid && (
          <div className="error-banner">
            This invite is {preview.consumed ? 'already used' : 'expired'}. You can still create a
            designer account and start your own project.
          </div>
        )}
        {inviteToken && previewErr && (
          <div className="error-banner">Invite lookup failed: {previewErr}</div>
        )}
        {err && <div className="error-banner">{err}</div>}
        <div>
          <label>Display name</label>
          <input required value={displayName} onChange={e => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label>Email</label>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div>
          <label>Password (min 8)</label>
          <input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <button className="primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <div className="muted small">
          Already registered? <a href="/login">Sign in</a>
        </div>
      </form>
    </div>
  );
}
