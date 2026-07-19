// Convert 2D floor data + per-floor wall_height into 3D wall segments,
// splitting each wall around any doors/windows to leave gaps + headers.
//
// Coordinate note: canvas y maps to world -z, so a wall drawn "down" the
// canvas extrudes toward the camera. This keeps the 3D scene readable.

export function buildWallSegments(walls, openings, wallHeight, defaultThickness, floorBaseY = 0) {
  const openingsByWall = new Map();
  for (const o of openings) {
    if (!openingsByWall.has(o.wallId)) openingsByWall.set(o.wallId, []);
    openingsByWall.get(o.wallId).push(o);
  }

  const segments = []; // { start:{x,z}, end:{x,z}, yBase, height, thickness, wallId, kind }
  for (const w of walls) {
    const thickness = w.thicknessOverride ?? defaultThickness;
    const ax = w.a.x, az = w.a.y;      // 2D → 3D (y in 2D → z in 3D)
    const bx = w.b.x, bz = w.b.y;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;

    const dirX = (bx - ax) / len;
    const dirZ = (bz - az) / len;

    // Sort this wall's openings along its length.
    const ops = (openingsByWall.get(w.id) || []).slice().sort((a, b) => a.offset - b.offset);

    let cursor = 0;
    for (const op of ops) {
      if (op.offset > cursor + 1e-6) {
        segments.push(buildSeg(
          { x: ax + dirX * cursor, z: az + dirZ * cursor },
          { x: ax + dirX * op.offset, z: az + dirZ * op.offset },
          floorBaseY, wallHeight, thickness, w.id, 'wall'
        ));
      }
      // Sill (below opening) — height = sillHeight; for doors sillHeight = 0.
      if (op.sillHeight > 0) {
        segments.push(buildSeg(
          { x: ax + dirX * op.offset, z: az + dirZ * op.offset },
          { x: ax + dirX * (op.offset + op.width), z: az + dirZ * (op.offset + op.width) },
          floorBaseY, op.sillHeight, thickness, w.id, 'sill'
        ));
      }
      // Header (above opening).
      const headerBase = floorBaseY + op.sillHeight + op.height;
      const headerHeight = wallHeight - op.sillHeight - op.height;
      if (headerHeight > 1e-3) {
        segments.push(buildSeg(
          { x: ax + dirX * op.offset, z: az + dirZ * op.offset },
          { x: ax + dirX * (op.offset + op.width), z: az + dirZ * (op.offset + op.width) },
          headerBase, headerHeight, thickness, w.id, 'header'
        ));
      }
      cursor = op.offset + op.width;
    }
    if (cursor < len - 1e-6) {
      segments.push(buildSeg(
        { x: ax + dirX * cursor, z: az + dirZ * cursor },
        { x: ax + dirX * len, z: az + dirZ * len },
        floorBaseY, wallHeight, thickness, w.id, 'wall'
      ));
    }
  }
  return segments;
}

function buildSeg(s, e, yBase, height, thickness, wallId, kind) {
  const dx = e.x - s.x;
  const dz = e.z - s.z;
  const len = Math.hypot(dx, dz);
  const cx = (s.x + e.x) / 2;
  const cz = (s.z + e.z) / 2;
  const angle = -Math.atan2(dz, dx); // three.js rotation-y (CCW from +x → -z)
  return {
    center: { x: cx, y: yBase + height / 2, z: cz },
    size: { x: len, y: height, z: thickness },
    rotationY: angle,
    wallId, kind
  };
}

// Triangulate a simple polygon via ear clipping. Used for floor/ceiling slabs.
export function triangulate(polygon) {
  const pts = polygon.map(p => ({ x: p.x, y: p.y }));
  // Ensure CCW; ear-clip likes CCW.
  if (signedArea(pts) < 0) pts.reverse();
  const V = pts.map((_, i) => i);
  const tris = [];
  let guard = pts.length * 4;
  while (V.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < V.length; i++) {
      const i0 = V[(i - 1 + V.length) % V.length];
      const i1 = V[i];
      const i2 = V[(i + 1) % V.length];
      const a = pts[i0], b = pts[i1], c = pts[i2];
      if (cross(a, b, c) <= 0) continue;
      let ok = true;
      for (const j of V) {
        if (j === i0 || j === i1 || j === i2) continue;
        if (pointInTriangle(pts[j], a, b, c)) { ok = false; break; }
      }
      if (ok) {
        tris.push([i0, i1, i2]);
        V.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (V.length === 3) tris.push([V[0], V[1], V[2]]);
  return { vertices: pts, triangles: tris };
}
function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a / 2;
}
function cross(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
function pointInTriangle(p, a, b, c) {
  const d1 = cross(a, b, p); const d2 = cross(b, c, p); const d3 = cross(c, a, p);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}
