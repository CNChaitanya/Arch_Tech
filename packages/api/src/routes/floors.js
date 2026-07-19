import { Router } from 'express';
import { db, touchFloor, touchProject } from '../db.js';
import { requireAuth } from '../auth.js';
import { loadMembership, requireRole } from '../rbac.js';
import { ah, httpError, uuid, parseJSON } from '../util.js';
import { validateGeometry } from '../validation.js';

const r = Router({ mergeParams: true });
r.use(requireAuth, loadMembership);

r.get('/', ah(async (req, res) => {
  const floors = db.prepare(`
    SELECT id, name, ordinal, wall_height AS wallHeight, wall_thickness AS wallThickness,
           updated_at AS updatedAt
    FROM floors WHERE project_id = ? ORDER BY ordinal ASC
  `).all(req.project.id);
  res.json({ floors });
}));

r.post('/', requireRole('designer'), ah(async (req, res) => {
  const { name, ordinal, wallHeight = 9.0, wallThickness = 0.5 } = req.body || {};
  if (!name) throw httpError(400, 'VALIDATION', 'name required');
  let ord = ordinal;
  if (ord == null) {
    const row = db.prepare('SELECT COALESCE(MAX(ordinal), -1) + 1 AS next FROM floors WHERE project_id = ?')
      .get(req.project.id);
    ord = row.next;
  }
  const id = uuid();
  try {
    db.prepare(`
      INSERT INTO floors (id, project_id, name, ordinal, wall_height, wall_thickness)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, req.project.id, name, ord, wallHeight, wallThickness);
  } catch (e) {
    if (String(e).includes('UNIQUE')) throw httpError(409, 'CONFLICT', 'ordinal already used');
    throw e;
  }
  touchProject(req.project.id);
  res.status(201).json({
    floor: db.prepare('SELECT id, name, ordinal, wall_height AS wallHeight, wall_thickness AS wallThickness FROM floors WHERE id = ?').get(id)
  });
}));

// The fat endpoint: floor + geometry + material assignments in one call.
r.get('/:floorId', ah(async (req, res) => {
  const f = db.prepare(`
    SELECT id, project_id AS projectId, name, ordinal,
           wall_height AS wallHeight, wall_thickness AS wallThickness,
           geometry, updated_at AS updatedAt
    FROM floors WHERE id = ? AND project_id = ?
  `).get(req.params.floorId, req.project.id);
  if (!f) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  const assignments = db.prepare(`
    SELECT id, surface_kind AS surfaceKind, target_id AS targetId, material_id AS materialId
    FROM material_assignments WHERE floor_id = ?
  `).all(f.id);
  res.json({
    floor: { ...f, geometry: parseJSON(f.geometry, {}) },
    assignments
  });
}));

r.put('/:floorId/geometry', requireRole('designer'), ah(async (req, res) => {
  const cur = db.prepare('SELECT updated_at FROM floors WHERE id = ? AND project_id = ?')
    .get(req.params.floorId, req.project.id);
  if (!cur) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  // Optimistic concurrency: reject stale writes if the client claims a base version.
  const base = req.body?.baseUpdatedAt;
  if (base && base !== cur.updated_at) {
    throw httpError(409, 'CONFLICT', 'Floor was modified since you loaded it');
  }
  const geometry = validateGeometry(req.body?.geometry);
  db.prepare(`
    UPDATE floors SET geometry = ?, updated_at = datetime('now') WHERE id = ?
  `).run(JSON.stringify(geometry), req.params.floorId);
  const updated = touchFloor(req.params.floorId);
  res.json({ ok: true, updatedAt: updated });
}));

r.patch('/:floorId', requireRole('designer'), ah(async (req, res) => {
  const { name, ordinal, wallHeight, wallThickness } = req.body || {};
  const updates = [], args = [];
  if (name !== undefined)          { updates.push('name = ?');           args.push(name); }
  if (ordinal !== undefined)       { updates.push('ordinal = ?');        args.push(Number(ordinal)); }
  if (wallHeight !== undefined)    { updates.push('wall_height = ?');    args.push(Number(wallHeight)); }
  if (wallThickness !== undefined) { updates.push('wall_thickness = ?'); args.push(Number(wallThickness)); }
  if (!updates.length) return res.json({ ok: true });
  updates.push("updated_at = datetime('now')");
  args.push(req.params.floorId, req.project.id);
  try {
    const info = db.prepare(`UPDATE floors SET ${updates.join(', ')} WHERE id = ? AND project_id = ?`).run(...args);
    if (!info.changes) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  } catch (e) {
    if (String(e).includes('UNIQUE')) throw httpError(409, 'CONFLICT', 'ordinal already used');
    throw e;
  }
  touchProject(req.project.id);
  res.json({ ok: true });
}));

r.delete('/:floorId', requireRole('designer'), ah(async (req, res) => {
  const info = db.prepare('DELETE FROM floors WHERE id = ? AND project_id = ?')
    .run(req.params.floorId, req.project.id);
  if (!info.changes) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  touchProject(req.project.id);
  res.json({ ok: true });
}));

r.post('/:floorId/duplicate', requireRole('designer'), ah(async (req, res) => {
  const src = db.prepare('SELECT * FROM floors WHERE id = ? AND project_id = ?')
    .get(req.params.floorId, req.project.id);
  if (!src) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  const nextOrd = db.prepare('SELECT COALESCE(MAX(ordinal), -1) + 1 AS n FROM floors WHERE project_id = ?')
    .get(req.project.id).n;
  const id = uuid();
  db.prepare(`
    INSERT INTO floors (id, project_id, name, ordinal, wall_height, wall_thickness, geometry)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.project.id, `${src.name} (copy)`, nextOrd, src.wall_height, src.wall_thickness, src.geometry);
  touchProject(req.project.id);
  res.status(201).json({
    floor: db.prepare('SELECT id, name, ordinal FROM floors WHERE id = ?').get(id)
  });
}));

export default r;
