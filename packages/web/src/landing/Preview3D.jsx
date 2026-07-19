import { useMemo, useRef, useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useReducedMotion } from 'framer-motion';
import * as THREE from 'three';

/**
 * The 3D twin of PlanSketch's floor plan. Same wall centerlines, but here
 * the walls extrude up on mount with a spring-like ease. A ground plane sits
 * beneath them so shadows have somewhere to land.
 *
 * We keep this deliberately lightweight: one Canvas, no post-processing, one
 * directional light, one shadow-caster. On low-power machines this still
 * renders at 60 fps.
 */

// Walls in meters — mirror of the SVG plan (viewBox unit ≈ 1 dm, so /20 = m).
// Outer walls
const WALLS = [
  seg(60, 80, 60, 240),   // west
  seg(60, 240, 300, 240), // south
  seg(300, 240, 300, 180),// step in
  seg(300, 180, 420, 180),// south-east
  seg(420, 180, 420, 80), // east
  seg(420, 80, 60, 80),   // north (with door + window notation elided)
  // Interior partition
  seg(200, 80, 200, 180),
  seg(200, 180, 300, 180)
];

function seg(x1, y1, x2, y2) {
  // 20 SVG units per meter; center the plan at origin.
  const s = 1 / 20;
  const cx = 240, cy = 160;
  return {
    a: { x: (x1 - cx) * s, z: (y1 - cy) * s },
    b: { x: (x2 - cx) * s, z: (y2 - cy) * s }
  };
}

const WALL_HEIGHT = 3.0;
const WALL_THICK = 0.18;

// A single wall as a box positioned + rotated between two 2D endpoints.
function Wall({ a, b, height, thickness, mat, delay }) {
  const ref = useRef();
  const reduce = useReducedMotion();
  const start = useMemo(() => (reduce ? 0 : delay), [delay, reduce]);
  const dur = reduce ? 0.001 : 0.8;

  // Position: midpoint. Rotation: atan2 of segment direction. Length: distance.
  const { pos, rot, len } = useMemo(() => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);
    return {
      pos: [(a.x + b.x) / 2, height / 2, (a.z + b.z) / 2],
      rot: [0, -angle, 0],
      len: l
    };
  }, [a.x, a.z, b.x, b.z, height]);

  const [progress, setProgress] = useState(reduce ? 1 : 0);
  const startTs = useRef(null);

  useFrame((state) => {
    if (progress >= 1) return;
    if (startTs.current == null) startTs.current = state.clock.elapsedTime;
    const t = Math.min(1, (state.clock.elapsedTime - startTs.current - start) / dur);
    if (t < 0) return;
    // ease-out cubic
    const eased = 1 - Math.pow(1 - t, 3);
    setProgress(eased);
  });

  return (
    <mesh
      ref={ref}
      position={[pos[0], pos[1] * progress, pos[2]]}
      rotation={rot}
      scale={[1, progress || 0.0001, 1]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[len, height, thickness]} />
      <meshStandardMaterial color={mat} roughness={0.85} metalness={0} />
    </mesh>
  );
}

function Scene({ paused }) {
  const reduce = useReducedMotion();

  // Pale plaster for walls, warm oak-ish for the floor, blueprint-ink accent
  // pieces — read as physical model, not tech demo.
  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#dfe6ee', '#3a3630', 0.5]} />
      <directionalLight
        position={[8, 12, 6]}
        intensity={1.05}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />

      {/* Ground (extends past the walls; catches shadow) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#c9b998" roughness={1} />
      </mesh>

      {/* Interior floor slab, slightly raised, textured pale oak */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[18, 8]} />
        <meshStandardMaterial color="#b58a5a" roughness={0.9} />
      </mesh>

      {WALLS.map((w, i) => (
        <Wall
          key={i}
          a={w.a}
          b={w.b}
          height={WALL_HEIGHT}
          thickness={WALL_THICK}
          mat={i < 6 ? '#e8dfc9' : '#d4c7ab'}
          delay={reduce ? 0 : i * 0.09}
        />
      ))}

      {/* A single interior column, just to give something at human scale */}
      <mesh position={[-2.4, WALL_HEIGHT / 2, -1.6]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, WALL_HEIGHT, 16]} />
        <meshStandardMaterial color="#4a5560" roughness={0.6} />
      </mesh>

      {!reduce && !paused && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate
          autoRotateSpeed={0.6}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.4}
          target={[0, 0.8, 0]}
        />
      )}
      {(reduce || paused) && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableRotate={false}
          target={[0, 0.8, 0]}
        />
      )}
    </>
  );
}

export function Preview3D() {
  // Pause auto-rotate when tab is hidden so we don't burn a GPU frame budget
  // while the user is somewhere else.
  const [paused, setPaused] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <div className="landing-preview3d">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [12, 9, 12], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
      >
        {/* subtle background using the accent — matches page surface via CSS */}
        <color attach="background" args={['#0e1114']} />
        <fog attach="fog" args={['#0e1114', 22, 42]} />
        <Scene paused={paused} />
      </Canvas>
      <div className="landing-preview3d-hud">
        <span className="landing-preview3d-hud-dot" aria-hidden />
        <span>orbit · auto</span>
      </div>
    </div>
  );
}
