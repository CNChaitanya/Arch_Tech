import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { toastError } from '../toast.js';

export function ClientDashboard() {
  const nav = useNavigate();
  const [projects, setProjects] = useState(null);
  useEffect(() => { Api.listProjects().then(r => setProjects(r.projects)).catch(toastError); }, []);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <h2 style={{ margin: 0 }}>Projects shared with you</h2>
      {projects === null && <div className="muted">Loading…</div>}
      {projects && projects.length === 0 && (
        <div className="card muted">
          No projects yet. Ask your designer to send you an invite link.
        </div>
      )}
      {projects && projects.length > 0 && (
        <div className="dashboard-grid">
          {projects.map(p => (
            <div key={p.id} className="card project-card" onClick={() => nav(`/projects/${p.id}`)}>
              <div className="thumb">{p.thumbnail ? <img src={p.thumbnail} alt="" /> : null}</div>
              <div className="row">
                <div className="grow" style={{ fontWeight: 600 }}>{p.name}</div>
                <span className={`pill status-${p.status}`}>{p.status.replace('_', ' ')}</span>
              </div>
              <div className="muted small">Read-only view · leave comments</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
