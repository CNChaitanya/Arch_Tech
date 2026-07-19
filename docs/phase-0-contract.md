# Phase 0 — Arch Tech Data Model & API Contract

This document is the shared contract that every later phase builds against.
No application code exists yet. Anything ambiguous in the brief is called
out inline as a **Decision** with the reasoning; anything deferred is
called out as a **Deferred**.

---

## 1. Tech choices (with reasoning)

### API style: **REST**
GraphQL would help with the varying shapes (designer dashboard vs.
client dashboard vs. editor bootstrap), but the resource graph here is
small and mostly hierarchical (Project → Floor → geometry). REST with a
handful of well-designed aggregate endpoints (one "fat" GET per floor for
the editor) is simpler to build, cache, and reason about, and doesn't
require a client-side GraphQL runtime. If we grow into needing partial
selection later, we can layer GraphQL on without changing the model.

### Database: **PostgreSQL** (relational + JSONB for floor geometry)
The top of the graph is highly relational: users, project memberships,
role checks, comment threads — all benefit from ACID + joins. But the
bottom of the graph — walls, rooms, openings, furniture *within a floor*
— is edited as one document from the canvas (whole-floor save on
Ctrl+S), and there's no query pattern that needs to filter "find all
walls with length > 10". So:

- **Normalized tables:** `users`, `project_members`, `projects`,
  `floors`, `materials`, `material_assignments`, `comments`,
  `project_invites`, `refresh_tokens`
- **JSONB column** `floors.geometry`: holds `walls[]`, `rooms[]`,
  `openings[]`, `furniture[]` as one blob, each with a stable
  client-generated UUID so comments/materials can still reference them
  by id

Trade-off flagged: this means "find every wall using material X" is a
scan-and-JSONB-filter query, not an indexed join. Acceptable at MVP
scale (hundreds of floors); revisit if we ever need per-wall analytics.

### Auth: JWT access token (24h) + rotating refresh token (30d, httpOnly cookie)
Two tokens instead of one because password change / logout need to
invalidate sessions server-side, which the refresh-token table gives us.
24h access is a deliberate simplification over the usual 15m — this is
a design tool, not a bank; forcing a refresh every 15 minutes during a
long design session is friction for no security win at MVP.

---

## 2. Roles & permissions

Two roles, both scoped **per project** (a user can be Designer on
project A and Client on project B):

| Action                              | Designer | Client |
|-------------------------------------|----------|--------|
| Create project                      | ✅ (as owner) | ❌ |
| Read own projects                   | ✅       | ✅ (assigned only) |
| Edit project / floors / geometry    | ✅       | ❌ |
| Invite users to a project           | ✅       | ❌ |
| View 3D preview & materials         | ✅       | ✅ |
| Post & read comments                | ✅       | ✅ |
| Delete comments                     | ✅ (any) | ✅ (own only) |
| Change project status               | ✅       | ❌ |
| Change material assignments         | ✅       | ❌ |

Enforcement lives in an Express middleware `requireProjectRole(role)`
that reads `req.user.id` + `req.params.projectId`, looks up
`project_members`, and 403s on mismatch. The middleware runs *before*
the route handler, so no handler ever trusts client-supplied role
claims.

---

## 3. Schema (Postgres DDL, condensed)

