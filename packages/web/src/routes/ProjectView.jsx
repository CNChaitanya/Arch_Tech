import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { toastError, useToasts } from '../toast.js';
import { CanvasEditor } from '../editor2d/CanvasEditor.jsx';
import { Scene } from '../viewer3d/Scene.jsx';
import { CommentsPanel } from '../components/CommentsPanel.jsx';
import { MaterialsPanel } from '../components/MaterialsPanel.jsx';
import { CostEstimate } from '../components/CostEstimate.jsx';

const TABS = ['2D plan', '3D preview', 'Materials', 'Comments', 'Cost'];

export function ProjectView() {
  const { projectId } = useParams();
  const nav = useNavigate();
  const user = useAuth(s => s.user);
  const role = useAuth(s => s.role(projectId));
  const isDesigner = role === 'designer';

  const [detail, setDetail] = useState(null);
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [floorFull, setFloorFull] = useState(null);
  const [allFloors, setAllFloors] = useState([]);
  const [materialsById, setMaterialsById] = useState({});
  const [tab, setTab] = useState('2D plan');
  const [mode3D, setMode3D] = useState('orbit');

  useEffect(() => {
    Api.getProject(projectId).then(d => {
      setDetail(d);
      if (d.floors[0]) setSelectedFloorId(d.floors[0].id);
    }).catch(toastError);
    Api.listMaterials(projectId).then(r => {
      const map = {};
      for (const m of r.materials) map[m.id] = m;
      setMaterialsById(map);
    }).catch(toastError);
  }, [projectId]);

  useEffect(() => {
    if (!selectedFloorId) return;
    Api.getFloor(projectId, selectedFloorId).then(setFloorFull).catch(toastError);
  }, [projectId, selectedFloorId]);

  // Fetch all floor geometries when we render 3D. Keep them in a ref-like cache.
  useEffect(() => {
    if (!detail) return;
    Promise.all(detail.floors.map(f => Api.getFloor(projectId, f.id)))
      .then(list => setAllFloors(list.map(l => ({ ...l.floor, assignments: l.assignments, materialsById }))))
      .catch(toastError);
  }, [detail, projectId, materialsById]);

  if (!detail) return <div className="muted">Loading project…</div>;
  const canEdit = isDesigner;

  return (
    <div className="stack" style={{ height: 'calc(100vh - 52px)' }}>
      <div className="row">
        <button onClick={() => nav('/')}>← Back</button>
        <h2 style={{ margin: 0 }}>{detail.project.name}</h2>
        <span className={`pill status-${detail.project.status}`}>{detail.project.status.replace('_',' ')}</span>
        {canEdit && (
          <StatusSelect status={detail.project.status}
                        onChange={async (status) => {
                          try { await Api.patchProject(projectId, { status }); setDetail({...detail, project: {...detail.project, status}}); }
                          catch (e) { toastError(e); }
                        }} />
        )}
        <div className="grow" />
        {canEdit && <button className="primary" onClick={() => nav(`/projects/${projectId}/edit/${selectedFloorId || ''}`)}>Open editor</button>}
        {canEdit && <InviteButton projectId={projectId} />}
      </div>

      <div className="row" style={{ gap: 6, borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
        {TABS.map(t => (
          <button key={t}
                  className={`editor-tab ${tab === t ? 'active' : ''}`}
                  onClick={() => setTab(t)}>{t}</button>
        ))}
        <div className="grow" />
        <FloorPicker floors={detail.floors} value={selectedFloorId} onChange={setSelectedFloorId} />
      </div>

      <div style={{ flex: '1 1 auto', minHeight: 0 }}>
        {tab === '2D plan' && floorFull && (
          <CanvasEditor
            geometry={floorFull.floor.geometry}
            onChange={() => {}}
            tool="select"
            unitSystem={detail.project.unitSystem}
            gridSize={detail.project.gridScale}
            floorWallThickness={floorFull.floor.wallThickness}
            readonly
          />
        )}
        {tab === '3D preview' && allFloors.length > 0 && (
          <div style={{ position: 'relative', height: '100%' }}>
            <Scene floors={allFloors} mode={mode3D} />
            <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
              <button className={mode3D === 'orbit' ? 'primary' : ''} onClick={() => setMode3D('orbit')}>Orbit</button>
              <button className={mode3D === 'walk' ? 'primary' : ''} onClick={() => setMode3D('walk')}>Walkthrough (WASD)</button>
            </div>
            {mode3D === 'walk' && (
              <div className="hud" style={{ left: 12, right: 'auto', top: 60 }}>
                Click to lock cursor · WASD to move · Shift to run · Esc to exit
              </div>
            )}
          </div>
        )}
        {tab === 'Materials' && floorFull && (
          <div style={{ padding: 20, overflow: 'auto', height: '100%' }}>
            <MaterialsPanel
              projectId={projectId}
              floor={floorFull.floor && { ...floorFull.floor, assignments: floorFull.assignments }}
              canEdit={canEdit}
              onSaved={() => Api.getFloor(projectId, selectedFloorId).then(setFloorFull)}
            />
          </div>
        )}
        {tab === 'Comments' && floorFull && (
          <div style={{ padding: 20, overflow: 'auto', height: '100%', maxWidth: 720 }}>
            <CommentsPanel
              projectId={projectId}
              floorId={selectedFloorId}
              currentUserId={user.id}
              canDelete={canEdit}
            />
          </div>
        )}
        {tab === 'Cost' && (
          <div style={{ padding: 20, overflow: 'auto', height: '100%', maxWidth: 640 }}>
            <CostEstimate project={detail.project} floors={allFloors} />
          </div>
        )}
      </div>
    </div>
  );
}

function StatusSelect({ status, onChange }) {
  return (
    <select style={{ width: 'auto' }} value={status} onChange={e => onChange(e.target.value)}>
      <option value="draft">Draft</option>
      <option value="in_review">In review</option>
      <option value="approved">Approved</option>
    </select>
  );
}

function FloorPicker({ floors, value, onChange }) {
  return (
    <select style={{ width: 'auto' }} value={value || ''} onChange={e => onChange(e.target.value)}>
      {floors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
    </select>
  );
}

function InviteButton({ projectId }) {
  const [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    try {
      const r = await Api.createInvite(projectId);
      await navigator.clipboard?.writeText(r.url).catch(() => {});
      useToasts.getState().push(`Invite copied: ${r.url}`);
      prompt('Share this invite URL with your client:', r.url);
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  return <button onClick={generate} disabled={busy}>{busy ? 'Generating…' : '+ Invite client'}</button>;
}
