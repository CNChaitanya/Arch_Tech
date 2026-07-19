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
  res.json({
    user: { id: req.user.id, email: req.user.email, displayName: req.user.display_name },
    memberships
  });
}));

export default r;
