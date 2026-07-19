import { useEffect, useRef, useState } from 'react';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { useTheme } from '../theme.js';
import { ThemeToggle } from '../components/ThemeToggle.jsx';
import { toastError, useToasts } from '../toast.js';

// A dedicated /settings page (not a modal): it hosts substantial content per
// section and needs a shareable URL. Modal would work for one-off toggles;
// this app has enough surface area to warrant its own view.

const SECTIONS = [
  { id: 'preferences', label: 'Preferences' },
  { id: 'account',     label: 'Account' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'workspace',   label: 'Workspace' }
];

export function Settings() {
  const [section, setSection] = useState('preferences');
  return (
    <div className="settings-shell">
      <aside className="settings-nav">
        <h2 className="display" style={{ fontSize: '1.5rem', margin: 0, marginBottom: 'var(--space-4)' }}>Settings</h2>
        <nav>
          {SECTIONS.map(s => (
            <button
              key={s.id}
              className={`settings-nav-item ${section === s.id ? 'active' : ''}`}
              onClick={() => setSection(s.id)}
            >{s.label}</button>
          ))}
        </nav>
      </aside>
      <main className="settings-main">
        {section === 'preferences'   && <Preferences />}
        {section === 'account'       && <Account />}
        {section === 'notifications' && <Notifications />}
        {section === 'workspace'     && <Workspace />}
      </main>
      <style>{settingsStyles}</style>
    </div>
  );
}

// --- Autosave hook -----------------------------------------------------------
// Debounced autosave with a clear four-state indicator: idle | dirty | saving | saved.
// Each call to mark(state) updates the flag; callers wrap their onChange handlers.
function useSaveState() {
  const [state, setState] = useState('idle');
  const label = {
    idle: '',
    dirty: 'Saving…',
    saving: 'Saving…',
    saved: 'Saved ✓',
    error: 'Save failed'
  }[state];
  return { state, label, set: setState };
}

// --- Preferences -------------------------------------------------------------
function Preferences() {
  const auth = useAuth();
  const [prefs, setPrefs] = useState(auth.preferences || {});
  const saver = useSaveState();
  const timer = useRef(null);

  // Fill defaults so uncontrolled inputs never oscillate.
  const p = {
    defaultUnitSystem: 'imperial',
    defaultGridScale: 1,
    defaultWallHeight: 9,
    ...prefs
  };

  function update(key, value) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    saver.set('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      saver.set('saving');
      try {
        const r = await Api.putPreferences(next);
        useAuth.getState().updatePreferences(r.preferences);
        saver.set('saved');
        setTimeout(() => saver.set('idle'), 1500);
      } catch (e) { saver.set('error'); toastError(e); }
    }, 500);
  }

  return (
    <section className="stack" style={{ gap: 'var(--space-5)' }}>
      <SectionHead title="Preferences" hint="Choices that follow your account across devices." saveLabel={saver.label} />

      <div className="card stack">
        <h3>Appearance</h3>
        <div className="setting-row">
          <div>
            <div className="setting-label">Theme</div>
            <div className="setting-help">Follow your OS by default. Override to lock a specific mode.</div>
          </div>
          <ThemeToggle />
        </div>
      </div>

      <div className="card stack">
        <h3>Design defaults</h3>
        <div className="setting-row">
          <div>
            <div className="setting-label">Default unit system</div>
            <div className="setting-help">Applied to new projects.</div>
          </div>
          <select style={{ width: 180 }} value={p.defaultUnitSystem}
                  onChange={e => update('defaultUnitSystem', e.target.value)}>
            <option value="imperial">Imperial (feet)</option>
            <option value="metric">Metric (metres)</option>
          </select>
        </div>
        <div className="setting-row">
          <div>
            <div className="setting-label">Default grid scale</div>
            <div className="setting-help">1 grid step = this many units.</div>
          </div>
          <input type="number" step={0.5} min={0.1} style={{ width: 120 }}
                 value={p.defaultGridScale}
                 onChange={e => update('defaultGridScale', Number(e.target.value))} />
        </div>
        <div className="setting-row">
          <div>
            <div className="setting-label">Default wall height</div>
            <div className="setting-help">Starting height for each new floor.</div>
          </div>
          <input type="number" step={0.5} min={0.1} style={{ width: 120 }}
                 value={p.defaultWallHeight}
                 onChange={e => update('defaultWallHeight', Number(e.target.value))} />
        </div>
      </div>
    </section>
  );
}