```sql
-- ─── Users & auth ────────────────────────────────────────────
CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          CITEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  display_name   TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash     TEXT NOT NULL,          -- sha256 of the opaque token
  expires_at     TIMESTAMPTZ NOT NULL,
  revoked_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Projects & membership ───────────────────────────────────
CREATE TYPE project_status AS ENUM ('draft', 'in_review', 'approved');
CREATE TYPE project_role   AS ENUM ('designer', 'client');
CREATE TYPE unit_system    AS ENUM ('imperial', 'metric');

CREATE TABLE projects (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  description    TEXT,
  owner_id       UUID NOT NULL REFERENCES users(id),
  status         project_status NOT NULL DEFAULT 'draft',
  unit_system    unit_system    NOT NULL DEFAULT 'imperial',
  grid_scale     NUMERIC NOT NULL DEFAULT 1.0,   -- 1 unit = grid_scale ft/m
  thumbnail_url  TEXT,                            -- generated on save
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE project_members (
  project_id     UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role           project_role NOT NULL,
  added_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE project_invites (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id     UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role           project_role NOT NULL,             -- always 'client' at MVP
  token_hash     TEXT NOT NULL,
  created_by     UUID NOT NULL REFERENCES users(id),
  expires_at     TIMESTAMPTZ NOT NULL,
  consumed_by    UUID REFERENCES users(id),         -- null until redeemed
  consumed_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Floors ──────────────────────────────────────────────────
CREATE TABLE floors (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id     UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,             -- "Ground", "First", "Terrace"
  ordinal        INTEGER NOT NULL,          -- stacking order, 0-indexed
  wall_height    NUMERIC NOT NULL DEFAULT 9.0,  -- in project's unit_system
  wall_thickness NUMERIC NOT NULL DEFAULT 0.5,
  geometry       JSONB NOT NULL DEFAULT '{"walls":[],"rooms":[],"openings":[],"furniture":[]}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, ordinal)
);

-- ─── Materials (library + per-surface assignment) ────────────
CREATE TYPE surface_kind AS ENUM ('wall', 'floor', 'ceiling', 'roof');

CREATE TABLE materials (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id     UUID REFERENCES projects(id) ON DELETE CASCADE, -- null = global preset
  name           TEXT NOT NULL,
  color_hex      TEXT,                         -- "#a1b2c3"
  texture_url    TEXT,                         -- optional
  applies_to     surface_kind[] NOT NULL,      -- e.g. {wall, ceiling}
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One material assignment per (floor, surface_kind, target_id).
-- target_id is either a wall/room uuid from JSONB (per-surface override)
-- or NULL for the floor-wide default for that surface kind.
CREATE TABLE material_assignments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id       UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  surface_kind   surface_kind NOT NULL,
  target_id      UUID,                         -- wall/room uuid from geometry
  material_id    UUID NOT NULL REFERENCES materials(id),
  UNIQUE (floor_id, surface_kind, target_id)
);

-- ─── Comments (one thread per floor) ─────────────────────────
CREATE TABLE comments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id       UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  author_id      UUID NOT NULL REFERENCES users(id),
  body           TEXT NOT NULL,
  anchor         JSONB,     -- optional: { kind:'wall'|'room'|'point', id?, x?, y? }
  resolved_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON project_members (user_id);
CREATE INDEX ON floors (project_id, ordinal);
CREATE INDEX ON comments (floor_id, created_at DESC);
CREATE INDEX ON material_assignments (floor_id);
```

---

## 4. Floor geometry — JSONB shape

Every geometry entity has a client-generated UUID (`id`) so it can be
referenced from `material_assignments.target_id` and
`comments.anchor.id` without server round-trips during editing.

Coordinates are in the project's `unit_system` (ft or m), with the
canvas origin at (0, 0). `grid_scale` on the project controls display
snapping only — it doesn't rescale stored values.

```ts
type FloorGeometry = {
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  furniture: FurnitureItem[];
};

type Wall = {
  id: string;              // uuid
  a: { x: number; y: number };   // start point
  b: { x: number; y: number };   // end point
  thicknessOverride?: number;    // else falls back to floor.wall_thickness
};

type Room = {
  id: string;
  label: string;                 // "Bedroom", "Kitchen", "Living", …
  polygon: { x: number; y: number }[];  // CCW; auto-detected but user-editable
  wallIds: string[];             // walls forming the boundary
};

type Opening = {
  id: string;
  kind: 'door' | 'window';
  wallId: string;                // which wall it sits on
  offset: number;                // distance from wall.a in world units
  width: number;
  height: number;
  sillHeight: number;            // 0 for doors
};

type FurnitureItem = {
  id: string;
  symbol: 'bed' | 'sofa' | 'sink' | 'stairs' | 'table' | 'chair' | 'toilet' | 'shower';
  x: number;
  y: number;
  rotation: number;              // degrees, CCW
  width: number;
  depth: number;
};
```

### Invariants the API enforces on save
1. Every `Opening.wallId` matches an existing `Wall.id`.
2. `0 ≤ Opening.offset ≤ length(wall) − Opening.width`.
3. `Room.wallIds` all exist in `walls[]`.
4. Wall thickness > 0; opening width > 0.
5. Duplicate ids within any array are rejected.

Violations return `400` with a per-entity error list. See §7.

---

## 5. 2D → 3D mapping

The 3D scene is fully derived from the 2D geometry + per-floor
`wall_height` + material assignments. Nothing about the 3D preview is
independently persisted (except material choices, which are already
first-class). This keeps the editor and preview single-sourced.

**Extrusion pipeline** (runs in the browser, on the r3f side):

1. **Walls.** Each wall segment `(a, b)` becomes a box:
   - length = `distance(a, b)`
   - depth  = `wall_thickness` (or override)
   - height = `floor.wall_height`
   - positioned at midpoint, rotated to segment angle, y-anchored to the
     floor's stack offset (see step 4)
