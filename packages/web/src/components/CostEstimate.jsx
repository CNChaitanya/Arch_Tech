// Placeholder tab. The Phase 0 schema already supports real costing (materials
// gain a unit_cost column; geometry gives us wall lengths / floor areas /
// opening counts), so switching this from dummy to real doesn't need a
// migration. UI shows what the layout will look like.
export function CostEstimate({ project, floors }) {
  const totalWalls = floors.reduce((n, f) => n + (f.geometry?.walls?.length || 0), 0);
  const totalRooms = floors.reduce((n, f) => n + (f.geometry?.rooms?.length || 0), 0);
  const totalOpenings = floors.reduce((n, f) => n + (f.geometry?.openings?.length || 0), 0);
  return (
    <div className="stack">
      <div className="card stack">
        <div className="row">
          <h3 style={{ margin: 0 }}>Cost estimate</h3>
          <span className="pill status-in_review" style={{ marginLeft: 8 }}>Coming soon</span>
        </div>
        <div className="muted small">
          This tab will roll up material quantities and unit costs into a total.
          Data model already tracks materials + geometry; the pricing engine
          isn't turned on yet.
        </div>
      </div>
      <div className="card stack">
        <h4 style={{ margin: 0 }}>Project totals (draft data)</h4>
        <Row label="Floors"   value={floors.length} />
        <Row label="Walls"    value={totalWalls} />
        <Row label="Rooms"    value={totalRooms} />
        <Row label="Openings" value={totalOpenings} />
        <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />
        <Row label="Estimated total" value="—" bold />
      </div>
    </div>
  );
}

function Row({ label, value, bold }) {
  return (
    <div className="row">
      <div className="grow" style={{ fontWeight: bold ? 600 : 400 }}>{label}</div>
      <div style={{ fontWeight: bold ? 600 : 400 }}>{value}</div>
    </div>
  );
}
