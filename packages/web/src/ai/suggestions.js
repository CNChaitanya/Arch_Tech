// ─── AI Assist §6 · Suggestions ───────────────────────────────────────────
//
// Rule-based, deterministic heuristics that inspect the current geometry and
// propose small improvements. These are NOT model outputs — every rule is a
// direct if/then based on the geometry alone. The panel labels them
// "Rule-based · not a language model" for that reason.
//
// Each suggestion is shaped like a parsed command from parser.js so
// apply.js can consume them with zero adapter code:
//
//   {
//     id:      'stable-key',        // for React keys / dedupe
//     title:   'Add a window to the largest external wall',
//     rationale: 'Rooms with no windows read as closets in 3D preview.',
//     command: { kind: 'add_opening', ... }   // fed to applyCommand()
//   }
//
// The output is deterministic given the same input, so the UI can render
// stable "Apply" affordances without diffing across renders.

import { dist, polygonArea } from '../editor2d/geometry.js';

export function generateSuggestions(ctx = {}) {
  const g = ctx.geometry || { walls: [], rooms: [], openings: [], furniture: [] };
  const materials = ctx.materials || [];
  const out = [];

  // ─── Rule 1: any room without a window? ────────────────────────────────
  // Rooms with no openings on their boundary read as closets in the 3D
  // preview. Suggest adding a window to the longest boundary wall.
  const openingsByWall = groupBy(g.openings || [], 'wallId');
  for (const room of g.rooms || []) {
    const wallIds = new Set(room.wallIds || []);
    const hasWindow = (g.openings || []).some(o =>
      wallIds.has(o.wallId) && o.kind === 'window');
    if (hasWindow) continue;
    const walls = (g.walls || []).filter(w => wallIds.has(w.id));
    if (!walls.length) continue;
    // Longest boundary wall is the least awkward place to add a window.
    const longest = walls
      .map(w => ({ w, len: dist(w.a, w.b) }))
      .sort((a, b) => b.len - a.len)[0];
    if (!longest || longest.len < 3.5) continue;
    const idx = (g.walls || []).findIndex(w => w.id === longest.w.id);
    out.push({
      id: `window-in-${room.id}`,
      title: `Add a window to ${room.label || 'room'}`,
      rationale: `${room.label || 'This room'} has no windows. The longest boundary wall (#${idx + 1}, ${longest.len.toFixed(1)} units) is a natural spot.`,
      command: { kind: 'add_opening', opening: 'window', wallRef: { index: idx }, raw: `add a window to wall ${idx + 1}` }
    });
  }

  // ─── Rule 2: unnamed rooms ─────────────────────────────────────────────
  // Rooms whose label is still the default "Room" or empty. Suggest a name
  // based on size heuristics — biggest is usually the Living Room, smallest
  // with a door is often a Bathroom.
  const unnamed = (g.rooms || [])
    .filter(r => !r.label || r.label === 'Room')
    .map(r => ({ r, area: polygonArea(r.polygon) }));
  if (unnamed.length) {
    unnamed.sort((a, b) => b.area - a.area);
    // Biggest unnamed → Living Room. Next → Bedroom. Smallest → Bathroom.
    const [big, ...rest] = unnamed;
    const label = big.area > 150 ? 'Living Room' : 'Bedroom';
    out.push({
      id: `label-${big.r.id}`,
      title: `Label the largest unnamed room "${label}"`,
      rationale: `Its footprint (${big.area.toFixed(0)} sq units) matches a typical ${label.toLowerCase()}.`,
      command: { kind: 'rename', target: big.r.label || 'Room', label, raw: `label the room ${label}` }
    });
    if (rest.length) {
      const small = rest[rest.length - 1];
      out.push({
        id: `label-${small.r.id}`,
        title: `Label the smallest unnamed room "Bathroom"`,
        rationale: `Small footprint (${small.area.toFixed(0)} sq units) often indicates a wet room.`,
        command: { kind: 'rename', target: small.r.label || 'Room', label: 'Bathroom', raw: 'label the room Bathroom' }
      });
    }
  }

  // ─── Rule 3: material palette ──────────────────────────────────────────
  // Suggest a warm-neutral wall + oak-floor combo when no material choices
  // have been made yet. Uses the seed preset names from db.js so the fuzzy
  // matcher in apply.js resolves without a lookup table.
  const assigned = new Set((ctx.assignments || []).map(a => a.surfaceKind));
  if (!assigned.has('wall')) {
    const wallMat = materials.find(m => /warm white|neutral wall/i.test(m.name)
      && (m.appliesTo || []).includes('wall'));
    if (wallMat) {
      out.push({
        id: `material-wall-${wallMat.id}`,
        title: `Paint the walls "${wallMat.name}"`,
        rationale: 'Warm neutrals read as calm and let furniture be the focal point.',
        command: { kind: 'material', surface: 'wall', material: wallMat.name, raw: `make the walls ${wallMat.name}` }
      });
    }
  }
  if (!assigned.has('floor')) {
    const floorMat = materials.find(m => /oak/i.test(m.name)
      && (m.appliesTo || []).includes('floor'));
    if (floorMat) {
      out.push({
        id: `material-floor-${floorMat.id}`,
        title: `Lay "${floorMat.name}" on the floor`,
        rationale: 'Oak grain pairs well with almost every wall color and warms up 3D preview lighting.',
        command: { kind: 'material', surface: 'floor', material: floorMat.name, raw: `floor to ${floorMat.name}` }
      });
    }
  }

  // ─── Rule 4: ceiling height sanity ────────────────────────────────────
  // Standard residential ceilings sit at ~9 ft / ~2.7 m. If the current
  // floor's wall height is clearly below that, suggest raising it.
  const unit = ctx.unitSystem === 'metric' ? 'm' : 'ft';
  const target = unit === 'm' ? 2.7 : 9;
  const cur = ctx.floor?.wallHeight;
  if (typeof cur === 'number' && cur > 0 && cur < target - 0.5) {
    out.push({
      id: `ceiling-${cur}-${target}`,
      title: `Raise ceiling to ${target}${unit}`,
      rationale: `Current wall height (${cur}${unit}) is below the residential norm of ${target}${unit}.`,
      command: { kind: 'wall_height', length: { value: target, unit }, raw: `raise ceiling to ${target}${unit}` }
    });
  }

  // Cap output — the panel shows a handful, not a wall of text.
  return out.slice(0, 5);
}

function groupBy(list, key) {
  const m = new Map();
  for (const x of list) {
    const k = x?.[key];
    if (k == null) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}
