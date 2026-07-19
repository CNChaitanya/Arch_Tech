import { useMemo, useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PointerLockControls, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { buildWallSegments, triangulate } from './extrusion.js';

// Colors used when a material isn't explicitly assigned.
const DEFAULT_COLORS = {
  wall: '#e8e2d5',
  floor: '#c8a677',
  ceiling: '#f5f1ea',
  roof: '#4a5058'
};

/**
 * Props:
 *   floors: [{ id, name, ordinal, wallHeight, wallThickness, geometry, assignments, materialsById }]
 *   mode: 'orbit' | 'walk'
 */
export function Scene({ floors, mode = 'orbit' }) {
  const orderedFloors = useMemo(
    () => [...floors].sort((a, b) => a.ordinal - b.ordinal),
    [floors]
  );

  // Compute stack base y per floor (bottom of walls).
  const bases = useMemo(() => {
    const map = new Map();
    let y = 0;
    for (const f of orderedFloors) { map.set(f.id, y); y += f.wallHeight; }
    return { map, top: y };
  }, [orderedFloors]);

  // Collect walls across all floors for walkthrough collision.
  const collisionWalls = useMemo(() => {
    const out = [];
    for (const f of orderedFloors) {
      const base = bases.map.get(f.id) || 0;
      const segs = buildWallSegments(
        f.geometry.walls || [], f.geometry.openings || [],
        f.wallHeight, f.wallThickness, base
      ).filter(s => s.kind === 'wall');
      out.push(...segs);
    }
    return out;
  }, [orderedFloors, bases]);

  return (
    <Canvas shadows camera={{ position: [30, 25, 40], fov: 55 }} style={{ background: '#0a0d11' }}>
      <color attach="background" args={['#0a0d11']} />
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[40, 60, 30]}
        intensity={1.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-50}
        shadow-camera-right={50}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
      />
      <Sky sunPosition={[100, 60, 100]} distance={450000} turbidity={2} rayleigh={0.5} />

      {/* Ground plane below the lowest floor. */}
      <mesh receiveShadow position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#2a323d" />
      </mesh>

      {orderedFloors.map(f => (
        <FloorGroup key={f.id} floor={f} baseY={bases.map.get(f.id) || 0} />
      ))}

      {/* Roof cap over the topmost floor's rooms. */}
      {orderedFloors.length > 0 && <RoofCap floor={orderedFloors[orderedFloors.length - 1]} baseY={bases.top} />}

      {mode === 'orbit' && (
        <OrbitControls enableDamping makeDefault />
      )}
      {mode === 'walk' && <WalkController walls={collisionWalls} groundY={0} />}
    </Canvas>
  );
}

function materialForSurface(floor, surfaceKind, targetId = null) {
  const assigns = floor.assignments || [];
  const materials = floor.materialsById || {};
  const specific = assigns.find(a => a.surfaceKind === surfaceKind && a.targetId === targetId);
  const fallback = assigns.find(a => a.surfaceKind === surfaceKind && !a.targetId);
  const chosen = specific || fallback;
  if (chosen && materials[chosen.materialId]) return materials[chosen.materialId];
  return { colorHex: DEFAULT_COLORS[surfaceKind] || '#dddddd' };
}

function FloorGroup({ floor, baseY }) {
  const segments = useMemo(
    () => buildWallSegments(
      floor.geometry.walls || [], floor.geometry.openings || [],
      floor.wallHeight, floor.wallThickness, baseY
    ),
    [floor, baseY]
  );

  return (
    <group>
      {segments.map((s, i) => {
        const mat = materialForSurface(floor, 'wall', s.wallId);
        return (
          <mesh
            key={i}
            position={[s.center.x, s.center.y, s.center.z]}
            rotation={[0, s.rotationY, 0]}
            castShadow receiveShadow
          >
            <boxGeometry args={[s.size.x, s.size.y, s.size.z]} />
            <meshStandardMaterial color={mat.colorHex || DEFAULT_COLORS.wall} />
          </mesh>
        );
      })}

      {(floor.geometry.rooms || []).map(r => (
        <RoomSlabs key={r.id} room={r} baseY={baseY} height={floor.wallHeight} floor={floor} />
      ))}

      {(floor.geometry.furniture || []).map(f => (
        <FurnitureMesh key={f.id} item={f} baseY={baseY} />
      ))}
    </group>
  );
}

