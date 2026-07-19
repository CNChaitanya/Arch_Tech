import { randomUUID, createHash, randomBytes } from 'node:crypto';

export const uuid = () => randomUUID();
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const opaqueToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export function httpError(status, code, message, details) {
  const e = new Error(message);
  e.status = status;
  e.code = code;
  e.details = details;
  return e;
}

// Async handler wrapper so route handlers can throw and get JSON error envelopes.
export function ah(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function parseJSON(text, fallback = null) {
  if (text == null) return fallback;
  try { return JSON.parse(text); } catch { return fallback; }
}
