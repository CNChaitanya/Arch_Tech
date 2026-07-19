import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { toastError, useToasts } from '../toast.js';

// Project overview — a summary page BEFORE opening the design view.
// Shows: hero (name + status + description), floors list with thumbnails,
// client list, last activity, quick actions.

export function ProjectOverview() {
  const { projectId } = useParams();
  const nav = useNavigate();
  const user = useAuth(s => s.user);
  const [detail, setDetail] = useState(null);
  const [activity, setActivity] = useState([]);

  const load = () => Api.getProject(projectId).then(setDetail).catch(toastError);
  useEffect(() => { load(); }, [projectId]);
  useEffect(() => {
    Api.activity().then(r => setActivity(r.events.filter(e => e.projectId === projectId).slice(0, 8))).catch(() => {});
  }, [projectId]);

  if (!detail) return <div className="muted" style={{ padding: 'var(--space-5)' }}>Loading project…</div>;
  const p = detail.project;
  const isDesigner = detail.role === 'designer';
  const clientMembers = detail.members.filter(m => m.role === 'client');

  async function generateInvite() {
    try {
      const r = await Api.createInvite(projectId);
      await navigator.clipboard?.writeText(r.url).catch(() => {});
      useToasts.getState().push('Invite link copied to clipboard', 'success');
    } catch (e) { toastError(e); }
  }

  return (
    <div className="overview-shell">
      <header className="overview-head">
        <div className="stack" style={{ gap: 'var(--space-2)', flex: 1 }}>
          <div className="row">
            <button className="ghost" onClick={() => nav('/')}>← All projects</button>
          </div>
          <div className="row" style={{ alignItems: 'baseline', gap: 'var(--space-3)' }}>
            <h1 className="display" style={{ fontSize: '2.5rem', margin: 0 }}>{p.name}</h1>
            <span className={`pill status-${p.status}`}>{p.status.replace('_', ' ')}</span>
          </div>
          {p.description && <div className="muted">{p.description}</div>}
          <div className="row small dim">
            <span>{p.unitSystem === 'imperial' ? 'Imperial · feet' : 'Metric · metres'}</span>
            <span>·</span>
            <span>{detail.floors.length} floor{detail.floors.length !== 1 ? 's' : ''}</span>
            <span>·</span>
            <span>{clientMembers.length} client{clientMembers.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <div className="stack" style={{ alignItems: 'flex-end', gap: 'var(--space-2)' }}>
          {isDesigner && (
            <button className="primary" onClick={() => nav(`/projects/${projectId}/edit/${detail.floors[0]?.id || ''}`)}>
              Open editor
            </button>
          )}
          <button onClick={() => nav(`/projects/${projectId}/design`)}>
            {isDesigner ? 'Preview as client' : 'Open project'}
          </button>
        </div>
      </header>

      <div className="overview-grid">
        <section className="overview-main stack">
          <div className="card stack">
            <div className="row">
              <h3 style={{ margin: 0 }}>Floors</h3>
              <div className="grow" />
              {isDesigner && (
                <button onClick={() => nav(`/projects/${projectId}/edit`)}>+ Add floor</button>
              )}
            </div>
            <div className="floor-grid">
              {detail.floors.map(f => (
                <Link key={f.id} to={`/projects/${projectId}/edit/${f.id}`} className="floor-card card interactive">
                  <div className="floor-thumb">
                    <FloorMiniature />
                  </div>
                  <div className="row" style={{ gap: 'var(--space-2)', width: '100%' }}>
                    <div style={{ fontWeight: 600 }}>{f.name}</div>
                    <div className="grow" />
                    <div className="mono small dim">{f.wallHeight}′ walls</div>
                  </div>
                </Link>
              ))}
              {detail.floors.length === 0 && (
                <div className="muted small">No floors yet.</div>
              )}
            </div>
          </div>

          <div className="card stack">
            <h3 style={{ margin: 0 }}>Recent activity</h3>
            {activity.length === 0 && <div className="muted small">Nothing yet on this project.</div>}
            {activity.map((e, i) => (
              <div key={i} className="row" style={{ padding: 'var(--space-2) 0', borderTop: i > 0 ? '1px solid var(--border-subtle)' : 'none' }}>
                <div className="grow small">
                  <b>{e.actorName}</b> <span className="muted">{e.preview}</span>
                  {e.floorName && <span className="muted"> · {e.floorName}</span>}
                </div>
                <div className="mono small dim">{new Date(e.at + (e.at.includes('Z') ? '' : 'Z')).toLocaleString()}</div>
              </div>
            ))}
            {activity.length > 0 && (
              <div><Link to="/activity" className="small">See all activity →</Link></div>
            )}
          </div>
        </section>

        <aside className="overview-side stack">
          <div className="card stack">
            <h3 style={{ margin: 0 }}>Clients</h3>
            {clientMembers.length === 0 && <div className="muted small">No clients invited yet.</div>}
            {clientMembers.map(c => (
              <div key={c.id} className="row">
                <div className="avatar">{initials(c.displayName)}</div>
                <div className="grow">
                  <div style={{ fontWeight: 500 }}>{c.displayName}</div>
                  <div className="dim small">{c.email}</div>
                </div>
              </div>
            ))}
            {isDesigner && (
              <button className="primary" onClick={generateInvite}>+ Invite a client</button>
            )}
          </div>

          {isDesigner && (
            <div className="card stack">
              <h3 style={{ margin: 0 }}>Project status</h3>
              <select value={p.status} onChange={async (e) => {
                try {
                  await Api.patchProject(projectId, { status: e.target.value });
                  load();
                } catch (err) { toastError(err); }
              }}>
                <option value="draft">Draft — designer only</option>
                <option value="in_review">In review — waiting on client</option>
                <option value="approved">Approved — locked</option>
              </select>
            </div>
          )}
        </aside>
      </div>

      <style>{overviewStyles}</style>
    </div>
  );
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase()).join('') || '?';
}

