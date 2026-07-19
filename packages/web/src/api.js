// Thin fetch wrapper with:
//   - bearer token from the auth store
//   - one-shot refresh on 401 (rotates the httpOnly cookie transparently)
//   - JSON error envelope → thrown Error with .code, .status, .details
import { useAuth } from './auth.js';

const BASE = '/api/v1';

class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function raw(path, { method = 'GET', body, token, headers } = {}) {
  const h = { ...(headers || {}) };
  if (body !== undefined && !(body instanceof FormData)) h['content-type'] = 'application/json';
  if (token) h.authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method, headers: h, body: body === undefined ? undefined :
      (body instanceof FormData ? body : JSON.stringify(body)),
    credentials: 'include'
  });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* leave null */ }
  if (!res.ok) {
    const e = (json && json.error) || {};
    throw new ApiError({ status: res.status, code: e.code, message: e.message || res.statusText, details: e.details });
  }
  return json;
}

let refreshing = null;

export async function api(path, opts = {}) {
  const state = useAuth.getState();
  try {
    return await raw(path, { ...opts, token: state.accessToken });
  } catch (e) {
    if (e.status !== 401 || opts._retried) throw e;
    // Attempt one refresh, share the in-flight promise across parallel callers.
    refreshing = refreshing || raw('/auth/refresh', { method: 'POST' })
      .then((r) => { useAuth.getState().setAccessToken(r.accessToken); return r; })
      .catch((err) => { useAuth.getState().logout(); throw err; })
      .finally(() => { refreshing = null; });
    try {
      await refreshing;
    } catch {
      throw e;
    }
    return api(path, { ...opts, _retried: true });
  }
}

export const Api = {
  // Auth
  signup: (body) => api('/auth/signup', { method: 'POST', body }),
  login:  (body) => api('/auth/login',  { method: 'POST', body }),
  devLogin: ()    => api('/auth/dev-login', { method: 'POST' }),
  logout: ()     => api('/auth/logout', { method: 'POST' }),
  me:     ()     => api('/auth/me'),
  patchMe:      (body) => api('/auth/me', { method: 'PATCH', body }),
  putPreferences: (preferences) => api('/auth/me/preferences', { method: 'PUT', body: { preferences } }),
  activity:     ()     => api('/auth/me/activity'),
  invitePreview: (token) => api(`/invites/preview?token=${encodeURIComponent(token)}`),

  // Projects
  listProjects:   ()             => api('/projects'),
  createProject:  (body)         => api('/projects', { method: 'POST', body }),
  getProject:     (id)           => api(`/projects/${id}`),
  patchProject:   (id, body)     => api(`/projects/${id}`, { method: 'PATCH', body }),
  deleteProject:  (id)           => api(`/projects/${id}`, { method: 'DELETE' }),
  duplicateProject:(id)          => api(`/projects/${id}/duplicate`, { method: 'POST' }),
  putThumbnail:   (id, dataUrl)  => api(`/projects/${id}/thumbnail`, { method: 'PUT', body: { dataUrl } }),

  // Invites
  createInvite: (pid)            => api(`/projects/${pid}/invites`, { method: 'POST', headers: { 'x-app-origin': location.origin } }),
  listInvites:  (pid)            => api(`/projects/${pid}/invites`),

  // Floors
  listFloors:    (pid)                    => api(`/projects/${pid}/floors`),
  createFloor:   (pid, body)              => api(`/projects/${pid}/floors`, { method: 'POST', body }),
  getFloor:      (pid, fid)               => api(`/projects/${pid}/floors/${fid}`),
  putGeometry:   (pid, fid, geometry, baseUpdatedAt) =>
    api(`/projects/${pid}/floors/${fid}/geometry`, { method: 'PUT', body: { geometry, baseUpdatedAt } }),
  patchFloor:    (pid, fid, body)         => api(`/projects/${pid}/floors/${fid}`, { method: 'PATCH', body }),
  deleteFloor:   (pid, fid)               => api(`/projects/${pid}/floors/${fid}`, { method: 'DELETE' }),
  duplicateFloor:(pid, fid)               => api(`/projects/${pid}/floors/${fid}/duplicate`, { method: 'POST' }),

  // Materials
  listMaterials:      (pid)               => api(`/projects/${pid}/materials`),
  putAssignments:     (pid, fid, items)   => api(`/projects/${pid}/floors/${fid}/assignments`, { method: 'PUT', body: { assignments: items } }),

  // Comments
  listComments: (pid, fid)                => api(`/projects/${pid}/floors/${fid}/comments`),
  postComment:  (pid, fid, body)          => api(`/projects/${pid}/floors/${fid}/comments`, { method: 'POST', body }),
  patchComment: (pid, cid, body)          => api(`/projects/${pid}/comments/${cid}`, { method: 'PATCH', body }),
  deleteComment:(pid, cid)                => api(`/projects/${pid}/comments/${cid}`, { method: 'DELETE' })
};
