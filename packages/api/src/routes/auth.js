import { Router } from 'express';
import { db } from '../db.js';
import {
  hashPassword, verifyPassword,
  signAccessToken, issueRefreshToken,
  rotateRefreshToken, revokeRefreshToken,
  requireAuth
} from '../auth.js';
import { ah, httpError, uuid, sha256 } from '../util.js';

const REFRESH_COOKIE = 'archtech_rt';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/v1/auth'
};

const r = Router();

r.post('/signup', ah(async (req, res) => {
  const { email, password, displayName, inviteToken } = req.body || {};
  if (!email || !password || !displayName) {
    throw httpError(400, 'VALIDATION', 'email, password, displayName required');
  }
  if (password.length < 8) throw httpError(400, 'VALIDATION', 'password too short (min 8)');

  const dupe = db.prepare('SELECT 1 FROM users WHERE email = ?').get(email);
  if (dupe) throw httpError(409, 'CONFLICT', 'Email already registered');

  const userId = uuid();
  const passwordHash = await hashPassword(password);

  const memberships = [];
  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)'
    ).run(userId, email, passwordHash, displayName);

    if (inviteToken) {
      const invite = db.prepare(
        `SELECT id, project_id, role, expires_at, consumed_by
         FROM project_invites WHERE token_hash = ?`
      ).get(sha256(inviteToken));
      if (!invite) throw httpError(400, 'VALIDATION', 'Invite token invalid');
      if (invite.consumed_by) throw httpError(409, 'CONFLICT', 'Invite already used');
      if (new Date(invite.expires_at) < new Date()) throw httpError(400, 'VALIDATION', 'Invite expired');
      db.prepare(
        `INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)`
      ).run(invite.project_id, userId, invite.role);
      db.prepare(
        `UPDATE project_invites SET consumed_by = ?, consumed_at = datetime('now') WHERE id = ?`
      ).run(userId, invite.id);
      memberships.push({ projectId: invite.project_id, role: invite.role });
    }
  });
  tx();

  const user = db.prepare('SELECT id, email, display_name FROM users WHERE id = ?').get(userId);
  const accessToken = signAccessToken(user);
  const { raw } = issueRefreshToken(user.id);
  res.cookie(REFRESH_COOKIE, raw, cookieOpts);
  res.status(201).json({
    user: { id: user.id, email: user.email, displayName: user.display_name },
    accessToken,
    memberships
  });
}));

r.post('/login', ah(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw httpError(400, 'VALIDATION', 'email, password required');
  const row = db.prepare(
    'SELECT id, email, password_hash, display_name FROM users WHERE email = ?'
  ).get(email);
  if (!row) throw httpError(401, 'UNAUTHENTICATED', 'Invalid credentials');
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) throw httpError(401, 'UNAUTHENTICATED', 'Invalid credentials');

  const accessToken = signAccessToken(row);
  const { raw } = issueRefreshToken(row.id);
  res.cookie(REFRESH_COOKIE, raw, cookieOpts);
  const memberships = db.prepare(
    'SELECT project_id AS projectId, role FROM project_members WHERE user_id = ?'
  ).all(row.id);
  res.json({
    user: { id: row.id, email: row.email, displayName: row.display_name },
    accessToken,
    memberships
  });
}));

// Dev-only shortcut: bypass credentials, sign in as a fixed local user. Guarded
// by NODE_ENV so it can never light up in production, and additionally by
// ARCHTECH_DISABLE_DEV_LOGIN=1 if a maintainer wants it off in dev too.
r.post('/dev-login', ah(async (req, res) => {
  if (process.env.NODE_ENV === 'production' || process.env.ARCHTECH_DISABLE_DEV_LOGIN === '1') {
    throw httpError(404, 'NOT_FOUND', 'No route: POST /auth/dev-login');
  }
  const email = 'dev@arch-tech.local';
  const displayName = 'Developer';
  let row = db.prepare('SELECT id, email, display_name FROM users WHERE email = ?').get(email);
  if (!row) {
    const userId = uuid();
    const passwordHash = await hashPassword('dev-access-' + uuid());
    db.prepare('INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)')
      .run(userId, email, passwordHash, displayName);
    row = { id: userId, email, display_name: displayName };
  }
  const accessToken = signAccessToken(row);
  const { raw } = issueRefreshToken(row.id);
  res.cookie(REFRESH_COOKIE, raw, cookieOpts);
  const memberships = db.prepare(
    'SELECT project_id AS projectId, role FROM project_members WHERE user_id = ?'
  ).all(row.id);
  res.json({
    user: { id: row.id, email: row.email, displayName: row.display_name },
    accessToken,
    memberships
  });
}));

r.post('/refresh', ah(async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE];
  if (!raw) throw httpError(401, 'UNAUTHENTICATED', 'No refresh cookie');
  const rotated = rotateRefreshToken(raw);
  const user = db.prepare('SELECT id, email, display_name FROM users WHERE id = ?').get(rotated.userId);
  res.cookie(REFRESH_COOKIE, rotated.raw, cookieOpts);
  res.json({ accessToken: signAccessToken(user) });
}));