function FloorMiniature() {
  // Placeholder plan miniature — a small stylized floor plan SVG. Real render
  // thumbnails require a headless three.js pass, out of scope for MVP.
  return (
    <svg viewBox="0 0 120 80" style={{ width: '100%', height: '100%' }}>
      <rect x="12" y="12" width="96" height="56" fill="none" stroke="var(--ink)" strokeWidth="2"/>
      <line x1="60" y1="12" x2="60" y2="68" stroke="var(--ink)" strokeWidth="1.5"/>
      <line x1="60" y1="40" x2="108" y2="40" stroke="var(--ink)" strokeWidth="1.5"/>
      <rect x="20" y="10" width="16" height="4" fill="var(--surface-1)"/>
    </svg>
  );
}

const overviewStyles = /* css */`
.overview-shell { max-width: 1140px; margin: 0 auto; padding: var(--space-5) var(--space-4); }
.overview-head {
  display: flex; align-items: flex-start; gap: var(--space-4);
  margin-bottom: var(--space-5);
}
@media (max-width: 720px) {
  .overview-head { flex-direction: column; align-items: stretch; }
}
.overview-grid {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: var(--space-5);
}
@media (max-width: 900px) { .overview-grid { grid-template-columns: 1fr; } }
.overview-main { min-width: 0; }
.overview-side { min-width: 0; }
.floor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--space-3);
}
.floor-card {
  display: flex; flex-direction: column; gap: var(--space-2);
  padding: var(--space-3);
  text-decoration: none; color: inherit;
}
.floor-card:hover { text-decoration: none; }
.floor-thumb {
  aspect-ratio: 3/2;
  background: var(--surface-0);
  border-radius: var(--r-2);
  display: grid; place-items: center;
  color: var(--text-tertiary);
}
.avatar {
  width: 32px; height: 32px;
  border-radius: var(--r-pill);
  background: var(--ink-quiet);
  color: var(--ink);
  display: grid; place-items: center;
  font-size: 0.75rem;
  font-weight: 600;
}
`;