function RoomSlabs({ room, baseY, height, floor }) {
  const geometryFloor = useMemo(() => buildSlabGeometry(room.polygon), [room]);
  const geometryCeiling = useMemo(() => buildSlabGeometry(room.polygon), [room]);
  const floorMat = materialForSurface(floor, 'floor', room.id);
  const ceilingMat = materialForSurface(floor, 'ceiling', room.id);
  return (
    <>
      <mesh position={[0, baseY + 0.02, 0]} receiveShadow>
        <primitive attach="geometry" object={geometryFloor} />
        <meshStandardMaterial color={floorMat.colorHex || DEFAULT_COLORS.floor} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, baseY + height - 0.02, 0]} receiveShadow>
        <primitive attach="geometry" object={geometryCeiling} />
        <meshStandardMaterial color={ceilingMat.colorHex || DEFAULT_COLORS.ceiling} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function RoofCap({ floor, baseY }) {
  const rooms = floor.geometry?.rooms || [];
  const roofMat = materialForSurface(floor, 'roof', null);
  return (
    <group>
      {rooms.map(r => {
        const geom = buildSlabGeometry(r.polygon);
        return (
          <mesh key={r.id} position={[0, baseY + 0.05, 0]} castShadow>
            <primitive attach="geometry" object={geom} />
            <meshStandardMaterial color={roofMat.colorHex || DEFAULT_COLORS.roof} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
}

function buildSlabGeometry(polygon) {
  const { vertices, triangles } = triangulate(polygon);
  const positions = new Float32Array(triangles.length * 9);
  let idx = 0;
  for (const [ia, ib, ic] of triangles) {
    // Note: canvas y → world z, canvas x → world x, y=0 horizontal slab.
    positions[idx++] = vertices[ia].x; positions[idx++] = 0; positions[idx++] = vertices[ia].y;
    positions[idx++] = vertices[ib].x; positions[idx++] = 0; positions[idx++] = vertices[ib].y;
    positions[idx++] = vertices[ic].x; positions[idx++] = 0; positions[idx++] = vertices[ic].y;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function FurnitureMesh({ item, baseY }) {
  // Very simple primitive per symbol.
  const y = baseY + 0.5;
  const height = furnHeight(item.symbol);
  const color = furnColor(item.symbol);
  return (
    <mesh
      position={[item.x, baseY + height / 2, item.y]}
      rotation={[0, -item.rotation * Math.PI / 180, 0]}
      castShadow
    >
      <boxGeometry args={[item.width, height, item.depth]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
function furnHeight(sym) {
  return { bed: 1.5, sofa: 2.5, sink: 3, stairs: 4, table: 2.5, chair: 3, toilet: 1.5, shower: 6.5 }[sym] || 2.5;
}
function furnColor(sym) {
  return { bed: '#c8a677', sofa: '#7a8b9c', sink: '#c8d2df', stairs: '#6d4a2a',
           table: '#8a6d4a', chair: '#5a6270', toilet: '#e8e2d5', shower: '#a8b8c8' }[sym] || '#888';
}

function WalkController({ walls, groundY }) {
  const { camera } = useThree();
  const keys = useRef({ w: false, a: false, s: false, d: false, shift: false });
  const height = 5.5;

  useEffect(() => {
    const down = (e) => { keys.current[e.key.toLowerCase()] = true; };
    const up   = (e) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    // Start the walker somewhere reasonable.
    camera.position.set(0, groundY + height, 15);
    camera.lookAt(0, groundY + height, 0);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [camera, groundY]);

  useFrame((_state, delta) => {
    const speed = keys.current.shift ? 12 : 6;
    const dir = new THREE.Vector3();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    if (keys.current.w) dir.add(forward);
    if (keys.current.s) dir.sub(forward);
    if (keys.current.d) dir.add(right);
    if (keys.current.a) dir.sub(right);
    if (dir.lengthSq() > 0) {
      dir.normalize().multiplyScalar(speed * delta);
      const next = camera.position.clone().add(dir);
      if (!collides({ x: next.x, z: next.z }, walls, 0.6)) {
        camera.position.copy(next);
      }
    }
    camera.position.y = groundY + height; // keep walker at eye height
  });

  return <PointerLockControls />;
}

// Cheap 2D collision: for each wall segment, test if the projected walker
// point lies within its AABB expanded by (thickness/2 + radius).
function collides(p, walls, radius) {
  for (const s of walls) {
    if (s.kind !== 'wall') continue;
    const halfLen = s.size.x / 2;
    const halfThick = s.size.z / 2;
    const dx = p.x - s.center.x;
    const dz = p.z - s.center.z;
    // Rotate into wall's local frame.
    const cos = Math.cos(-s.rotationY);
    const sin = Math.sin(-s.rotationY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) < halfLen + radius && Math.abs(lz) < halfThick + radius) return true;
  }
  return false;
}