2. **Openings.** Rather than CSG (expensive in three.js), we split each
   wall carrying openings into 2–3 subsegments:
   - `[wall.a → opening.start]` full-height segment
   - `[opening.start → opening.end]` two segments: sill (below opening,
     height = `sillHeight`) and header (above, height =
     `wall_height − sillHeight − opening.height`). For doors,
     `sillHeight = 0` so the sill segment is skipped.
   - `[opening.end → wall.b]` full-height segment
   - Multiple openings on one wall are sorted by `offset` and split in
     order.
3. **Floors & ceilings.** For each `Room`, triangulate the polygon and
   emit two horizontal meshes: floor slab at the floor's stack offset,
   ceiling slab at `stack_offset + wall_height`.
4. **Stacking.** Floors are stacked by `ordinal` ascending. Stack offset
   for floor `n` = sum of `wall_height` of floors `0..n−1`. (Floor
   thickness is ignored at MVP — flagged as **Deferred** if we need
   slab thickness later.)
5. **Materials.** For each surface, look up `material_assignments`
   keyed by `(floor_id, surface_kind, target_id)`, falling back to the
   floor-wide default (`target_id IS NULL`), falling back to a hardcoded
   neutral. `color_hex` becomes a `MeshStandardMaterial` color;
   `texture_url` becomes a loaded texture map.
6. **Furniture.** Rendered as low-poly GLTF primitives keyed by
   `symbol`. Positioned at `(x, floor_stack_offset, y)` (canvas y maps
   to world z), rotated by `rotation`. No collision, no physics.

**Walkthrough mode.** Uses `PointerLockControls` from drei; collision
against walls is a simple 2D AABB test against wall segments projected
to the walker's y-plane — cheap and good enough.

---

## 6. REST API

Base path: `/api/v1`. All requests except signup/login/invite-preview
require `Authorization: Bearer <accessToken>`. Bodies and responses are
JSON.

### 6.1 Auth
| Method | Path                          | Auth   | Purpose |
|--------|-------------------------------|--------|---------|
| POST   | `/auth/signup`                | none   | Create designer account, or client account when `inviteToken` is supplied |
| POST   | `/auth/login`                 | none   | Exchange email/password for tokens |
| POST   | `/auth/refresh`               | cookie | Rotate refresh token, return new access token |
| POST   | `/auth/logout`                | cookie | Revoke current refresh token |
| GET    | `/auth/me`                    | bearer | Current user + their project memberships |

`POST /auth/signup` request:
```json
{
  "email": "a@b.com",
  "password": "…",
  "displayName": "Alex",
  "inviteToken": "<opaque>"    // optional; presence => client signup
}
```
Response `201`:
```json
{
  "user": { "id": "…", "email": "…", "displayName": "…" },
  "accessToken": "…",
  "memberships": [ { "projectId": "…", "role": "client" } ]
}
```
Sets `refreshToken` as httpOnly cookie.

### 6.2 Projects
| Method | Path                             | Role         | Purpose |
|--------|----------------------------------|--------------|---------|
| GET    | `/projects`                      | any member   | List projects the caller is a member of (with role, status, thumbnail) |
| POST   | `/projects`                      | authenticated | Create; caller becomes owner + designer |
| GET    | `/projects/:id`                  | member       | Project detail (no geometry — just metadata + floor summaries) |
| PATCH  | `/projects/:id`                  | designer     | Rename, change status, change units/scale |
| DELETE | `/projects/:id`                  | owner        | Cascade-delete |
| POST   | `/projects/:id/duplicate`        | designer     | Deep copy (project + floors + geometry + materials) |

### 6.3 Invites
| Method | Path                                              | Role      | Purpose |
|--------|---------------------------------------------------|-----------|---------|
| POST   | `/projects/:id/invites`                           | designer  | Create a client invite; returns `{ inviteToken, url, expiresAt }` (token shown once) |
| GET    | `/invites/preview?token=…`                        | none      | Public: return `{ projectName, invitedRole }` for the signup screen |
| GET    | `/projects/:id/invites`                           | designer  | List outstanding invites (no plaintext tokens) |
| DELETE | `/projects/:id/invites/:inviteId`                 | designer  | Revoke |

### 6.4 Floors
| Method | Path                                              | Role     | Purpose |
|--------|---------------------------------------------------|----------|---------|
| GET    | `/projects/:id/floors`                            | member   | List floors (summary: id, name, ordinal, wall_height) |
| POST   | `/projects/:id/floors`                            | designer | Create floor; body: `{ name, ordinal?, wallHeight? }` |
| GET    | `/projects/:id/floors/:floorId`                   | member   | **Fat** endpoint: floor + full geometry + material assignments (this is what the editor and 3D preview both fetch) |
| PUT    | `/projects/:id/floors/:floorId/geometry`          | designer | Replace full geometry blob. Server validates §4 invariants. |
| PATCH  | `/projects/:id/floors/:floorId`                   | designer | Rename, reorder (ordinal), change wall_height/thickness |
| DELETE | `/projects/:id/floors/:floorId`                   | designer | — |
| POST   | `/projects/:id/floors/:floorId/duplicate`         | designer | Copy geometry to a new floor slot |

