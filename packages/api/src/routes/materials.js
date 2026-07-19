import { Router } from 'express';
import { db, touchFloor } from '../db.js';
import { requireAuth } from '../auth.js';
import { loadMembership, requireRole } from '../rbac.js';
import { ah, httpError, uuid, parseJSON } from '../util.js';

const SURFACES = ['wall','floor','ceiling','roof'];

// Global presets — no auth needed to enumerate.
export const globalRouter = Router();
globalRouter.get('/', ah(async (_req, res) => {
  const rows = db.prepare(`
    SELECT id, name, color_hex AS colorHex, texture_url AS textureUrl, applies_to AS appliesTo
    FROM materials WHERE project_id IS NULL ORDER BY name
  `).all();
  res.json({ materials: rows.map(r => ({ ...r, appliesTo: parseJSON(r.appliesTo, []) })) });
}));

// Per-project materials + per-floor assignments.
const r = Router({ mergeParams: true });
r.use(requireAuth, loadMembership);

r.get('/materials', ah(async (req, res) => {
  const rows = db.prepare(`
    SELECT id, name, color_hex AS colorHex, texture_url AS textureUrl,
           applies_to AS appliesTo,
           CASE WHEN project_id IS NULL THEN 'preset' ELSE 'project' END AS source
    FROM materials WHERE project_id IS NULL OR project_id = ?
    ORDER BY source, name
  `).all(req.project.id);
  res.json({ materials: rows.map(r => ({ ...r, appliesTo: parseJSON(r.appliesTo, []) })) });
}));

r.post('/materials', requireRole('designer'), ah(async (req, res) => {
  const { name, colorHex = null, textureUrl = null, appliesTo } = req.body || {};
  if (!name) throw httpError(400, 'VALIDATION', 'name required');
  if (!Array.isArray(appliesTo) || !appliesTo.every(k => SURFACES.includes(k))) {
    throw httpError(400, 'VALIDATION', 'appliesTo must be an array of surface kinds');
  }
  const id = uuid();
  db.prepare(`
    INSERT INTO materials (id, project_id, name, color_hex, texture_url, applies_to)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.project.id, name, colorHex, textureUrl, JSON.stringify(appliesTo));
  res.status(201).json({ material: { id, name, colorHex, textureUrl, appliesTo, source: 'project' } });
}));

r.put('/floors/:floorId/assignments', requireRole('designer'), ah(async (req, res) => {
  const floor = db.prepare('SELECT id FROM floors WHERE id = ? AND project_id = ?')
    .get(req.params.floorId, req.project.id);
  if (!floor) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  const items = req.body?.assignments;
  if (!Array.isArray(items)) throw httpError(400, 'VALIDATION', 'assignments must be an array');
  for (const it of items) {
    if (!SURFACES.includes(it.surfaceKind)) throw httpError(400, 'VALIDATION', 'bad surfaceKind');
    if (!it.materialId) throw httpError(400, 'VALIDATION', 'materialId required');
  }
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM material_assignments WHERE floor_id = ?').run(floor.id);
    const ins = db.prepare(`
      INSERT INTO material_assignments (id, floor_id, surface_kind, target_id, material_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const it of items) ins.run(uuid(), floor.id, it.surfaceKind, it.targetId || null, it.materialId);
  });
  tx();
  touchFloor(floor.id);
  const assignments = db.prepare(`
    SELECT id, surface_kind AS surfaceKind, target_id AS targetId, material_id AS materialId
    FROM material_assignments WHERE floor_id = ?
  `).all(floor.id);
  res.json({ assignments });
}));

export default r;
