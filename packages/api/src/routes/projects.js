import { Router } from 'express';
import { db, touchProject } from '../db.js';
import { requireAuth } from '../auth.js';
import { loadMembership, requireRole, requireOwner } from '../rbac.js';
import { ah, httpError, uuid } from '../util.js';

const r = Router();

r.use(requireAuth);

// List every project the caller is a member of.
r.get('/', ah(async (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, p.description, p.status, p.unit_system AS unitSystem,
           p.grid_scale AS gridScale, p.thumbnail, p.updated_at AS updatedAt,
           pm.role
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id
    WHERE pm.user_id = ?
    ORDER BY p.updated_at DESC
  `).all(req.user.id);
  res.json({ projects: rows });
}));

r.post('/', ah(async (req, res) => {
  const { name, description = null, unitSystem = 'imperial', gridScale = 1.0 } = req.body || {};
  if (!name || typeof name !== 'string') throw httpError(400, 'VALIDATION', 'name required');
  if (!['imperial', 'metric'].includes(unitSystem)) throw httpError(400, 'VALIDATION', 'bad unitSystem');

  const id = uuid();
  const groundId = uuid();
  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO projects (id, name, description, owner_id, unit_system, grid_scale)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, description, req.user.id, unitSystem, gridScale);
    db.prepare(`
      INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'designer')
    `).run(id, req.user.id);
    // Every new project starts with a Ground floor for convenience.
    db.prepare(`
      INSERT INTO floors (id, project_id, name, ordinal) VALUES (?, ?, 'Ground', 0)
    `).run(groundId, id);
  });
  tx();

  res.status(201).json({
    project: db.prepare('SELECT * FROM projects WHERE id = ?').get(id),
    firstFloorId: groundId
  });
}));

// Membership check applies to the routes below.
r.use('/:projectId', loadMembership);

r.get('/:projectId', ah(async (req, res) => {
  const p = db.prepare(`
    SELECT id, name, description, status, unit_system AS unitSystem,
           grid_scale AS gridScale, thumbnail, updated_at AS updatedAt, owner_id AS ownerId
    FROM projects WHERE id = ?
  `).get(req.project.id);
  const floors = db.prepare(`
    SELECT id, name, ordinal, wall_height AS wallHeight, wall_thickness AS wallThickness, updated_at AS updatedAt
    FROM floors WHERE project_id = ? ORDER BY ordinal ASC
  `).all(req.project.id);
  const members = db.prepare(`
    SELECT u.id, u.email, u.display_name AS displayName, pm.role
    FROM project_members pm JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id = ?
  `).all(req.project.id);
  res.json({ project: p, floors, members, role: req.membership.role });
}));

r.patch('/:projectId', requireRole('designer'), ah(async (req, res) => {
  const { name, description, status, unitSystem, gridScale } = req.body || {};
  const updates = [];
  const args = [];
  if (name !== undefined)       { updates.push('name = ?');        args.push(name); }
  if (description !== undefined){ updates.push('description = ?'); args.push(description); }
  if (status !== undefined) {
    if (!['draft','in_review','approved'].includes(status)) throw httpError(400, 'VALIDATION', 'bad status');
    updates.push('status = ?'); args.push(status);
  }
  if (unitSystem !== undefined) {
    if (!['imperial','metric'].includes(unitSystem)) throw httpError(400, 'VALIDATION', 'bad unitSystem');
    updates.push('unit_system = ?'); args.push(unitSystem);
  }
  if (gridScale !== undefined)  { updates.push('grid_scale = ?');  args.push(Number(gridScale)); }
  if (!updates.length) return res.json({ ok: true });
  updates.push("updated_at = datetime('now')");
  args.push(req.project.id);
  db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).run(...args);
  res.json({ project: db.prepare('SELECT * FROM projects WHERE id = ?').get(req.project.id) });
}));

r.delete('/:projectId', requireRole('designer'), requireOwner, ah(async (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.project.id);
  res.json({ ok: true });
}));

r.post('/:projectId/duplicate', requireRole('designer'), ah(async (req, res) => {
  const src = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.project.id);
  const newId = uuid();
  const floorIdMap = new Map();
  const tx = db.transaction(() => {
    db.prepare(`
      INSERT INTO projects (id, name, description, owner_id, unit_system, grid_scale)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(newId, `${src.name} (copy)`, src.description, req.user.id, src.unit_system, src.grid_scale);
    db.prepare(`INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'designer')`)
      .run(newId, req.user.id);
    const floors = db.prepare('SELECT * FROM floors WHERE project_id = ? ORDER BY ordinal').all(req.project.id);
    for (const f of floors) {
      const fid = uuid();
      floorIdMap.set(f.id, fid);
      db.prepare(`
        INSERT INTO floors (id, project_id, name, ordinal, wall_height, wall_thickness, geometry)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(fid, newId, f.name, f.ordinal, f.wall_height, f.wall_thickness, f.geometry);
      const assigns = db.prepare('SELECT * FROM material_assignments WHERE floor_id = ?').all(f.id);
      for (const a of assigns) {
        db.prepare(`
          INSERT INTO material_assignments (id, floor_id, surface_kind, target_id, material_id)
          VALUES (?, ?, ?, ?, ?)
        `).run(uuid(), fid, a.surface_kind, a.target_id, a.material_id);
      }
    }
  });
  tx();
  res.status(201).json({ project: db.prepare('SELECT * FROM projects WHERE id = ?').get(newId) });
}));

// Thumbnail — dataURL blob. Kept small (< 200KB enforced at body-parser).
r.put('/:projectId/thumbnail', requireRole('designer'), ah(async (req, res) => {
  const { dataUrl } = req.body || {};
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw httpError(400, 'VALIDATION', 'dataUrl required (data:image/*)');
  }
  db.prepare(`UPDATE projects SET thumbnail = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(dataUrl, req.project.id);
  touchProject(req.project.id);
  res.json({ ok: true });
}));

export default r;
