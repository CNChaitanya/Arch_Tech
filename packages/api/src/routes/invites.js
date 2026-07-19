import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { loadMembership, requireRole } from '../rbac.js';
import { ah, httpError, uuid, opaqueToken, sha256 } from '../util.js';

const r = Router();

// Public preview so the signup page can show which project is being joined.
r.get('/invites/preview', ah(async (req, res) => {
  const token = req.query.token;
  if (!token) throw httpError(400, 'VALIDATION', 'token required');
  const row = db.prepare(`
    SELECT pi.role, pi.expires_at AS expiresAt, pi.consumed_by AS consumedBy, p.name AS projectName
    FROM project_invites pi JOIN projects p ON p.id = pi.project_id
    WHERE pi.token_hash = ?
  `).get(sha256(token));
  if (!row) throw httpError(404, 'NOT_FOUND', 'Invite not found');
  const expired = new Date(row.expiresAt) < new Date();
  res.json({
    projectName: row.projectName,
    role: row.role,
    valid: !row.consumedBy && !expired,
    consumed: !!row.consumedBy,
    expired
  });
}));

// Everything below requires auth + designer role on the project.
const inner = Router({ mergeParams: true });
inner.use(requireAuth, loadMembership, requireRole('designer'));

inner.post('/', ah(async (req, res) => {
  const role = 'client'; // MVP only invites clients
  const tokenRaw = opaqueToken(24);
  const id = uuid();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(`
    INSERT INTO project_invites (id, project_id, role, token_hash, created_by, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, req.project.id, role, sha256(tokenRaw), req.user.id, expiresAt);

  // Base URL is what a client would visit. Frontend origin is passed via header
  // or falls back to the request host.
  const origin = req.headers['x-app-origin'] || `${req.protocol}://${req.get('host')}`;
  res.status(201).json({
    invite: { id, role, expiresAt },
    inviteToken: tokenRaw,
    url: `${origin}/signup?invite=${encodeURIComponent(tokenRaw)}`
  });
}));

inner.get('/', ah(async (req, res) => {
  const rows = db.prepare(`
    SELECT id, role, expires_at AS expiresAt, consumed_by AS consumedBy,
           consumed_at AS consumedAt, created_at AS createdAt
    FROM project_invites WHERE project_id = ? ORDER BY created_at DESC
  `).all(req.project.id);
  res.json({ invites: rows });
}));

inner.delete('/:inviteId', ah(async (req, res) => {
  const info = db.prepare('DELETE FROM project_invites WHERE id = ? AND project_id = ?')
    .run(req.params.inviteId, req.project.id);
  if (!info.changes) throw httpError(404, 'NOT_FOUND', 'Invite not found');
  res.json({ ok: true });
}));

r.use('/projects/:projectId/invites', inner);

export default r;
