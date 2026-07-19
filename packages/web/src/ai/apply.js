// ─── AI Assist §6 · Applier ───────────────────────────────────────────────
//
// Rule-based mutator. Given a `parsedCommand` (from parser.js) and the
// current floor context, returns a NEW geometry object (never mutates the
// input), a `changed` list summarizing what moved (feeds the diff preview),
// and `warnings` for anything ambiguous — no exceptions bubble up.
//
// This module honors the Phase-0 geometry invariants documented in
// docs/phase-0-contract.md §4:
//   1. Every Opening.wallId matches an existing Wall.id
//   2. 0 ≤ Opening.offset ≤ length(wall) − Opening.width
//   3. Room.wallIds all exist in walls[]
//   4. Wall thickness > 0; opening width > 0
//   5. Duplicate ids within any array are rejected
//
// When a command would break an invariant we return a warning and leave the
// geometry unchanged. The panel surfaces those to the user in the transcript.

import { uid, dist, clampOpening, polygonArea } from '../editor2d/geometry.js';

// Public shape:
//   applyCommand(command, ctx) => {
//     nextGeometry:  new geometry OR the same reference if nothing changed
//     changed:       [{ entity, id?, before, after, note }]
//     warnings:      ['human-readable string', ...]
//   }
//
// ctx = {
//   geometry,           // required
//   floor,              // { wallHeight, wallThickness, ... } — optional
//   materials,          // material presets, optional (for material commands)
//   selectedRoomId,     // optional, drives '__selected__' target resolution
//   selectedWallId,     // optional, drives { selected: true } wall refs
//   unitSystem          // 'imperial' | 'metric', optional
// }
export function applyCommand(command, ctx = {}) {
  const geometry = ctx.geometry || { walls: [], rooms: [], openings: [], furniture: [] };
  const noop = { nextGeometry: geometry, nextFloor: null, changed: [], warnings: [] };

  if (!command) return noop;

  switch (command.kind) {
    case 'resize':        return resizeRoom(command, ctx, geometry);
    case 'rename':        return renameRoom(command, ctx, geometry);
    case 'add_opening':   return addOpening(command, ctx, geometry);
    case 'wall_height':   return setWallHeight(command, ctx, geometry);
    case 'material':      return changeMaterial(command, ctx, geometry);
    case 'delete_opening': return deleteOpening(command, ctx, geometry);
    case 'help':          return { ...noop, warnings: [] };
    case 'unknown':
    default:
      return { ...noop, warnings: [`Sorry — I only understand a small set of commands. Try "help".`] };
  }
}

// ---- resize -------------------------------------------------------------
//
// Grow or shrink the target room by `delta` percent by scaling its polygon
// (and the walls that form its boundary) around the polygon's centroid.
// A percent is treated as a *linear* scale factor: +20% → 1.20× on each
// side, which is ~44% more area. This matches how architects usually mean it
// ("make the kitchen a bit bigger" → wider AND deeper, not larger area).
function resizeRoom(cmd, ctx, geometry) {
  const room = findRoom(cmd.target, geometry, ctx.selectedRoomId);
  if (!room.match) {
    return {
      nextGeometry: geometry, nextFloor: null, changed: [],
      warnings: [room.warning]
    };
  }

  const pct = Number(cmd.delta);
  if (!Number.isFinite(pct) || pct === 0) {
    return {
      nextGeometry: geometry, nextFloor: null, changed: [],
      warnings: ['Resize percent missing or zero.']
    };
  }
  const factor = 1 + pct / 100;
  if (factor <= 0.05) {
    return {
      nextGeometry: geometry, nextFloor: null, changed: [],
      warnings: [`Ignoring ${pct}% — would collapse the room.`]
    };
  }

  const centroid = polygonCentroid(room.match.polygon);
  const scalePt = (p) => ({
    x: centroid.x + (p.x - centroid.x) * factor,
    y: centroid.y + (p.y - centroid.y) * factor
  });

  // Move only the boundary vertices of THIS room. Walls not on its wallIds
  // list are untouched. Snapping endpoints across rooms is left to detectRooms
  // on next canvas interaction.
  const roomWallIds = new Set(room.match.wallIds || []);
  const nextWalls = geometry.walls.map(w => {
    if (!roomWallIds.has(w.id)) return w;
    return { ...w, a: scalePt(w.a), b: scalePt(w.b) };
  });
  const nextPolygon = room.match.polygon.map(scalePt);
  const nextRooms = geometry.rooms.map(r =>
    r.id === room.match.id ? { ...r, polygon: nextPolygon } : r
  );

  // Openings live on wall.a/b coordinates via `offset`. When walls scale
  // about the centroid, existing openings need their offset scaled too, or
  // they can slide past the wall end and trip invariant #2.
  const nextOpenings = geometry.openings.map(op => {
    if (!roomWallIds.has(op.wallId)) return op;
    const oldW = geometry.walls.find(w => w.id === op.wallId);
    const newW = nextWalls.find(w => w.id === op.wallId);
    if (!oldW || !newW) return op;
    const oldLen = dist(oldW.a, oldW.b);
    const newLen = dist(newW.a, newW.b);
    const scaled = oldLen > 0 ? (op.offset / oldLen) * newLen : 0;
    return clampOpening({ ...op, offset: scaled }, newW);
  });

  const warnings = validateInvariants({ ...geometry, walls: nextWalls, openings: nextOpenings });
  if (warnings.length) {
    return { nextGeometry: geometry, nextFloor: null, changed: [], warnings };
  }

  return {
    nextGeometry: { ...geometry, walls: nextWalls, rooms: nextRooms, openings: nextOpenings },
    nextFloor: null,
    changed: [
      { entity: 'room', id: room.match.id,
        before: `${room.match.label} · ${polygonArea(room.match.polygon).toFixed(1)} sq units`,
        after:  `${room.match.label} · ${polygonArea(nextPolygon).toFixed(1)} sq units`,
        note:   `${pct > 0 ? '+' : ''}${pct}% linear` }
    ],
    warnings: []
  };
}

