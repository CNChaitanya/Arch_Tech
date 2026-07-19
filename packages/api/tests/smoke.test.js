import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Isolated DB per test process.
process.env.ARCHTECH_DB = join(mkdtempSync(join(tmpdir(), 'archtech-')), 'test.db');
process.env.ARCHTECH_JWT_SECRET = 'test-secret';

const { default: app } = await import('../src/index.js');
const { db } = await import('../src/db.js');

const server = app.listen(0);
await new Promise((r) => server.once('listening', r));
const port = server.address().port;
const url = (p) => `http://127.0.0.1:${port}${p}`;

async function req(method, path, { body, token, cookie } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  const res = await fetch(url(path), {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* html/text */ }
  return { status: res.status, json, setCookie };
}

// Helper: sign up + return { token, userId, cookie }.
async function signup(email, password = 'password123!', displayName = 'Test User', inviteToken) {
  const r = await req('POST', '/api/v1/auth/signup', {
    body: { email, password, displayName, inviteToken }
  });
  assert.equal(r.status, 201, `signup ${email}: ${JSON.stringify(r.json)}`);
  return {
    token: r.json.accessToken,
    userId: r.json.user.id,
    memberships: r.json.memberships,
    cookie: r.setCookie
  };
}

test('health check works', async () => {
  const r = await req('GET', '/api/v1/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
});

test('signup + login + me round-trip', async () => {
  const s = await signup('designer1@test.com');
  const me = await req('GET', '/api/v1/auth/me', { token: s.token });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.email, 'designer1@test.com');
  const login = await req('POST', '/api/v1/auth/login', {
    body: { email: 'designer1@test.com', password: 'password123!' }
  });
  assert.equal(login.status, 200);
});

test('designer creates project, gets ground floor auto-added', async () => {
  const s = await signup('designer2@test.com');
  const c = await req('POST', '/api/v1/projects', {
    token: s.token, body: { name: 'Beach House', unitSystem: 'imperial' }
  });
  assert.equal(c.status, 201);
  const pid = c.json.project.id;
  const detail = await req('GET', `/api/v1/projects/${pid}`, { token: s.token });
  assert.equal(detail.status, 200);
  assert.equal(detail.json.floors.length, 1);
  assert.equal(detail.json.floors[0].name, 'Ground');
});

test('geometry PUT validates opening past wall end', async () => {
  const s = await signup('designer3@test.com');
  const c = await req('POST', '/api/v1/projects', { token: s.token, body: { name: 'X' } });
  const pid = c.json.project.id;
  const fid = (await req('GET', `/api/v1/projects/${pid}`, { token: s.token })).json.floors[0].id;

  // Wall 10 units long, opening at offset 9 with width 5 → past end.
  const bad = await req('PUT', `/api/v1/projects/${pid}/floors/${fid}/geometry`, {
    token: s.token,
    body: { geometry: {
      walls: [{ id: 'w1', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }],
      openings: [{ id: 'o1', kind: 'door', wallId: 'w1', offset: 9, width: 5, height: 7, sillHeight: 0 }],
      rooms: [], furniture: []
    }}
  });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error.code, 'GEOMETRY_INVALID');
  assert.ok(bad.json.error.details.some(d => d.reason === 'offset_out_of_range'));

  // Fix it and re-save.
  const good = await req('PUT', `/api/v1/projects/${pid}/floors/${fid}/geometry`, {
    token: s.token,
    body: { geometry: {
      walls: [{ id: 'w1', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }],
      openings: [{ id: 'o1', kind: 'door', wallId: 'w1', offset: 2, width: 3, height: 7, sillHeight: 0 }],
      rooms: [], furniture: []
    }}
  });
  assert.equal(good.status, 200);
});

