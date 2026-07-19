import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';

// Dev-only bypass. The backend guards the endpoint with NODE_ENV so a
// production build has nothing to hit even if the button renders.
export function DevAccess({ variant = 'ghost', label }) {
  const nav = useNavigate();
  const setSession = useAuth(s => s.setSession);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  async function go() {
    setBusy(true); setErr(null);
    try {
      const r = await Api.devLogin();
      setSession({ user: r.user, accessToken: r.accessToken, memberships: r.memberships });
      nav('/', { replace: true });
    } catch (e) {
      setErr(e.message || 'dev-login unavailable');
      setBusy(false);
    }
  }

  const text = label || (busy ? 'Unlocking…' : 'Developer access');
  return (
    <div className="devaccess">
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={`devaccess-btn devaccess-${variant}`}
        aria-label="Bypass authentication (development)"
      >
        <span className="devaccess-tag">DEV</span>
        <span>{text}</span>
        <span className="devaccess-arrow" aria-hidden>↗</span>
      </button>
      {err && <div className="devaccess-err small">{err}</div>}
    </div>
  );
}