// ---- rename -------------------------------------------------------------
function renameRoom(cmd, ctx, geometry) {
  const room = findRoom(cmd.target, geometry, ctx.selectedRoomId);
  if (!room.match) {
    return { nextGeometry: geometry, nextFloor: null, changed: [], warnings: [room.warning] };
  }
  const label = String(cmd.label || '').trim();
  if (!label) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: ['Rename needs a new label.'] };
  }
  const nextRooms = geometry.rooms.map(r =>
    r.id === room.match.id ? { ...r, label } : r
  );
  return {
    nextGeometry: { ...geometry, rooms: nextRooms },
    nextFloor: null,
    changed: [{ entity: 'room', id: room.match.id,
                before: room.match.label, after: label, note: 'rename' }],
    warnings: []
  };
}

// ---- add opening --------------------------------------------------------
function addOpening(cmd, ctx, geometry) {
  const walls = geometry.walls || [];
  if (walls.length === 0) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: ['No walls to add an opening to.'] };
  }

  const pick = pickWall(cmd.wallRef, walls, ctx.selectedWallId);
  if (!pick.wall) {
    return { nextGeometry: geometry, nextFloor: null, changed: [], warnings: [pick.warning] };
  }

  const kind = cmd.opening === 'door' ? 'door' : 'window';
  const width  = kind === 'door' ? 3 : 3;
  const height = kind === 'door' ? 7 : 4;
  const sillHeight = kind === 'door' ? 0 : 3;

  const wallLen = dist(pick.wall.a, pick.wall.b);
  if (wallLen < width + 0.2) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: [`Wall too short (${wallLen.toFixed(1)}) to fit a ${kind}.`] };
  }

  const opening = clampOpening({
    id: uid(), kind, wallId: pick.wall.id,
    offset: Math.max(0, (wallLen - width) / 2), // centered
    width, height, sillHeight
  }, pick.wall);

  const nextOpenings = [...(geometry.openings || []), opening];
  const warnings = validateInvariants({ ...geometry, openings: nextOpenings });
  if (warnings.length) {
    return { nextGeometry: geometry, nextFloor: null, changed: [], warnings };
  }

  const wallIndex = walls.findIndex(w => w.id === pick.wall.id);
  return {
    nextGeometry: { ...geometry, openings: nextOpenings },
    nextFloor: null,
    changed: [{ entity: 'opening', id: opening.id,
                before: null, after: `${kind} on wall #${wallIndex + 1}`,
                note: `centered · width ${width}` }],
    warnings: pick.warning ? [pick.warning] : []
  };
}