r.post('/logout', ah(async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE];
  revokeRefreshToken(raw);
  res.clearCookie(REFRESH_COOKIE, cookieOpts);
  res.json({ ok: true });
}));

r.get('/me', requireAuth, ah(async (req, res) => {
  const memberships = db.prepare(
    'SELECT project_id AS projectId, role FROM project_members WHERE user_id = ?'
  ).all(req.user.id);
  const prefs = db.prepare('SELECT preferences FROM users WHERE id = ?').get(req.user.id);
  let preferences = {};
  try { preferences = JSON.parse(prefs?.preferences || '{}'); } catch {}
  res.json({
    user: { id: req.user.id, email: req.user.email, displayName: req.user.display_name },
    memberships,
    preferences
  });
}));

// v2: profile edits. displayName is free-form. Password change verifies the
// current password to prevent session-hijack promotions.
r.patch('/me', requireAuth, ah(async (req, res) => {
  const { displayName, currentPassword, newPassword } = req.body || {};
  const updates = [], args = [];
  if (displayName !== undefined) {
    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 1) {
      throw httpError(400, 'VALIDATION', 'displayName required');
    }
    updates.push('display_name = ?'); args.push(displayName.trim());
  }
  if (newPassword) {
    if (!currentPassword) throw httpError(400, 'VALIDATION', 'currentPassword required to change password');
    if (newPassword.length < 8) throw httpError(400, 'VALIDATION', 'newPassword too short (min 8)');
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    const ok = await verifyPassword(currentPassword, row.password_hash);
    if (!ok) throw httpError(401, 'UNAUTHENTICATED', 'Current password is wrong');
    updates.push('password_hash = ?');
    args.push(await hashPassword(newPassword));
  }
  if (!updates.length) return res.json({ ok: true });
  args.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...args);
  const user = db.prepare('SELECT id, email, display_name FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: { id: user.id, email: user.email, displayName: user.display_name } });
}));

r.put('/me/preferences', requireAuth, ah(async (req, res) => {
  const prefs = req.body?.preferences;
  if (prefs == null || typeof prefs !== 'object') {
    throw httpError(400, 'VALIDATION', 'preferences object required');
  }
  db.prepare('UPDATE users SET preferences = ? WHERE id = ?')
    .run(JSON.stringify(prefs), req.user.id);
  res.json({ preferences: prefs });
}));

// v2: activity feed — union of comments, project status changes, and invite
// events across every project the caller is a member of. Newest first.
r.get('/me/activity', requireAuth, ah(async (req, res) => {
  const uid = req.user.id;
  const events = [];

  const comments = db.prepare(`
    SELECT 'comment' AS kind, c.id, c.body, c.created_at, c.floor_id,
           f.name AS floor_name, f.project_id, p.name AS project_name,
           u.display_name AS actor_name, u.id AS actor_id, pm.role AS caller_role
    FROM comments c
    JOIN floors f ON f.id = c.floor_id
    JOIN projects p ON p.id = f.project_id
    JOIN users u ON u.id = c.author_id
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    ORDER BY c.created_at DESC
    LIMIT 80
  `).all(uid);
  for (const c of comments) events.push({
    kind: 'comment',
    at: c.created_at,
    projectId: c.project_id, projectName: c.project_name,
    floorId: c.floor_id, floorName: c.floor_name,
    actorName: c.actor_name, actorId: c.actor_id,
    preview: c.body.length > 140 ? c.body.slice(0, 140) + '…' : c.body
  });

  const invites = db.prepare(`
    SELECT 'invite' AS kind, pi.id, pi.role, pi.created_at, pi.consumed_at,
           p.id AS project_id, p.name AS project_name,
           uc.display_name AS creator_name,
           uu.display_name AS user_name
    FROM project_invites pi
    JOIN projects p ON p.id = pi.project_id
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    LEFT JOIN users uc ON uc.id = pi.created_by
    LEFT JOIN users uu ON uu.id = pi.consumed_by
    ORDER BY pi.created_at DESC
    LIMIT 40
  `).all(uid);
  for (const i of invites) {
    events.push({
      kind: 'invite_created',
      at: i.created_at,
      projectId: i.project_id, projectName: i.project_name,
      actorName: i.creator_name || 'Someone',
      preview: `sent a ${i.role} invite`
    });
    if (i.consumed_at) events.push({
      kind: 'invite_accepted',
      at: i.consumed_at,
      projectId: i.project_id, projectName: i.project_name,
      actorName: i.user_name || 'Someone',
      preview: `joined as ${i.role}`
    });
  }

  // Project creation events (proxied by created_at)
  const projects = db.prepare(`
    SELECT 'project_created' AS kind, p.id, p.name, p.created_at,
           u.display_name AS actor_name
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    JOIN users u ON u.id = p.owner_id
    ORDER BY p.created_at DESC
    LIMIT 40
  `).all(uid);
  for (const p of projects) events.push({
    kind: 'project_created',
    at: p.created_at,
    projectId: p.id, projectName: p.name,
    actorName: p.actor_name,
    preview: 'created the project'
  });

  events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  res.json({ events: events.slice(0, 100) });
}));

export default r;
