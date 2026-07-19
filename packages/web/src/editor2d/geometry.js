// Pure geometry helpers used by the editor canvas.
//   - snapping
//   - segment intersections
//   - enclosed-loop detection for auto room labels
//
// Everything is 2D; units are whatever the project uses (feet or metres).
export const uid = () => crypto.randomUUID();

export const dist  = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const midpt = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const sub   = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const add   = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const scale = (a, k) => ({ x: a.x * k, y: a.y * k });
export const dot   = (a, b) => a.x * b.x + a.y * b.y;
export const eq    = (a, b, e = 1e-6) => Math.abs(a.x - b.x) < e && Math.abs(a.y - b.y) < e;

// Snap a point to grid.
export function snapToGrid(p, gridSize) {
  return { x: Math.round(p.x / gridSize) * gridSize, y: Math.round(p.y / gridSize) * gridSize };
}

// Snap to nearby wall endpoints and along-wall projections. Returns the snapped
// point plus a hint of what it snapped to (for HUD feedback).
export function snapToWalls(p, walls, tolerance) {
  let best = null;
  for (const w of walls) {
    for (const ep of [w.a, w.b]) {
      const d = dist(p, ep);
      if (d < tolerance && (!best || d < best.d)) best = { d, point: ep, kind: 'endpoint', wallId: w.id };
    }
  }
  if (best) return best;
  // Fall back to closest point on any segment.
  for (const w of walls) {
    const proj = projectOnSegment(p, w.a, w.b);
    const d = dist(p, proj);
    if (d < tolerance && (!best || d < best.d)) best = { d, point: proj, kind: 'edge', wallId: w.id };
  }
  return best;
}

export function projectOnSegment(p, a, b) {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  if (l2 === 0) return a;
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return add(a, scale(ab, t));
}

// Segment intersection (inclusive). Null if parallel/no crossing.
export function segIntersect(p1, p2, p3, p4) {
  const s10 = sub(p2, p1);
  const s32 = sub(p4, p3);
  const denom = s10.x * s32.y - s32.x * s10.y;
  if (Math.abs(denom) < 1e-9) return null;
  const s02 = sub(p1, p3);
  const s = (s10.x * s02.y - s10.y * s02.x) / denom;
  const t = (s32.x * s02.y - s32.y * s02.x) / denom;
  if (t < 0 || t > 1 || s < 0 || s > 1) return null;
  return { x: p1.x + t * s10.x, y: p1.y + t * s10.y, t, s };
}

// Approximate polygon area using the shoelace formula.
export function polygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(a) / 2;
}

