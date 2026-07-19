import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Api } from '../api.js';
import { toastError, useToasts } from '../toast.js';

export function DesignerDashboard() {
  const nav = useNavigate();
  const [projects, setProjects] = useState(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const load = () => Api.listProjects().then(r => setProjects(r.projects)).catch(toastError);
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const r = await Api.createProject({ name: name.trim() });
      setName('');
      setCreating(false);
      nav(`/projects/${r.project.id}/edit/${r.firstFloorId}`);
    } catch (e) { toastError(e); }
  }

  async function duplicate(id) {
    try {
      await Api.duplicateProject(id);
      useToasts.getState().push('Project duplicated');
      load();
    } catch (e) { toastError(e); }
  }

  async function remove(id) {
    if (!confirm('Delete this project? This cannot be undone.')) return;
    try { await Api.deleteProject(id); load(); } catch (e) { toastError(e); }
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row">
        <h2 style={{ margin: 0 }}>Your projects</h2>
        <div className="grow" />
        {!creating
          ? <button className="primary" onClick={() => setCreating(true)}>+ New project</button>
          : (
            <form onSubmit={create} className="row" style={{ gap: 8 }}>
              <input autoFocus placeholder="Project name" value={name} onChange={e => setName(e.target.value)} />
              <button className="primary" disabled={!name.trim()}>Create</button>
              <button type="button" onClick={() => { setCreating(false); setName(''); }}>Cancel</button>
            </form>
          )}
      </div>
      {projects === null && <div className="muted">Loading projects…</div>}
      {projects && projects.length === 0 && (
        <div className="card muted">
          You don't have any projects yet. Create one to draw your first floor plan.
        </div>
      )}
      {projects && projects.length > 0 && (
        <div className="dashboard-grid">
          {projects.map(p => (
            <div key={p.id} className="card project-card" onClick={() => nav(`/projects/${p.id}`)}>
              <div className="thumb">
                {p.thumbnail ? <img src={p.thumbnail} alt="" /> : null}
              </div>
              <div className="row" style={{ gap: 8 }}>
                <div className="grow" style={{ fontWeight: 600 }}>{p.name}</div>
                <span className={`pill status-${p.status}`}>{p.status.replace('_', ' ')}</span>
              </div>
              <div className="row muted small">
                <span>{p.unitSystem === 'imperial' ? 'ft' : 'm'}</span>
                <span>·</span>
                <span>role: {p.role}</span>
              </div>
              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                <button onClick={e => { e.stopPropagation(); nav(`/projects/${p.id}/edit`); }}>Open editor</button>
                <button onClick={e => { e.stopPropagation(); duplicate(p.id); }}>Duplicate</button>
                <div className="grow" />
                <button className="danger" onClick={e => { e.stopPropagation(); remove(p.id); }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
