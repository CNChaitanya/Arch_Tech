import { httpError } from './util.js';

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const isPoint = (p) => p && isNum(p.x) && isNum(p.y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function validateGeometry(g) {
  const details = [];
  if (!g || typeof g !== 'object') {
    throw httpError(400, 'GEOMETRY_INVALID', 'geometry must be an object');
  }
  const walls = g.walls || [];
  const rooms = g.rooms || [];
  const openings = g.openings || [];
  const furniture = g.furniture || [];
  if (![walls, rooms, openings, furniture].every(Array.isArray)) {
    throw httpError(400, 'GEOMETRY_INVALID', 'walls/rooms/openings/furniture must be arrays');
  }

  const wallById = new Map();
  const seen = new Set();
  for (const w of walls) {
    if (!w?.id || typeof w.id !== 'string') { details.push({ entity: 'wall', reason: 'missing_id' }); continue; }
    if (seen.has(w.id)) { details.push({ entity: 'wall', id: w.id, reason: 'duplicate_id' }); continue; }
    seen.add(w.id);
    if (!isPoint(w.a) || !isPoint(w.b)) { details.push({ entity: 'wall', id: w.id, reason: 'bad_endpoints' }); continue; }
    if (w.thicknessOverride != null && (!isNum(w.thicknessOverride) || w.thicknessOverride <= 0)) {
      details.push({ entity: 'wall', id: w.id, reason: 'bad_thickness' });
    }
    wallById.set(w.id, w);
  }

  const oSeen = new Set();
  for (const o of openings) {
    if (!o?.id) { details.push({ entity: 'opening', reason: 'missing_id' }); continue; }
    if (oSeen.has(o.id)) { details.push({ entity: 'opening', id: o.id, reason: 'duplicate_id' }); continue; }
    oSeen.add(o.id);
    if (!['door', 'window'].includes(o.kind)) { details.push({ entity: 'opening', id: o.id, reason: 'bad_kind' }); continue; }
    const w = wallById.get(o.wallId);
    if (!w) { details.push({ entity: 'opening', id: o.id, reason: 'unknown_wall' }); continue; }
    if (!isNum(o.width) || o.width <= 0) { details.push({ entity: 'opening', id: o.id, reason: 'bad_width' }); continue; }
    if (!isNum(o.height) || o.height <= 0) { details.push({ entity: 'opening', id: o.id, reason: 'bad_height' }); continue; }
    if (!isNum(o.sillHeight) || o.sillHeight < 0) { details.push({ entity: 'opening', id: o.id, reason: 'bad_sill' }); continue; }
    const wl = distance(w.a, w.b);
    if (!isNum(o.offset) || o.offset < 0 || o.offset + o.width > wl + 1e-6) {
      details.push({ entity: 'opening', id: o.id, reason: 'offset_out_of_range' });
    }
  }

  const rSeen = new Set();
  for (const r of rooms) {
    if (!r?.id) { details.push({ entity: 'room', reason: 'missing_id' }); continue; }
    if (rSeen.has(r.id)) { details.push({ entity: 'room', id: r.id, reason: 'duplicate_id' }); continue; }
    rSeen.add(r.id);
    if (typeof r.label !== 'string') { details.push({ entity: 'room', id: r.id, reason: 'bad_label' }); continue; }
    if (!Array.isArray(r.polygon) || r.polygon.length < 3 || !r.polygon.every(isPoint)) {
      details.push({ entity: 'room', id: r.id, reason: 'bad_polygon' });
    }
    if (Array.isArray(r.wallIds)) {
      for (const wid of r.wallIds) if (!wallById.has(wid)) {
        details.push({ entity: 'room', id: r.id, reason: 'unknown_wall_ref', wallId: wid });
      }
    }
  }

  const fSeen = new Set();
  for (const f of furniture) {
    if (!f?.id) { details.push({ entity: 'furniture', reason: 'missing_id' }); continue; }
    if (fSeen.has(f.id)) { details.push({ entity: 'furniture', id: f.id, reason: 'duplicate_id' }); continue; }
    fSeen.add(f.id);
    if (typeof f.symbol !== 'string') details.push({ entity: 'furniture', id: f.id, reason: 'bad_symbol' });
    if (!isNum(f.x) || !isNum(f.y)) details.push({ entity: 'furniture', id: f.id, reason: 'bad_position' });
    if (!isNum(f.rotation)) details.push({ entity: 'furniture', id: f.id, reason: 'bad_rotation' });
    if (!isNum(f.width) || f.width <= 0 || !isNum(f.depth) || f.depth <= 0) {
      details.push({ entity: 'furniture', id: f.id, reason: 'bad_size' });
    }
  }

  if (details.length) {
    throw httpError(400, 'GEOMETRY_INVALID', `Geometry has ${details.length} problem(s)`, details);
  }

  return { walls, rooms, openings, furniture };
}