// Auto room detection: build an adjacency graph from wall endpoints, then find
// enclosed cycles by walking each edge in both directions, always taking the
// tightest right-hand turn. Each smallest cycle is a room polygon.
// Simple & good enough for typical residential floor plans.
export function detectRooms(walls, existingLabels = {}) {
  if (walls.length === 0) return [];
  // Snap endpoints together within tolerance to build a clean graph.
  const nodes = [];
  const TOL = 0.05;
  function findNode(p) {
    for (let i = 0; i < nodes.length; i++) if (dist(nodes[i], p) < TOL) return i;
    nodes.push({ x: p.x, y: p.y }); return nodes.length - 1;
  }
  const edges = walls.map(w => ({
    wallId: w.id, a: findNode(w.a), b: findNode(w.b)
  }));

  // Adjacency: for each node, list [otherNode, edgeId, angle]
  const adj = nodes.map(() => []);
  for (let ei = 0; ei < edges.length; ei++) {
    const { a, b } = edges[ei];
    const angAB = Math.atan2(nodes[b].y - nodes[a].y, nodes[b].x - nodes[a].x);
    const angBA = angAB + Math.PI;
    adj[a].push({ to: b, edgeId: ei, angle: angAB });
    adj[b].push({ to: a, edgeId: ei, angle: angBA });
  }
  for (const n of adj) n.sort((a, b) => a.angle - b.angle);

  const usedDir = new Set();  // "edgeId:fromNode"
  const rooms = [];

  function nextCCW(fromNode, viaEdge) {
    // From the incoming direction at fromNode, take the next edge CCW that isn't
    // the same edge (turning back).
    const arrivalAngle = adj[fromNode].find(e => e.edgeId === viaEdge)?.angle;
    if (arrivalAngle == null) return null;
    const reverseAngle = arrivalAngle + Math.PI;
    // Sort edges by angle relative to arrival (excluding the current edge).
    const candidates = adj[fromNode].filter(e => e.edgeId !== viaEdge);
    if (!candidates.length) return null;
    let best = null; let bestDelta = Infinity;
    for (const c of candidates) {
      let d = c.angle - reverseAngle;
      while (d <= 0) d += Math.PI * 2;
      while (d > Math.PI * 2) d -= Math.PI * 2;
      if (d < bestDelta) { bestDelta = d; best = c; }
    }
    return best;
  }

  for (const startEdge of edges) {
    for (const dir of [[startEdge.a, startEdge.b], [startEdge.b, startEdge.a]]) {
      const key = `${edges.indexOf(startEdge)}:${dir[0]}`;
      if (usedDir.has(key)) continue;
      const path = [];
      const wallIds = [];
      let curFrom = dir[0], curTo = dir[1], curEdge = edges.indexOf(startEdge);
      let steps = 0;
      const cycleKeys = [];
      while (steps < 200) {
        cycleKeys.push(`${curEdge}:${curFrom}`);
        path.push(nodes[curFrom]);
        wallIds.push(edges[curEdge].wallId);
        const nxt = nextCCW(curTo, curEdge);
        if (!nxt) break;
        curFrom = curTo; curTo = nxt.to; curEdge = nxt.edgeId;
        if (curTo === dir[1] && curEdge === edges.indexOf(startEdge)) {
          // Closed the loop.
          cycleKeys.forEach(k => usedDir.add(k));
          const area = polygonArea(path);
          if (area > 1e-3 && path.length >= 3) {
            const key = polygonKey(path);
            const label = existingLabels[key] || 'Room';
            rooms.push({ id: uid(), label, polygon: path, wallIds: [...new Set(wallIds)] });
          }
          break;
        }
        steps++;
      }
    }
  }
  // The outer boundary (bbox) shows up as a room too — drop the one with the
  // largest area, since it's the exterior.
  if (rooms.length > 1) {
    let maxI = 0;
    for (let i = 1; i < rooms.length; i++) {
      if (polygonArea(rooms[i].polygon) > polygonArea(rooms[maxI].polygon)) maxI = i;
    }
    rooms.splice(maxI, 1);
  } else if (rooms.length === 1) {
    // A single "room" is just the exterior loop — no interior enclosure exists.
    return [];
  }
  return rooms;
}

// Stable key for a polygon regardless of vertex rotation/direction, so
// re-detected rooms keep their user-set labels.
export function polygonKey(pts) {
  const rounded = pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`);
  // Start at lexicographically smallest vertex, then choose the smaller of the
  // two traversal directions.
  let minIdx = 0;
  for (let i = 1; i < rounded.length; i++) if (rounded[i] < rounded[minIdx]) minIdx = i;
  const fwd = rounded.slice(minIdx).concat(rounded.slice(0, minIdx)).join('|');
  const rev = rounded.slice(minIdx).reverse().concat(rounded.slice(0, minIdx).reverse()).join('|');
  return fwd < rev ? fwd : rev;
}

export function labelsByPolygonKey(rooms) {
  const out = {};
  for (const r of rooms) out[polygonKey(r.polygon)] = r.label;
  return out;
}

// Clamp opening offset so it fits inside the wall.
export function clampOpening(opening, wall) {
  const wl = dist(wall.a, wall.b);
  const maxOffset = Math.max(0, wl - opening.width);
  return { ...opening, offset: Math.min(Math.max(opening.offset, 0), maxOffset) };
}
