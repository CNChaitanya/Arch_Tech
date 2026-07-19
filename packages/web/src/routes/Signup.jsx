import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { DevAccess } from '../components/DevAccess.jsx';
import { AuthShell } from '../components/AuthShell.jsx';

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
      const isClient = r.memberships.length > 0 && r.memberships.every(m => m.role === 'client');
      nav(isClient ? '/onboarding' : '/', { replace: true });
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell
      sheet="A-000·S"
      subtitle="Register"
      title="New account."
      footer={
        <div className="auth-foot-row mono">
          <span>Already on file?</span>
          <Link to="/login">Sign in →</Link>
        </div>
      }
    >
      <form onSubmit={submit} className="auth-form">
        {inviteToken && preview && preview.valid && (
          <div className="auth-callout">
            <span className="mono">▸ INVITE</span>
            <div>
              You've been invited to join <b>{preview.projectName}</b> as a <b>{preview.role}</b>.
            </div>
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

        <label className="auth-field">
          <span className="auth-field-k mono">01 · display name</span>
          <input required value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Ilse J." />
        </label>
        <label className="auth-field">
          <span className="auth-field-k mono">02 · email</span>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@studio.com" />
        </label>
        <label className="auth-field">
          <span className="auth-field-k mono">03 · password · min 8</span>
          <input type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
        </label>

        <button className="auth-submit" disabled={busy}>
          <span>{busy ? 'Creating…' : 'Create account'}</span>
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
