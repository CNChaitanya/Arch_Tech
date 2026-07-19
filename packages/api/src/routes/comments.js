import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { loadMembership } from '../rbac.js';
import { ah, httpError, uuid, parseJSON } from '../util.js';

const r = Router({ mergeParams: true });
r.use(requireAuth, loadMembership);

r.get('/floors/:floorId/comments', ah(async (req, res) => {
  const floor = db.prepare('SELECT id FROM floors WHERE id = ? AND project_id = ?')
    .get(req.params.floorId, req.project.id);
  if (!floor) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  const rows = db.prepare(`
    SELECT c.id, c.body, c.anchor, c.resolved_at AS resolvedAt, c.created_at AS createdAt,
           u.id AS authorId, u.display_name AS authorName, u.email AS authorEmail
    FROM comments c JOIN users u ON u.id = c.author_id
    WHERE c.floor_id = ?
    ORDER BY c.created_at DESC
    LIMIT 200
  `).all(floor.id);
  res.json({
    comments: rows.map(r => ({ ...r, anchor: parseJSON(r.anchor) }))
  });
}));

r.post('/floors/:floorId/comments', ah(async (req, res) => {
  const floor = db.prepare('SELECT id FROM floors WHERE id = ? AND project_id = ?')
    .get(req.params.floorId, req.project.id);
  if (!floor) throw httpError(404, 'NOT_FOUND', 'Floor not found');
  const { body, anchor = null } = req.body || {};
  if (!body || typeof body !== 'string' || !body.trim()) {
    throw httpError(400, 'VALIDATION', 'body required');
  }
  const id = uuid();
  db.prepare(`
    INSERT INTO comments (id, floor_id, author_id, body, anchor) VALUES (?, ?, ?, ?, ?)
  `).run(id, floor.id, req.user.id, body.trim(), anchor ? JSON.stringify(anchor) : null);
  const row = db.prepare(`
    SELECT c.id, c.body, c.anchor, c.resolved_at AS resolvedAt, c.created_at AS createdAt,
           u.id AS authorId, u.display_name AS authorName, u.email AS authorEmail
    FROM comments c JOIN users u ON u.id = c.author_id WHERE c.id = ?
  `).get(id);
  res.status(201).json({ comment: { ...row, anchor: parseJSON(row.anchor) } });
}));

r.patch('/comments/:commentId', ah(async (req, res) => {
  const c = db.prepare(`
    SELECT c.id, c.author_id, c.floor_id
    FROM comments c JOIN floors f ON f.id = c.floor_id
    WHERE c.id = ? AND f.project_id = ?
  `).get(req.params.commentId, req.project.id);
  if (!c) throw httpError(404, 'NOT_FOUND', 'Comment not found');
  const canEdit = c.author_id === req.user.id || req.membership.role === 'designer';
  if (!canEdit) throw httpError(403, 'FORBIDDEN', 'Only author or designer can edit');
  const { body, resolved } = req.body || {};
  const updates = [], args = [];
  if (body !== undefined) { updates.push('body = ?'); args.push(String(body)); }
  if (resolved !== undefined) {
    updates.push('resolved_at = ?');
    args.push(resolved ? new Date().toISOString() : null);
  }
  if (!updates.length) return res.json({ ok: true });
  args.push(c.id);
  db.prepare(`UPDATE comments SET ${updates.join(', ')} WHERE id = ?`).run(...args);
  res.json({ ok: true });
}));

r.delete('/comments/:commentId', ah(async (req, res) => {
  const c = db.prepare(`
    SELECT c.id, c.author_id
    FROM comments c JOIN floors f ON f.id = c.floor_id
    WHERE c.id = ? AND f.project_id = ?
  `).get(req.params.commentId, req.project.id);
  if (!c) throw httpError(404, 'NOT_FOUND', 'Comment not found');
  const canDelete = c.author_id === req.user.id || req.membership.role === 'designer';
  if (!canDelete) throw httpError(403, 'FORBIDDEN', 'Only author or designer can delete');
  db.prepare('DELETE FROM comments WHERE id = ?').run(c.id);
  res.json({ ok: true });
}));

export default r;