test('invite → client signup → client cannot edit', async () => {
  const designer = await signup('d4@test.com');
  const pj = await req('POST', '/api/v1/projects', { token: designer.token, body: { name: 'Villa' } });
  const pid = pj.json.project.id;

  const inv = await req('POST', `/api/v1/projects/${pid}/invites`, { token: designer.token });
  assert.equal(inv.status, 201);
  const inviteToken = inv.json.inviteToken;

  const preview = await req('GET', `/api/v1/invites/preview?token=${inviteToken}`);
  assert.equal(preview.status, 200);
  assert.equal(preview.json.projectName, 'Villa');
  assert.equal(preview.json.valid, true);

  const client = await signup('c4@test.com', 'password123!', 'Client One', inviteToken);
  assert.equal(client.memberships.length, 1);
  assert.equal(client.memberships[0].projectId, pid);
  assert.equal(client.memberships[0].role, 'client');

  // Client can read.
  const detail = await req('GET', `/api/v1/projects/${pid}`, { token: client.token });
  assert.equal(detail.status, 200);
  assert.equal(detail.json.role, 'client');

  // But cannot edit geometry.
  const fid = detail.json.floors[0].id;
  const bad = await req('PUT', `/api/v1/projects/${pid}/floors/${fid}/geometry`, {
    token: client.token,
    body: { geometry: { walls: [], rooms: [], openings: [], furniture: [] } }
  });
  assert.equal(bad.status, 403);
  assert.equal(bad.json.error.code, 'FORBIDDEN');
});

test('client can post a comment on a floor', async () => {
  const designer = await signup('d5@test.com');
  const pj = await req('POST', '/api/v1/projects', { token: designer.token, body: { name: 'Loft' } });
  const pid = pj.json.project.id;
  const fid = (await req('GET', `/api/v1/projects/${pid}`, { token: designer.token })).json.floors[0].id;
  const inv = await req('POST', `/api/v1/projects/${pid}/invites`, { token: designer.token });
  const client = await signup('c5@test.com', 'password123!', 'C', inv.json.inviteToken);

  const c = await req('POST', `/api/v1/projects/${pid}/floors/${fid}/comments`, {
    token: client.token, body: { body: 'Can we widen the kitchen?' }
  });
  assert.equal(c.status, 201);
  assert.equal(c.json.comment.authorName, 'C');

  const list = await req('GET', `/api/v1/projects/${pid}/floors/${fid}/comments`, { token: designer.token });
  assert.equal(list.status, 200);
  assert.equal(list.json.comments.length, 1);
});

test('non-member gets 404 on someone else\'s project', async () => {
  const a = await signup('a@test.com');
  const b = await signup('b@test.com');
  const pj = await req('POST', '/api/v1/projects', { token: a.token, body: { name: 'Private' } });
  const pid = pj.json.project.id;
  const r = await req('GET', `/api/v1/projects/${pid}`, { token: b.token });
  assert.equal(r.status, 404);
});

test('material assignments replace-set atomically', async () => {
  const s = await signup('d6@test.com');
  const pj = await req('POST', '/api/v1/projects', { token: s.token, body: { name: 'Mat test' } });
  const pid = pj.json.project.id;
  const fid = (await req('GET', `/api/v1/projects/${pid}`, { token: s.token })).json.floors[0].id;
  const mats = (await req('GET', `/api/v1/projects/${pid}/materials`, { token: s.token })).json.materials;
  const wallMat = mats.find(m => m.appliesTo.includes('wall'));
  const floorMat = mats.find(m => m.appliesTo.includes('floor'));
  const put = await req('PUT', `/api/v1/projects/${pid}/floors/${fid}/assignments`, {
    token: s.token,
    body: { assignments: [
      { surfaceKind: 'wall',  targetId: null, materialId: wallMat.id },
      { surfaceKind: 'floor', targetId: null, materialId: floorMat.id }
    ]}
  });
  assert.equal(put.status, 200);
  assert.equal(put.json.assignments.length, 2);
});

// Shut down at the end.
test('shutdown', () => {
  server.close();
  db.close();
});
