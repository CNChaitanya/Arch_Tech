import { db } from './db.js';
import { httpError } from './util.js';

// Look up caller's membership on the URL's :projectId. 404 (not 403) if the
// project exists but the caller isn't a member — avoids leaking existence.
export function loadMembership(req, _res, next) {
  const projectId = req.params.projectId || req.params.id;
  if (!projectId) return next(httpError(404, 'NOT_FOUND', 'Project id missing from route'));
  const proj = db.prepare('SELECT id, owner_id, status FROM projects WHERE id = ?').get(projectId);
  if (!proj) return next(httpError(404, 'NOT_FOUND', 'Project not found'));
  const m = db.prepare(
    'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?'
  ).get(projectId, req.user.id);
  if (!m) return next(httpError(404, 'NOT_FOUND', 'Project not found'));
  req.project = proj;
  req.membership = m;
  next();
}

export function requireRole(...allowed) {
  return (req, _res, next) => {
    if (!req.membership) return next(httpError(500, 'SERVER_ERROR', 'loadMembership missing'));
    if (!allowed.includes(req.membership.role)) {
      return next(httpError(403, 'FORBIDDEN', `Requires role: ${allowed.join(' or ')}`));
    }
    next();
  };
}

export function requireOwner(req, _res, next) {
  if (req.project.owner_id !== req.user.id) {
    return next(httpError(403, 'FORBIDDEN', 'Owner only'));
  }
  next();
}
