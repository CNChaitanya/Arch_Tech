import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Api } from '../api.js';
import { useAuth } from '../auth.js';
import { toastError, useToasts } from '../toast.js';
import { CanvasEditor } from '../editor2d/CanvasEditor.jsx';
import { Scene } from '../viewer3d/Scene.jsx';
import { CommentsPanel } from '../components/CommentsPanel.jsx';
import { MaterialsPanel } from '../components/MaterialsPanel.jsx';
import { AiAssistPanel } from '../components/AiAssistPanel.jsx';

const TOOLS = [
  { id: 'select', label: 'Select' },
  { id: 'wall',   label: 'Wall'   },
  { id: 'door',   label: 'Door'   },
  { id: 'window', label: 'Window' }
];
const FURNITURE = ['bed','sofa','sink','stairs','table','chair','toilet','shower'];

export function Editor() {
  const { projectId, floorId: routeFloorId } = useParams();
  const nav = useNavigate();
  const user = useAuth(s => s.user);

  const [detail, setDetail]           = useState(null);
  const [floorId, setFloorId]         = useState(routeFloorId || null);
  const [floorFull, setFloorFull]     = useState(null); // { floor, assignments }
  const [allFloors, setAllFloors]     = useState([]);
  const [materialsById, setMaterialsById] = useState({});
  const [tool, setTool]               = useState('select');
  const [view, setView]               = useState('2d'); // '2d' | '3d' | 'materials' | 'comments'
  const [mode3D, setMode3D]           = useState('orbit');

  // Local geometry buffer + history for undo/redo. This drifts from the server
  // between saves.
  const [geometry, setGeometry] = useState(null);
  const [history, setHistory] = useState({ past: [], future: [] });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // ---- Load project + starting floor ----
  useEffect(() => {
    Api.getProject(projectId).then(d => {
      setDetail(d);
      const fid = routeFloorId || d.floors[0]?.id;
      if (fid) setFloorId(fid);
    }).catch(toastError);
    Api.listMaterials(projectId).then(r => {
      const map = {}; for (const m of r.materials) map[m.id] = m;
      setMaterialsById(map);
    }).catch(toastError);
  }, [projectId, routeFloorId]);

  useEffect(() => {
    if (!floorId) return;
    Api.getFloor(projectId, floorId).then(f => {
      setFloorFull(f);
      setGeometry(f.floor.geometry);
      setHistory({ past: [], future: [] });
      setDirty(false);
    }).catch(toastError);
  }, [projectId, floorId]);

  // Load ALL floors for the 3D view.
  useEffect(() => {
    if (!detail) return;
    Promise.all(detail.floors.map(f => Api.getFloor(projectId, f.id)))
      .then(list => setAllFloors(list.map(l => ({ ...l.floor, assignments: l.assignments, materialsById }))))
      .catch(toastError);
  }, [detail, projectId, materialsById, geometry]);

  // ---- Geometry mutations ----
  const pushGeometry = useCallback((next) => {
    setHistory(h => ({ past: [...h.past.slice(-49), geometry], future: [] }));
    setGeometry(next);
    setDirty(true);
  }, [geometry]);

  const undo = useCallback(() => {
    setHistory(h => {
      if (!h.past.length) return h;
      const prev = h.past[h.past.length - 1];
      setGeometry(prev);
      setDirty(true);
      return { past: h.past.slice(0, -1), future: [geometry, ...h.future] };
    });
  }, [geometry]);
  const redo = useCallback(() => {
    setHistory(h => {
      if (!h.future.length) return h;
      const next = h.future[0];
      setGeometry(next);
      setDirty(true);
      return { past: [...h.past, geometry], future: h.future.slice(1) };
    });
  }, [geometry]);

  useEffect(() => {
    const onKey = (e) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && (e.shiftKey && e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line
  }, [undo, redo, geometry, dirty]);

  async function save() {
    if (!floorFull || !dirty || saving) return;
    setSaving(true);
    try {
      const res = await Api.putGeometry(projectId, floorId, geometry, floorFull.floor.updatedAt);
      setFloorFull({ ...floorFull, floor: { ...floorFull.floor, geometry, updatedAt: res.updatedAt } });
      setDirty(false);
      useToasts.getState().push('Saved');
    } catch (e) {
      toastError(e);
    } finally { setSaving(false); }
  }

  async function addFloor() {
    try {
      const name = prompt('New floor name?', suggestedNextFloor(detail.floors));
      if (!name) return;
      const r = await Api.createFloor(projectId, { name });
      const d = await Api.getProject(projectId);
      setDetail(d);
      setFloorId(r.floor.id);
    } catch (e) { toastError(e); }
  }
  async function deleteFloor() {
    if (!confirm(`Delete floor "${floorFull.floor.name}"?`)) return;
    try {
      await Api.deleteFloor(projectId, floorId);
      const d = await Api.getProject(projectId);
      setDetail(d);
      setFloorId(d.floors[0]?.id || null);
    } catch (e) { toastError(e); }
  }
  async function renameFloor() {
    const name = prompt('Rename floor', floorFull.floor.name);
    if (!name || name === floorFull.floor.name) return;
    try {
      await Api.patchFloor(projectId, floorId, { name });
      const d = await Api.getProject(projectId);
      setDetail(d);
    } catch (e) { toastError(e); }
  }
  async function setWallHeight(h) {
    try {
      await Api.patchFloor(projectId, floorId, { wallHeight: Number(h) });
      const f = await Api.getFloor(projectId, floorId);
      setFloorFull(f);
      const d = await Api.getProject(projectId);
      setDetail(d);
    } catch (e) { toastError(e); }
  }

  if (!detail || !floorFull || !geometry) return <div className="muted" style={{ padding: 24 }}>Loading editor…</div>;

  const unitLabel = detail.project.unitSystem === 'metric' ? 'm' : 'ft';

  return (
    <div className="editor-shell">
      <aside className="editor-side">
        <div className="row">
          <button onClick={() => nav(`/projects/${projectId}`)}>← Project</button>
        </div>
        <h3 style={{ margin: '12px 0 4px' }}>{detail.project.name}</h3>
        <div className="muted small">Units: {unitLabel}</div>

        <div className="tool-group">
          <h4>Floors</h4>
          <div className="stack" style={{ gap: 4 }}>
            {detail.floors.map(f => (
              <button key={f.id} className={`tool-btn ${f.id === floorId ? 'active' : ''}`} style={{ width: '100%', textAlign: 'left' }}
                      onClick={() => setFloorId(f.id)}>
                {f.name}
              </button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 6, gap: 4 }}>
            <button onClick={addFloor}>+ Add floor</button>
            <button onClick={renameFloor}>Rename</button>
            <button className="danger" onClick={deleteFloor}>Delete</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <label className="grow small">Wall height</label>
            <input type="number" style={{ width: 80 }} step={0.5}
                   defaultValue={floorFull.floor.wallHeight}
                   onBlur={e => setWallHeight(e.target.value)} />
            <span className="muted small">{unitLabel}</span>
          </div>
        </div>

        <div className="tool-group">
          <h4>Tools</h4>
          <div className="tool-list">
            {TOOLS.map(t => (
              <button key={t.id} className={`tool-btn ${tool === t.id ? 'active' : ''}`}
                      onClick={() => setTool(t.id)}>{t.label}</button>
            ))}
          </div>
        </div>

        <div className="tool-group">
          <h4>Furniture</h4>
          <div className="tool-list">
            {FURNITURE.map(f => (
              <button key={f} className={`tool-btn ${tool === `furniture:${f}` ? 'active' : ''}`}
                      onClick={() => setTool(`furniture:${f}`)}>{f}</button>
            ))}
          </div>
        </div>

        <div className="tool-group">
          <h4>Actions</h4>
          <div className="tool-list">
            <button className="tool-btn" onClick={undo} disabled={!history.past.length}>Undo</button>
            <button className="tool-btn" onClick={redo} disabled={!history.future.length}>Redo</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="primary grow" onClick={save} disabled={!dirty || saving}>
              {saving ? 'Saving…' : dirty ? 'Save (Ctrl+S)' : 'Saved'}
            </button>
          </div>
        </div>

        <div className="tool-group small muted">
          <div><b>Shortcuts</b></div>
          <div>Ctrl+Z / Ctrl+Y — undo/redo</div>
          <div>Delete — remove selected</div>
          <div>Middle-mouse drag — pan</div>
          <div>Wheel — zoom</div>
        </div>
      </aside>

      <div className="editor-main">
        <div className="editor-tabs">
          <button className={`editor-tab ${view === '2d' ? 'active' : ''}`}         onClick={() => setView('2d')}>2D plan</button>
          <button className={`editor-tab ${view === '3d' ? 'active' : ''}`}         onClick={() => setView('3d')}>3D preview</button>
          <button className={`editor-tab ${view === 'materials' ? 'active' : ''}`}  onClick={() => setView('materials')}>Materials</button>
          <button className={`editor-tab ${view === 'comments' ? 'active' : ''}`}   onClick={() => setView('comments')}>Comments</button>
          <button className={`editor-tab ${view === 'ai' ? 'active' : ''}`}         onClick={() => setView('ai')}
                  style={{ color: view === 'ai' ? 'var(--clay)' : undefined, background: view === 'ai' ? 'var(--clay-quiet)' : undefined }}>
            AI Assist
          </button>
          <div className="grow" />
          {dirty && <span className="muted small" style={{ marginRight: 8 }}>Unsaved changes</span>}
        </div>

        {view === '2d' && (
          <CanvasEditor
            geometry={geometry}
            onChange={pushGeometry}
            tool={tool}
            unitSystem={detail.project.unitSystem}
            gridSize={detail.project.gridScale}
            floorWallThickness={floorFull.floor.wallThickness}
          />
        )}
        {view === '3d' && allFloors.length > 0 && (
          <div style={{ flex: 1, position: 'relative' }}>
            <Scene floors={allFloors.map(f => f.id === floorId ? { ...f, geometry } : f)} mode={mode3D} />
            <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
              <button className={mode3D === 'orbit' ? 'primary' : ''} onClick={() => setMode3D('orbit')}>Orbit</button>
              <button className={mode3D === 'walk' ? 'primary' : ''} onClick={() => setMode3D('walk')}>Walkthrough (WASD)</button>
            </div>
          </div>
        )}
        {view === 'materials' && (
          <div style={{ padding: 20, overflow: 'auto' }}>
            <MaterialsPanel
              projectId={projectId}
              floor={{ ...floorFull.floor, assignments: floorFull.assignments }}
              canEdit
              onSaved={() => Api.getFloor(projectId, floorId).then(setFloorFull)}
            />
          </div>
        )}
        {view === 'comments' && (
          <div style={{ padding: 20, overflow: 'auto', maxWidth: 720 }}>
            <CommentsPanel projectId={projectId} floorId={floorId} currentUserId={user.id} canDelete />
          </div>
        )}
        {view === 'ai' && (
          <div style={{ display: 'flex', height: '100%' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <CanvasEditor
                geometry={geometry}
                onChange={pushGeometry}
                tool="select"
                unitSystem={detail.project.unitSystem}
                gridSize={detail.project.gridScale}
                floorWallThickness={floorFull.floor.wallThickness}
                readonly
              />
            </div>
            <AiAssistPanel
              geometry={geometry}
              floor={floorFull.floor}
              project={detail.project}
              materials={Object.values(materialsById)}
              onApplyGeometry={pushGeometry}
              onApplyFloor={async (nextFloor) => {
                // wall_height came back changed — persist via patchFloor
                if (nextFloor.wallHeight !== undefined) {
                  try {
                    await Api.patchFloor(projectId, floorId, { wallHeight: Number(nextFloor.wallHeight) });
                    const f = await Api.getFloor(projectId, floorId);
                    setFloorFull(f);
                  } catch (e) { toastError(e); }
                }
              }}
              onApplyMaterial={async (change) => {
                // change = { surfaceKind, materialName } — find the material and PUT
                const mats = Object.values(materialsById);
                const mat = mats.find(m =>
                  m.name.toLowerCase().includes(change.materialName.toLowerCase()) &&
                  m.appliesTo.includes(change.surfaceKind)
                );
                if (!mat) return toastError(new Error(`No "${change.materialName}" material available`));
                const current = (floorFull.assignments || []).filter(a => a.surfaceKind !== change.surfaceKind || a.targetId);
                const items = [...current, { surfaceKind: change.surfaceKind, targetId: null, materialId: mat.id }];
                try {
                  await Api.putAssignments(projectId, floorId, items);
                  const f = await Api.getFloor(projectId, floorId);
                  setFloorFull(f);
                  useToasts.getState().push(`${change.surfaceKind} set to ${mat.name}`, 'success');
                } catch (e) { toastError(e); }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function suggestedNextFloor(floors) {
  const names = new Set(floors.map(f => f.name.toLowerCase()));
  if (!names.has('ground')) return 'Ground';
  if (!names.has('first'))  return 'First';
  if (!names.has('second')) return 'Second';
  if (!names.has('terrace')) return 'Terrace';
  return `Floor ${floors.length + 1}`;
}
