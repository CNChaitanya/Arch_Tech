import { useEffect, useState } from 'react';
import { Api } from '../api.js';
import { toastError, useToasts } from '../toast.js';

const SURFACES = ['wall', 'floor', 'ceiling', 'roof'];

export function MaterialsPanel({ projectId, floor, canEdit, onSaved }) {
  const [materials, setMaterials] = useState([]);
  const [assigns, setAssigns] = useState(() => defaultAssigns(floor.assignments));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Api.listMaterials(projectId).then(r => setMaterials(r.materials)).catch(toastError);
  }, [projectId]);
  useEffect(() => {
    setAssigns(defaultAssigns(floor.assignments));
    setDirty(false);
  }, [floor.id, floor.assignments]);

  const setDefault = (surfaceKind, materialId) => {
    const next = { ...assigns, [surfaceKind]: materialId };
    setAssigns(next); setDirty(true);
  };

  async function save() {
    setSaving(true);
    try {
      const items = SURFACES
        .filter(k => assigns[k])
        .map(k => ({ surfaceKind: k, targetId: null, materialId: assigns[k] }));
      await Api.putAssignments(projectId, floor.id, items);
      setDirty(false);
      useToasts.getState().push('Materials saved');
      onSaved?.();
    } catch (e) { toastError(e); } finally { setSaving(false); }
  }

  return (
    <div className="stack">
      {SURFACES.map(kind => {
        const usable = materials.filter(m => m.appliesTo.includes(kind));
        const chosen = assigns[kind];
        return (
          <div key={kind}>
            <label style={{ textTransform: 'capitalize' }}>{kind} default</label>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {usable.length === 0 && <div className="muted small">No presets for this surface.</div>}
              {usable.map(m => (
                <div key={m.id}
                     className={`material-swatch ${chosen === m.id ? 'active' : ''}`}
                     title={m.name}
                     style={{ background: m.colorHex || '#888' }}
                     onClick={() => canEdit && setDefault(kind, m.id)} />
              ))}
            </div>
          </div>
        );
      })}
      {canEdit && (
        <div className="row">
          <div className="grow" />
          <button className="primary" disabled={!dirty || saving} onClick={save}>
            {saving ? 'Saving…' : 'Save materials'}
          </button>
        </div>
      )}
      {!canEdit && <div className="muted small">Read-only view.</div>}
    </div>
  );
}

function defaultAssigns(list = []) {
  const out = {};
  for (const a of list) if (!a.targetId) out[a.surfaceKind] = a.materialId;
  return out;
}
