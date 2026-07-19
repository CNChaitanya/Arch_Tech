# Arch Tech

A full-stack architecture design tool. Designers draw 2D floor plans that
auto-generate into 3D previews for flats, houses, and apartments, and
share them with clients for review and comments.

- **Backend:** Node.js + Express, JWT auth (24h access token + rotating
  refresh cookie), per-project role-based access control (Designer /
  Client). SQLite via `better-sqlite3` — the Phase 0 Postgres schema
  ported cleanly (JSONB → JSON in `TEXT`, enums → `TEXT + CHECK`,
  UUIDs → `TEXT`).
- **Frontend:** React + Vite. `react-konva` powers the 2D editor,
  `@react-three/fiber` + `drei` power the 3D preview and walkthrough.
- **Shared contract:** [`docs/phase-0-contract.md`](docs/phase-0-contract.md)
  — every route, entity, invariant, and 2D→3D mapping decision.

## Quickstart

```bash
npm install
npm run dev      # api on :4000, web on :5173 (proxies /api)
```

Then open <http://localhost:5173/>, register a designer account, and
create a project. Use **Open editor** to draw walls, doors, and
furniture; switch to **3D preview** to see the extrusion. **Invite
client** returns a signup URL scoped to that project.

Build for production:

```bash
npm run build    # bundles web app to packages/web/dist
npm start        # runs the API standalone
```

## Environment

- `PORT` — API port (default 4000)
- `ARCHTECH_DB` — SQLite path (default `packages/api/data/arch-tech.db`)
- `ARCHTECH_JWT_SECRET` — HMAC secret. **Set this in production.**
- `ARCHTECH_CORS_ORIGINS` — comma-separated allowed origins for
  `credentials: include`. Default `http://localhost:5173`.

## Repo layout

```
docs/                       phase-0 contract
packages/
  api/                      express api, sqlite, jwt
    src/                    routes, auth, rbac, geometry validation
    tests/                  node:test smoke suite
  web/                      react app
    src/
      routes/               login, signup, dashboards, project view, editor
      editor2d/             konva canvas + snap/room-detect geometry
      viewer3d/             r3f scene + wall extrusion + walkthrough
      components/           comments, materials, cost tabs
```

## Testing

```bash
npm test               # api smoke suite (9 tests)
```

## Phase-by-phase notes

- **Phase 0** — contract in `docs/phase-0-contract.md`
- **Phase 1** — auth + RBAC + all CRUD live in `packages/api/src`;
  invites use signed opaque tokens redeemed at signup
- **Phase 2** — 2D editor with snap-to-grid + snap-to-wall, wall drawing,
  auto room detection via CCW cycle walk, draggable openings clamped to
  wall length, furniture, undo/redo, save with optimistic-concurrency
- **Phase 3** — walls extruded per-floor with opening subdivision (before,
  sill, header, after) rather than CSG; polygon rooms triangulated for
  floor + ceiling + roof slabs; stacking by `ordinal`; orbit + WASD
  walkthrough with 2D-AABB wall collision
- **Phase 4** — designer & client dashboards, tabbed project view with
  read-only 2D + interactive 3D + materials + comments + cost
  placeholder that already reads from the cost-ready schema
- **Phase 5** — integration test in `scratchpad/full-flow.mjs` exercises
  signup → project → floor → geometry → invite → client login → comment

## Known gaps / deferred

- Real email delivery for invites (URL is generated + copyable; delivery
  transport is out of scope for MVP)
- Cost pricing engine (schema is cost-ready; UI is placeholder)
- Real material simulation (color/PBR only)
- Real-time collaboration (409 CONFLICT under concurrent geometry saves;
  no CRDT)
- File exports (DXF/OBJ/PDF)
- Editor works on desktop only — the dashboards and client project view
  degrade to tablet via CSS

## License

MIT