### 6.5 Materials
| Method | Path                                              | Role     | Purpose |
|--------|---------------------------------------------------|----------|---------|
| GET    | `/materials`                                      | any      | Global preset library |
| GET    | `/projects/:id/materials`                         | member   | Project-scoped library (presets union project-owned) |
| POST   | `/projects/:id/materials`                         | designer | Add project-scoped material |
| PUT    | `/projects/:id/floors/:floorId/assignments`       | designer | Replace all assignments for the floor. Body: `[{ surfaceKind, targetId?, materialId }]` |

### 6.6 Comments
| Method | Path                                              | Role                | Purpose |
|--------|---------------------------------------------------|---------------------|---------|
| GET    | `/projects/:id/floors/:floorId/comments`          | member              | List (paginated, newest first) |
| POST   | `/projects/:id/floors/:floorId/comments`          | member              | Post; body: `{ body, anchor? }` |
| PATCH  | `/projects/:id/comments/:commentId`               | author OR designer  | Edit body / mark resolved |
| DELETE | `/projects/:id/comments/:commentId`               | author OR designer  | — |

### 6.7 Standard error envelope
```json
{
  "error": {
    "code": "GEOMETRY_INVALID",
    "message": "Opening 'a3f…' offset exceeds wall length",
    "details": [
      { "entity": "opening", "id": "a3f…", "reason": "offset_out_of_range" }
    ]
  }
}
```
Codes used: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND`
(404), `VALIDATION` (400), `GEOMETRY_INVALID` (400), `CONFLICT` (409),
`RATE_LIMITED` (429), `SERVER_ERROR` (500).

---

## 7. Cross-cutting notes

- **Optimistic concurrency for geometry saves.** `GET floor` returns
  `updated_at`. `PUT geometry` accepts `If-Unmodified-Since` (or a
  `version` field in the body). Mismatch → `409 CONFLICT` so a second
  designer editing the same floor can't silently clobber.
- **Client-generated ids.** UUIDs generated in the browser for walls
  etc. This lets the editor keep local references stable across saves
  and lets comments/materials point at entities that haven't hit the
  server yet.
- **Thumbnails.** Generated client-side from the canvas (`toDataURL`)
  and PUT to `/projects/:id/thumbnail` (binary). Storage backend
  behind a signed URL; presigned upload flow is **Deferred** — MVP can
  just base64 into the DB row if we're keeping it simple.
- **Cost Estimate (Phase 4 placeholder).** The schema is
  cost-ready without any extra tables: `materials` can grow a
  `unit_cost` + `unit` column and the assignment table + geometry
  gives quantities. The Phase 4 UI is dummy but no migration is needed
  when we turn it on.
- **Rate limits.** Auth endpoints 10/min per IP; geometry saves 60/min
  per user. Anything not listed: unlimited at MVP.

---

## 8. Open decisions I made (worth reviewing)

1. **REST over GraphQL** — see §1.
2. **Postgres + JSONB for floor geometry** — see §1. Named entities in
   the brief (Walls, Rooms, Openings, Furniture) are still first-class
   in the *logical* schema (§4), just not each in their own SQL table.
3. **Whole-floor geometry PUT rather than per-entity PATCH.** Matches
   how canvas editors actually save. Adds an optimistic-concurrency
   guard so it's safe under two-designer edits.
4. **Invites via signed token, scoped to one project.** Not email
   delivery; the designer copies the URL. Real email is **Deferred**
   (Phase 5 will note this as unverifiable without infra).
5. **Walkthrough collision via 2D AABB** vs. proper physics — good
   enough for a design preview; no bhysics engine dep.
6. **Openings rendered by wall subdivision**, not CSG. Faster and
   avoids WASM deps; visual quality is comparable at the fidelity we
   need.
7. **Floor slab thickness ignored in stacking** — floors sit exactly at
   the top of the wall below. **Deferred** if a project needs
   architecturally accurate slab thickness.

---

## 9. Deferred / out of scope for Phase 0

- Real material simulation (PBR, roughness/metalness beyond defaults)
- Cost calculation logic (schema is ready; logic isn't)
- Email delivery of invites
- Real-time collaborative editing (concurrency is via 409, not CRDT)
- File exports (DXF/OBJ/PDF)
- Mobile-native editor
