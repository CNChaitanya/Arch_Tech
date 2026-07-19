import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from './db.js';
import { httpError, sha256, opaqueToken, uuid } from './util.js';

const JWT_SECRET = process.env.ARCHTECH_JWT_SECRET || 'dev-only-secret-change-me';
const ACCESS_TTL_S = 60 * 60 * 24;         // 24h
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30d

export const hashPassword = (pw) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw, h) => bcrypt.compare(pw, h);

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: ACCESS_TTL_S
  });
}

export function issueRefreshToken(userId) {
  const raw = opaqueToken(48);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)'
  ).run(uuid(), userId, sha256(raw), expiresAt);
  return { raw, expiresAt };
}

export function rotateRefreshToken(raw) {
  const h = sha256(raw);
  const row = db.prepare(
    `SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = ?`
  ).get(h);
  if (!row || row.revoked_at || new Date(row.expires_at) < new Date()) {
    throw httpError(401, 'UNAUTHENTICATED', 'Invalid refresh token');
  }
  db.prepare(`UPDATE refresh_tokens SET revoked_at = datetime('now') WHERE id = ?`).run(row.id);
  return { userId: row.user_id, ...issueRefreshToken(row.user_id) };
}

export function revokeRefreshToken(raw) {
  if (!raw) return;
  db.prepare(`UPDATE refresh_tokens SET revoked_at = datetime('now') WHERE token_hash = ?`)
    .run(sha256(raw));
}

// Attaches req.user (or 401s) based on bearer token.
export function requireAuth(req, _res, next) {
  try {
    const h = req.headers.authorization || '';
    const [, tok] = h.match(/^Bearer (.+)$/i) || [];
    if (!tok) throw httpError(401, 'UNAUTHENTICATED', 'Missing bearer token');
    const payload = jwt.verify(tok, JWT_SECRET);
    const user = db.prepare('SELECT id, email, display_name FROM users WHERE id = ?').get(payload.sub);
    if (!user) throw httpError(401, 'UNAUTHENTICATED', 'User no longer exists');
    req.user = user;
    next();
  } catch (e) {
    next(e.status ? e : httpError(401, 'UNAUTHENTICATED', 'Invalid token'));
  }
}

// Optional-auth variant for endpoints that behave differently for signed-in callers.
export function tryAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const [, tok] = h.match(/^Bearer (.+)$/i) || [];
  if (!tok) return next();
  try {
    const payload = jwt.verify(tok, JWT_SECRET);
    req.user = db.prepare('SELECT id, email, display_name FROM users WHERE id = ?').get(payload.sub) || undefined;
  } catch { /* ignore */ }
  next();
}
