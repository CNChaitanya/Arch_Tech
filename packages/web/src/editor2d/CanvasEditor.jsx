import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Line, Rect, Group, Circle, Text } from 'react-konva';
import {
  uid, dist, snapToGrid, snapToWalls, midpt, detectRooms,
  labelsByPolygonKey, clampOpening, projectOnSegment
} from './geometry.js';

const CANVAS_BG   = '#0d1116';
const GRID_MINOR  = '#1a2029';
const GRID_MAJOR  = '#243040';
const WALL_STROKE = '#e8ecf1';
const WALL_STROKE_SELECTED = '#7ab8ff';
const DOOR_STROKE = '#56d4a1';
const WIN_STROKE  = '#7ab8ff';
const ROOM_FILL   = 'rgba(122, 184, 255, 0.05)';
const ROOM_STROKE = 'rgba(122, 184, 255, 0.25)';
const FURN_FILL   = 'rgba(255, 184, 77, 0.15)';
const FURN_STROKE = '#ffb84d';
const PREVIEW_STROKE = '#7ab8ff';

const FURNITURE_SIZES = {
  bed:     { w: 5, d: 7 },
  sofa:    { w: 7, d: 3 },
  sink:    { w: 2, d: 1.5 },
  stairs:  { w: 3, d: 8 },
  table:   { w: 4, d: 2.5 },
  chair:   { w: 1.5, d: 1.5 },
  toilet:  { w: 1.5, d: 2.5 },
  shower:  { w: 3, d: 3 }
};

// Screen-space pixels per unit. The canvas is scaled around a viewport
// centered on the plan.
const DEFAULT_PPU = 20;

/**
 * Props:
 *   geometry: { walls, rooms, openings, furniture }
 *   onChange(next): mutate the geometry
 *   tool: 'select' | 'wall' | 'door' | 'window' | 'furniture:<symbol>'
 *   unitSystem: 'imperial' | 'metric'
 *   gridSize: units per grid step
 *   readonly: bool
 *   floorWallThickness: default wall thickness in units
 */