// --- Account -----------------------------------------------------------------
function Account() {
  const user = useAuth(s => s.user);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [currentPassword, setCur] = useState('');
  const [newPassword, setNew] = useState('');
  const [busy, setBusy] = useState(false);
  const push = useToasts(s => s.push);

  async function saveProfile() {
    setBusy(true);
    try {
      const r = await Api.patchMe({ displayName });
      useAuth.getState().updateUser(r.user);
      push('Profile saved', 'success');
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }

  async function changePassword() {
    if (!currentPassword || !newPassword) return;
    setBusy(true);
    try {
      await Api.patchMe({ currentPassword, newPassword });
      setCur(''); setNew('');
      push('Password updated', 'success');
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }

  return (
    <section className="stack" style={{ gap: 'var(--space-5)' }}>
      <SectionHead title="Account" hint="Your identity and sign-in." />

      <div className="card stack">
        <h3>Profile</h3>
        <div>
          <label>Display name</label>
          <input value={displayName} onChange={e => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label>Email</label>
          <input value={user.email} disabled />
          <div className="small muted" style={{ marginTop: 'var(--space-1)' }}>
            Email changes aren't supported yet. Contact your admin.
          </div>
        </div>
        <div className="row">
          <div className="grow" />
          <button className="primary" disabled={busy || displayName === user.displayName} onClick={saveProfile}>
            Save profile
          </button>
        </div>
      </div>

      <div className="card stack">
        <h3>Change password</h3>
        <div>
          <label>Current password</label>
          <input type="password" value={currentPassword} onChange={e => setCur(e.target.value)} />
        </div>
        <div>
          <label>New password (min 8)</label>
          <input type="password" minLength={8} value={newPassword} onChange={e => setNew(e.target.value)} />
        </div>
        <div className="row">
          <div className="grow" />
          <button className="primary" disabled={busy || !currentPassword || newPassword.length < 8} onClick={changePassword}>
            Update password
          </button>
        </div>
      </div>

      <div className="card stack">
        <h3>Sessions</h3>
        <div className="muted small">
          Logging out revokes this browser's refresh token. Other sessions
          remain active until they expire naturally (30 days).
        </div>
      </div>
    </section>
  );
}

// --- Notifications -----------------------------------------------------------
function Notifications() {
  const auth = useAuth();
  const [prefs, setPrefs] = useState(auth.preferences?.notifications || {
    commentEmail: true, inviteAcceptedEmail: true, statusChangeEmail: false
  });
  const saver = useSaveState();
  const timer = useRef(null);

  function toggle(key) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saver.set('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      saver.set('saving');
      try {
        const merged = { ...(auth.preferences || {}), notifications: next };
        await Api.putPreferences(merged);
        useAuth.getState().updatePreferences({ notifications: next });
        saver.set('saved');
        setTimeout(() => saver.set('idle'), 1500);
      } catch (e) { saver.set('error'); toastError(e); }
    }, 500);
  }

  return (
    <section className="stack" style={{ gap: 'var(--space-5)' }}>
      <SectionHead title="Notifications" hint="Email preferences for project events." saveLabel={saver.label} />

      <div className="card">
        <div className="small" style={{
          background: 'var(--amber-quiet)', color: 'var(--amber)',
          padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--r-2)',
          marginBottom: 'var(--space-4)'
        }}>
          <b>Delivery not configured.</b> Preferences save immediately, but no
          email transport is wired up in this environment. Real delivery lands
          when the workspace admin connects an SMTP provider.
        </div>
        <div className="stack">
          <Toggle label="Client posts a comment" checked={prefs.commentEmail}       onChange={() => toggle('commentEmail')} />
          <Toggle label="Client accepts an invite" checked={prefs.inviteAcceptedEmail} onChange={() => toggle('inviteAcceptedEmail')} />
          <Toggle label="Project status changes"  checked={prefs.statusChangeEmail}  onChange={() => toggle('statusChangeEmail')} />
        </div>
      </div>
    </section>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle-row">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

// --- Workspace ---------------------------------------------------------------
function Workspace() {
  const memberships = useAuth(s => s.memberships);
  const isDesigner = memberships.length === 0 || memberships.some(m => m.role === 'designer');

  return (
    <section className="stack" style={{ gap: 'var(--space-5)' }}>
      <SectionHead title="Workspace" hint="Designer-only settings." />

      {!isDesigner && (
        <div className="card muted">Workspace settings are visible to designers only.</div>
      )}
      {isDesigner && (
        <>
          <div className="card stack">
            <h3>Default project template</h3>
            <div className="muted small">
              Every new project ships with a Ground floor. Additional starter
              templates (studio, two-bed, duplex) are planned; the schema is
              template-ready but the picker isn't wired yet.
            </div>
            <div className="row">
              <span className="pill">Empty (default)</span>
              <span className="pill" style={{ opacity: 0.5 }}>Studio · soon</span>
              <span className="pill" style={{ opacity: 0.5 }}>Two-bedroom · soon</span>
            </div>
          </div>
          <div className="card stack">
            <h3>Team members</h3>
            <div className="muted small">
              Team seats aren't part of the MVP — collaboration is per-project via
              invite links. This section will grow as workspaces become a first-class object.
            </div>
          </div>
        </>
      )}
    </section>
  );
}

// --- Small building blocks ---------------------------------------------------
function SectionHead({ title, hint, saveLabel }) {
  return (
    <header className="settings-head">
      <div className="grow">
        <h1 className="display" style={{ fontSize: '2rem', margin: 0 }}>{title}</h1>
        {hint && <div className="muted small" style={{ marginTop: 'var(--space-1)' }}>{hint}</div>}
      </div>
      {saveLabel && <div className="save-indicator">{saveLabel}</div>}
    </header>
  );
}

const settingsStyles = /* css */`
.settings-shell {
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: var(--space-6);
  max-width: 960px;
  margin: 0 auto;
  padding: var(--space-6) var(--space-4);
}
@media (max-width: 720px) {
  .settings-shell { grid-template-columns: 1fr; padding: var(--space-4); }
}
.settings-nav nav { display: flex; flex-direction: column; gap: var(--space-1); }
.settings-nav-item {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-secondary);
  text-align: left;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--r-2);
  font-weight: 500;
  cursor: pointer;
  transition: background var(--d-fast) var(--e-standard),
              color var(--d-fast) var(--e-standard);
}
.settings-nav-item:hover { background: var(--surface-2); color: var(--text-primary); }
.settings-nav-item.active {
  background: var(--ink-quiet);
  color: var(--ink);
}
.settings-main { min-width: 0; }
.settings-head {
  display: flex; align-items: flex-end; gap: var(--space-4);
  margin-bottom: var(--space-3);
}
.setting-row {
  display: flex; align-items: center; gap: var(--space-4);
  padding: var(--space-3) 0;
  border-top: 1px solid var(--border-subtle);
}
.setting-row:first-child { border-top: none; padding-top: 0; }
.setting-row > div:first-child { flex: 1 1 auto; }
.setting-label { color: var(--text-primary); font-weight: 500; }
.setting-help { color: var(--text-secondary); font-size: 0.75rem; margin-top: 2px; }
.toggle-row {
  display: flex; align-items: center; gap: var(--space-3);
  padding: var(--space-2) 0;
  cursor: pointer;
}
.toggle-row input { width: 16px; height: 16px; accent-color: var(--ink); }
.save-indicator {
  font-family: var(--f-mono);
  font-size: 0.75rem;
  color: var(--sage);
  min-width: 100px;
  text-align: right;
  transition: opacity var(--d-fast) var(--e-standard);
}
`;