// ---- wall height --------------------------------------------------------
//
// This one mutates the floor record, not the geometry object. We return a
// `nextFloor` patch alongside the untouched geometry.
function setWallHeight(cmd, ctx, geometry) {
  const len = cmd.length;
  if (!len || !Number.isFinite(len.value) || len.value <= 0) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: ['Wall height must be a positive number.'] };
  }
  const projectUnit = ctx.unitSystem === 'metric' ? 'm' : 'ft';
  const value = convert(len, projectUnit);
  if (value > 40) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: [`Wall height ${value.toFixed(1)}${projectUnit} looks unreasonable.`] };
  }

  const before = ctx.floor?.wallHeight;
  return {
    nextGeometry: geometry,
    nextFloor: { wallHeight: value },
    changed: [{ entity: 'floor', id: ctx.floor?.id,
                before: before != null ? `${before}${projectUnit}` : '—',
                after:  `${value}${projectUnit}`,
                note: 'wall height' }],
    warnings: []
  };
}

// ---- material -----------------------------------------------------------
//
// Fuzzy-match the material name against the preset library; returns a
// `nextAssignments` patch alongside the untouched geometry. The panel
// consumer decides whether to POST it or just show it in the preview.
function changeMaterial(cmd, ctx, geometry) {
  const surface = cmd.surface;
  const materials = ctx.materials || [];
  const match = fuzzyMatchMaterial(cmd.material, surface, materials);
  if (!match) {
    return {
      nextGeometry: geometry, nextFloor: null, changed: [],
      warnings: [`No material like "${cmd.material}" for ${surface}s. Try one of: ${
        materials.filter(m => (m.appliesTo || []).includes(surface))
                 .map(m => m.name).slice(0, 4).join(', ') || '(none loaded)'
      }.`]
    };
  }
  return {
    nextGeometry: geometry,
    nextFloor: null,
    nextAssignment: { surfaceKind: surface, materialId: match.id, targetId: null },
    changed: [{ entity: 'material', id: match.id,
                before: null, after: `${surface} default → ${match.name}`,
                note: match.colorHex || '' }],
    warnings: []
  };
}

// ---- delete opening -----------------------------------------------------
function deleteOpening(cmd, ctx, geometry) {
  const kind = cmd.opening;
  const list = (geometry.openings || []).filter(o => o.kind === kind);
  if (list.length === 0) {
    return { nextGeometry: geometry, nextFloor: null, changed: [],
             warnings: [`No ${kind}s to remove.`] };
  }
  const victim = list[list.length - 1];
  const nextOpenings = (geometry.openings || []).filter(o => o.id !== victim.id);
  return {
    nextGeometry: { ...geometry, openings: nextOpenings },
    nextFloor: null,
    changed: [{ entity: 'opening', id: victim.id,
                before: `${kind} · offset ${victim.offset.toFixed(1)}`,
                after: null, note: 'removed' }],
    warnings: []
  };
}

// ---- helpers ------------------------------------------------------------

// Locate a room by label. Case-insensitive substring; ambiguous returns a
// warning. The magic string '__selected__' resolves against ctx.selectedRoomId.
function findRoom(needle, geometry, selectedRoomId) {
  const rooms = geometry.rooms || [];
  if (needle === '__selected__') {
    const r = rooms.find(r => r.id === selectedRoomId);
    if (r) return { match: r };
    if (rooms.length === 1) return { match: rooms[0] };
    return { match: null, warning:
      'No room selected. Click a room in the canvas first, or say "rename Kitchen to Foo".' };
  }
  const key = String(needle || '').toLowerCase();
  const hits = rooms.filter(r => (r.label || '').toLowerCase().includes(key));
  if (hits.length === 1) return { match: hits[0] };
  if (hits.length === 0) return { match: null,
    warning: `No room matches "${needle}". Rooms here: ${rooms.map(r => r.label).join(', ') || '(none yet)'}.` };
  return { match: null,
    warning: `Multiple rooms match "${needle}": ${hits.map(r => r.label).join(', ')}. Be more specific.` };
}