export function CanvasEditor({
  geometry, onChange, tool, unitSystem, gridSize = 1,
  readonly = false, floorWallThickness = 0.5
}) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [ppu, setPpu] = useState(DEFAULT_PPU);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drawing, setDrawing] = useState(null);       // wall being drawn
  const [pointer, setPointer] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [snapHint, setSnapHint] = useState(null);
  const [furnDrag, setFurnDrag] = useState(null);
  const [openingDrag, setOpeningDrag] = useState(null);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setDims({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const unitLabel = unitSystem === 'metric' ? 'm' : 'ft';

  // World<->screen transforms
  const toScreen = useCallback((p) => ({ x: p.x * ppu + pan.x + dims.w / 2, y: p.y * ppu + pan.y + dims.h / 2 }), [ppu, pan, dims]);
  const toWorld  = useCallback((p) => ({ x: (p.x - dims.w / 2 - pan.x) / ppu, y: (p.y - dims.h / 2 - pan.y) / ppu }), [ppu, pan, dims]);

  const walls = geometry.walls || [];
  const openings = geometry.openings || [];
  const furniture = geometry.furniture || [];
  const rooms = geometry.rooms || [];

  const wallById = useMemo(() => new Map(walls.map(w => [w.id, w])), [walls]);

  // Grid lines. Minor = gridSize, major every 5 steps.
  const grid = useMemo(() => {
    const lines = [];
    const stepPx = gridSize * ppu;
    if (stepPx < 4) return lines; // too dense
    const originX = pan.x + dims.w / 2;
    const originY = pan.y + dims.h / 2;
    const first = (offset, size) => -Math.ceil(offset / stepPx);
    const startX = first(originX, dims.w);
    const endX   = Math.ceil((dims.w - originX) / stepPx);
    const startY = first(originY, dims.h);
    const endY   = Math.ceil((dims.h - originY) / stepPx);
    for (let i = startX; i <= endX; i++) {
      const x = originX + i * stepPx;
      const major = i % 5 === 0;
      lines.push({ pts: [x, 0, x, dims.h], stroke: major ? GRID_MAJOR : GRID_MINOR, w: major ? 1 : 0.5 });
    }
    for (let j = startY; j <= endY; j++) {
      const y = originY + j * stepPx;
      const major = j % 5 === 0;
      lines.push({ pts: [0, y, dims.w, y], stroke: major ? GRID_MAJOR : GRID_MINOR, w: major ? 1 : 0.5 });
    }
    return lines;
  }, [dims, ppu, pan, gridSize]);

  // ---------- input helpers ----------
  const getWorldPointer = useCallback((e) => {
    const stage = stageRef.current;
    const pos = stage.getPointerPosition();
    return toWorld(pos);
  }, [toWorld]);

  const applySnap = useCallback((world) => {
    // Snap to wall first, else grid.
    const wallSnap = snapToWalls(world, walls, 0.5);
    if (wallSnap) { setSnapHint(wallSnap); return wallSnap.point; }
    const gridSnap = snapToGrid(world, gridSize);
    setSnapHint({ kind: 'grid', point: gridSnap });
    return gridSnap;
  }, [walls, gridSize]);

  // ---------- mouse handlers ----------
  const handleMouseDown = (e) => {
    if (readonly) return;
    // Middle mouse or space+drag → pan (kept simple: only middle button pans)
    if (e.evt.button === 1) return;

    const world = getWorldPointer();

    if (tool === 'wall') {
      const snapped = applySnap(world);
      setDrawing({ a: snapped, b: snapped });
    } else if (tool === 'select') {
      setSelectedId(null);
    } else if (tool === 'door' || tool === 'window') {
      // Place onto nearest wall.
      const nearest = nearestWall(world, walls);
      if (!nearest) return;
      const kind = tool;
      const width = kind === 'door' ? 3 : 3;
      const height = kind === 'door' ? 7 : 4;
      const sillHeight = kind === 'door' ? 0 : 3;
      const opening = clampOpening({
        id: uid(), kind, wallId: nearest.wall.id,
        offset: Math.max(0, nearest.projT * dist(nearest.wall.a, nearest.wall.b) - width / 2),
        width, height, sillHeight
      }, nearest.wall);
      onChange({ ...geometry, openings: [...openings, opening] });
      setSelectedId(opening.id);
    } else if (tool.startsWith('furniture:')) {
      const symbol = tool.split(':')[1];
      const sz = FURNITURE_SIZES[symbol] || { w: 3, d: 3 };
      const item = {
        id: uid(), symbol,
        x: world.x, y: world.y, rotation: 0,
        width: sz.w, depth: sz.d
      };
      onChange({ ...geometry, furniture: [...furniture, item] });
      setSelectedId(item.id);
    }
  };

  const handleMouseMove = () => {
    const world = getWorldPointer();
    setPointer(world);
    if (drawing) {
      const snapped = applySnap(world);
      setDrawing({ ...drawing, b: snapped });
    } else if (tool === 'wall') {
      applySnap(world); // update snap hint even before click
    } else {
      setSnapHint(null);
    }
  };

  const handleMouseUp = () => {
    if (drawing) {
      const d = dist(drawing.a, drawing.b);
      if (d > 0.1) {
        const newWall = { id: uid(), a: drawing.a, b: drawing.b };
        const nextWalls = [...walls, newWall];
        const nextRooms = detectRooms(nextWalls, labelsByPolygonKey(rooms));
        onChange({ ...geometry, walls: nextWalls, rooms: nextRooms });
      }
      setDrawing(null);
    }
  };

  const handleWheel = (e) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    const oldPpu = ppu;
    const pointerPos = stage.getPointerPosition();
    const worldBefore = toWorld(pointerPos);
    const factor = e.evt.deltaY > 0 ? 0.9 : 1.1;
    const nextPpu = Math.max(4, Math.min(120, oldPpu * factor));
    setPpu(nextPpu);
    // Adjust pan so cursor stays on the same world point.
    const nextScreenX = worldBefore.x * nextPpu + pan.x + dims.w / 2;
    const nextScreenY = worldBefore.y * nextPpu + pan.y + dims.h / 2;
    setPan({ x: pan.x + (pointerPos.x - nextScreenX), y: pan.y + (pointerPos.y - nextScreenY) });
  };

  // Middle-drag pan
  const panRef = useRef(null);
  const handleStageMouseDownPan = (e) => {
    if (e.evt.button === 1) panRef.current = { start: { x: e.evt.clientX, y: e.evt.clientY }, pan };
  };
  const handleStageMouseMovePan = (e) => {
    if (panRef.current) {
      const dx = e.evt.clientX - panRef.current.start.x;
      const dy = e.evt.clientY - panRef.current.start.y;
      setPan({ x: panRef.current.pan.x + dx, y: panRef.current.pan.y + dy });
    }
  };
  const handleStageMouseUpPan = (e) => { if (e.evt.button === 1) panRef.current = null; };

  // ---------- selection actions ----------
  const removeSelected = useCallback(() => {
    if (!selectedId) return;
    const inWalls = walls.some(w => w.id === selectedId);
    if (inWalls) {
      const nextWalls = walls.filter(w => w.id !== selectedId);
      const nextOpenings = openings.filter(o => o.wallId !== selectedId);
      const nextRooms = detectRooms(nextWalls, labelsByPolygonKey(rooms));
      onChange({ ...geometry, walls: nextWalls, openings: nextOpenings, rooms: nextRooms });
    } else if (openings.some(o => o.id === selectedId)) {
      onChange({ ...geometry, openings: openings.filter(o => o.id !== selectedId) });
    } else if (furniture.some(f => f.id === selectedId)) {
      onChange({ ...geometry, furniture: furniture.filter(f => f.id !== selectedId) });
    }
    setSelectedId(null);
  }, [selectedId, geometry, walls, openings, furniture, rooms, onChange]);

  useEffect(() => {
    if (readonly) return;
    const onKey = (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        e.preventDefault(); removeSelected();
      } else if (e.key === 'Escape') { setSelectedId(null); setDrawing(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [removeSelected, readonly]);

  // ---------- opening drag along wall ----------
  const startOpeningDrag = (opening) => (e) => {
    if (readonly) return;
    e.cancelBubble = true;
    setSelectedId(opening.id);
    setOpeningDrag({ id: opening.id });
  };
  useEffect(() => {
    if (!openingDrag || !pointer) return;
    const o = openings.find(x => x.id === openingDrag.id);
    const w = wallById.get(o?.wallId);
    if (!w) return;
    const proj = projectOnSegment(pointer, w.a, w.b);
    const t = dist(w.a, proj) / dist(w.a, w.b);
    const newOffset = t * dist(w.a, w.b) - o.width / 2;
    const clamped = clampOpening({ ...o, offset: newOffset }, w);
    onChange({
      ...geometry,
      openings: openings.map(x => x.id === o.id ? clamped : x)
    });
  }, [pointer && `${pointer.x.toFixed(3)},${pointer.y.toFixed(3)}`]);
  useEffect(() => {
    const up = () => setOpeningDrag(null);
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, []);

  // ---------- furniture drag ----------
  const dragFurn = (item) => (e) => {
    if (readonly) return;
    e.target.setAttrs({ x: e.target.x(), y: e.target.y() });
  };
  const dragFurnEnd = (item) => (e) => {
    if (readonly) return;
    const screenPos = { x: e.target.x(), y: e.target.y() };
    const world = toWorld(screenPos);
    onChange({
      ...geometry,
      furniture: furniture.map(f => f.id === item.id ? { ...f, x: world.x, y: world.y } : f)
    });
  };

  // ---------- rendering ----------
  return (
    <div ref={containerRef} className="editor-canvas">
      <Stage
        ref={stageRef}
        width={dims.w} height={dims.h}
        onMouseDown={(e) => { handleStageMouseDownPan(e); handleMouseDown(e); }}
        onMouseMove={(e) => { handleStageMouseMovePan(e); handleMouseMove(e); }}
        onMouseUp={(e) => { handleStageMouseUpPan(e); handleMouseUp(e); }}
        onWheel={handleWheel}
        onMouseLeave={() => { setDrawing(null); setSnapHint(null); }}
      >
        <Layer listening={false}>
          <Rect x={0} y={0} width={dims.w} height={dims.h} fill={CANVAS_BG} />
          {grid.map((g, i) => <Line key={i} points={g.pts} stroke={g.stroke} strokeWidth={g.w} />)}
        </Layer>

        <Layer listening={false}>
          {rooms.map(r => {
            const pts = r.polygon.flatMap(p => { const s = toScreen(p); return [s.x, s.y]; });
            const c = centroid(r.polygon);
            const s = toScreen(c);
            const areaUnits = polygonAreaPos(r.polygon);
            const areaLabel = formatArea(areaUnits, unitSystem);
            return (
              <Group key={r.id}>
                <Line points={pts} closed fill={ROOM_FILL} stroke={ROOM_STROKE} strokeWidth={1} />
                <Text x={s.x - 60} y={s.y - 18} width={120} align="center"
                      text={`${r.label}\n${areaLabel}`}
                      fill="#c8d2df" fontSize={11} fontStyle="500" />
              </Group>
            );
          })}
        </Layer>

        <Layer>
          {walls.map(w => {
            const a = toScreen(w.a);
            const b = toScreen(w.b);
            const thick = Math.max(2, (w.thicknessOverride ?? floorWallThickness) * ppu);
            return (
              <Group key={w.id}>
                <Line
                  points={[a.x, a.y, b.x, b.y]}
                  stroke={selectedId === w.id ? WALL_STROKE_SELECTED : WALL_STROKE}
                  strokeWidth={thick}
                  lineCap="round"
                  onMouseDown={(e) => { if (tool === 'select') { e.cancelBubble = true; setSelectedId(w.id); } }}
                />
                {selectedId === w.id && (
                  <MeasurementLabel a={w.a} b={w.b} ppu={ppu} pan={pan} dims={dims} unitLabel={unitLabel} />
                )}
              </Group>
            );
          })}
          {openings.map(o => {
            const w = wallById.get(o.wallId);
            if (!w) return null;
            const wl = dist(w.a, w.b);
            const t0 = o.offset / wl;
            const t1 = (o.offset + o.width) / wl;
            const p0 = { x: w.a.x + (w.b.x - w.a.x) * t0, y: w.a.y + (w.b.y - w.a.y) * t0 };
            const p1 = { x: w.a.x + (w.b.x - w.a.x) * t1, y: w.a.y + (w.b.y - w.a.y) * t1 };
            const s0 = toScreen(p0), s1 = toScreen(p1);
            const color = o.kind === 'door' ? DOOR_STROKE : WIN_STROKE;
            return (
              <Group key={o.id}
                     onMouseDown={startOpeningDrag(o)}
                     onClick={() => setSelectedId(o.id)}>
                <Line points={[s0.x, s0.y, s1.x, s1.y]} stroke={color} strokeWidth={Math.max(4, (o.kind === 'door' ? 1.2 : 0.8) * ppu * (w.thicknessOverride ?? floorWallThickness))} lineCap="round" />
                {selectedId === o.id && <Circle x={(s0.x+s1.x)/2} y={(s0.y+s1.y)/2} radius={5} stroke="#7ab8ff" />}
              </Group>
            );
          })}
        </Layer>

        <Layer>
          {furniture.map(f => {
            const s = toScreen({ x: f.x, y: f.y });
            const w = f.width * ppu;
            const d = f.depth * ppu;
            return (
              <Group key={f.id}
                     x={s.x} y={s.y}
                     rotation={f.rotation}
                     draggable={tool === 'select' && !readonly}
                     onDragMove={dragFurn(f)}
                     onDragEnd={dragFurnEnd(f)}
                     onMouseDown={(e) => { if (tool === 'select') { e.cancelBubble = true; setSelectedId(f.id); } }}>
                <Rect x={-w/2} y={-d/2} width={w} height={d}
                      fill={FURN_FILL} stroke={selectedId === f.id ? '#ffdc99' : FURN_STROKE} strokeWidth={1} cornerRadius={2}/>
                <Text x={-w/2} y={-6} width={w} align="center" text={f.symbol} fill="#e8d199" fontSize={10} />
              </Group>
            );
          })}
        </Layer>

        <Layer listening={false}>
          {drawing && (
            <>
              {(() => {
                const a = toScreen(drawing.a);
                const b = toScreen(drawing.b);
                return (
                  <>
                    <Line points={[a.x, a.y, b.x, b.y]}
                          stroke={PREVIEW_STROKE} strokeWidth={Math.max(2, floorWallThickness * ppu)} dash={[6, 4]} />
                    <MeasurementLabel a={drawing.a} b={drawing.b} ppu={ppu} pan={pan} dims={dims} unitLabel={unitLabel} preview />
                  </>
                );
              })()}
            </>
          )}
          {snapHint && snapHint.point && (
            <Circle x={toScreen(snapHint.point).x} y={toScreen(snapHint.point).y} radius={5}
                    stroke={snapHint.kind === 'endpoint' ? '#ffdc99' : '#7ab8ff'} strokeWidth={1.5} />
          )}
        </Layer>
      </Stage>

      <div className="hud">
        {pointer && <div>({pointer.x.toFixed(1)}, {pointer.y.toFixed(1)}) {unitLabel}</div>}
        <div>zoom: {(ppu / DEFAULT_PPU).toFixed(2)}x · grid {gridSize} {unitLabel}</div>
        <div>{tool}</div>
      </div>
    </div>
  );
}

function centroid(poly) {
  let x = 0, y = 0;
  for (const p of poly) { x += p.x; y += p.y; }
  return { x: x / poly.length, y: y / poly.length };
}
function polygonAreaPos(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(a) / 2;
}
function formatArea(areaUnits, unitSystem) {
  if (unitSystem === 'metric') return `${areaUnits.toFixed(1)} m²`;
  return `${areaUnits.toFixed(0)} sq ft`;
}
function nearestWall(world, walls) {
  let best = null;
  for (const w of walls) {
    const proj = projectOnSegment(world, w.a, w.b);
    const d = Math.hypot(world.x - proj.x, world.y - proj.y);
    const t = dist(w.a, proj) / Math.max(dist(w.a, w.b), 1e-6);
    if (d < 1.5 && (!best || d < best.d)) best = { wall: w, projT: t, d };
  }
  return best;
}

function MeasurementLabel({ a, b, ppu, pan, dims, unitLabel, preview = false }) {
  const m = midpt(a, b);
  const s = { x: m.x * ppu + pan.x + dims.w / 2, y: m.y * ppu + pan.y + dims.h / 2 };
  const len = dist(a, b);
  const text = `${len.toFixed(1)} ${unitLabel}`;
  return (
    <Text x={s.x - 40} y={s.y - 14} width={80} align="center"
          text={text} fill={preview ? '#7ab8ff' : '#e8ecf1'} fontSize={11} fontStyle="600" />
  );
}