// Pick a wall from a wallRef spec.
//   { direction: 'north'|... } — orientation heuristic based on the wall's
//                                 vector; degrades to nearest match with a warning.
//   { index: N }                — geometric index (0-based here, panel is 1-based).
//   { selected: true }          — the currently-selected wall.
function pickWall(wallRef, walls, selectedWallId) {
  if (!wallRef) return { wall: null, warning: 'No wall reference given.' };
  if (wallRef.selected) {
    const w = walls.find(w => w.id === selectedWallId);
    return w
      ? { wall: w }
      : { wall: null, warning: 'No wall selected. Click a wall first.' };
  }
  if (typeof wallRef.index === 'number') {
    const w = walls[wallRef.index];
    return w
      ? { wall: w }
      : { wall: null, warning: `Only ${walls.length} walls exist; wall #${wallRef.index + 1} not found.` };
  }
  if (wallRef.direction) {
    // Cardinal heuristic. World y grows downward in this canvas, so a wall
    // whose midpoint is at the low-y side is the "north" wall.
    const ranked = walls.map(w => {
      const mx = (w.a.x + w.b.x) / 2, my = (w.a.y + w.b.y) / 2;
      // score = how strongly this wall represents the requested direction
      let score;
      switch (wallRef.direction) {
        case 'north': score = -my; break;
        case 'south': score =  my; break;
        case 'east':  score =  mx; break;
        case 'west':  score = -mx; break;
        default: score = 0;
      }
      // Prefer walls whose orientation actually forms that side.
      // north/south walls should be more horizontal; east/west more vertical.
      const dx = Math.abs(w.b.x - w.a.x), dy = Math.abs(w.b.y - w.a.y);
      const orient = (wallRef.direction === 'north' || wallRef.direction === 'south')
        ? (dx - dy) : (dy - dx);
      return { w, score: score + orient * 0.5 };
    });
    ranked.sort((a, b) => b.score - a.score);
    return ranked[0]
      ? { wall: ranked[0].w }
      : { wall: null, warning: `Can't find a ${wallRef.direction} wall.` };
  }
  return { wall: null, warning: 'Unrecognized wall reference.' };
}

function polygonCentroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  const n = Math.max(1, pts.length);
  return { x: x / n, y: y / n };
}

// Convert a { value, unit } length into the project's unit.
// unit === null means "the user typed a bare number; interpret as project unit".
function convert({ value, unit }, targetUnit) {
  if (unit == null || unit === targetUnit) return value;
  if (unit === 'ft' && targetUnit === 'm') return value * 0.3048;
  if (unit === 'm' && targetUnit === 'ft') return value / 0.3048;
  return value;
}

// Fuzzy material lookup: exact-name first, else substring, else common
// nickname mapping ("sage" → "Sage Green", "oak" → "Oak Floor").
function fuzzyMatchMaterial(needle, surface, materials) {
  const usable = materials.filter(m => (m.appliesTo || []).includes(surface));
  const key = String(needle || '').toLowerCase().trim();
  if (!key || !usable.length) return null;
  const exact = usable.find(m => m.name.toLowerCase() === key);
  if (exact) return exact;
  const sub = usable.find(m => m.name.toLowerCase().includes(key));
  if (sub) return sub;
  // Nicknames — the preset library at db.js seeds names like "Sage Green".
  for (const m of usable) {
    const words = m.name.toLowerCase().split(/\s+/);
    if (words.includes(key)) return m;
  }
  return null;
}

// Return an array of invariant-violation warnings, or [] if the geometry
// is valid. Kept intentionally cheap; the server does the authoritative check.
function validateInvariants(geometry) {
  const warnings = [];
  const wallById = new Map((geometry.walls || []).map(w => [w.id, w]));
  const seenIds = new Set();
  for (const arr of [geometry.walls, geometry.rooms, geometry.openings, geometry.furniture]) {
    for (const x of (arr || [])) {
      if (!x?.id) continue;
      if (seenIds.has(x.id)) warnings.push(`Duplicate id ${x.id}`);
      seenIds.add(x.id);
    }
  }
  for (const op of geometry.openings || []) {
    const w = wallById.get(op.wallId);
    if (!w) { warnings.push(`Opening ${op.id} points to a missing wall.`); continue; }
    const len = dist(w.a, w.b);
    if (op.width <= 0) warnings.push(`Opening ${op.id} has non-positive width.`);
    if (op.offset < -1e-6 || op.offset + op.width > len + 1e-6) {
      warnings.push(`Opening ${op.id} would spill off wall (offset ${op.offset.toFixed(2)}, width ${op.width}, wall ${len.toFixed(2)}).`);
    }
  }
  for (const r of geometry.rooms || []) {
    for (const wid of r.wallIds || []) {
      if (!wallById.has(wid)) warnings.push(`Room ${r.label || r.id} references missing wall ${wid}.`);
    }
  }
  return warnings;
}
