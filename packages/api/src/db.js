import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DB_PATH = process.env.ARCHTECH_DB || 'data/arch-tech.db';
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Phase 0 schema mapped to SQLite (JSONB → TEXT holding JSON, enums → TEXT + CHECK,
// UUIDs → TEXT). The logical shape is unchanged.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    display_name  TEXT NOT NULL,
    preferences   TEXT NOT NULL DEFAULT '{}',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Preferences added in v2 as a JSON blob so we can add settings without
  -- migrating every deployment. Guarded add for pre-v2 databases.
`);

// v2 migration: add preferences column to any existing pre-v2 databases.
try {
  const cols = db.prepare(`PRAGMA table_info(users)`).all();
  if (!cols.some(c => c.name === 'preferences')) {
    db.exec(`ALTER TABLE users ADD COLUMN preferences TEXT NOT NULL DEFAULT '{}'`);
  }
} catch { /* fresh install already has it */ }

db.exec(`

  CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    expires_at  TEXT NOT NULL,
    revoked_at  TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    description   TEXT,
    owner_id      TEXT NOT NULL REFERENCES users(id),
    status        TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','in_review','approved')),
    unit_system   TEXT NOT NULL DEFAULT 'imperial'
                  CHECK (unit_system IN ('imperial','metric')),
    grid_scale    REAL NOT NULL DEFAULT 1.0,
    thumbnail     TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS project_members (
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id    TEXT NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
    role       TEXT NOT NULL CHECK (role IN ('designer','client')),
    added_at   TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (project_id, user_id)
  );

  CREATE INDEX IF NOT EXISTS idx_members_user ON project_members(user_id);

  CREATE TABLE IF NOT EXISTS project_invites (
    id           TEXT PRIMARY KEY,
    project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    role         TEXT NOT NULL CHECK (role IN ('client','designer')),
    token_hash   TEXT NOT NULL UNIQUE,
    created_by   TEXT NOT NULL REFERENCES users(id),
    expires_at   TEXT NOT NULL,
    consumed_by  TEXT REFERENCES users(id),
    consumed_at  TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS floors (
    id             TEXT PRIMARY KEY,
    project_id     TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name           TEXT NOT NULL,
    ordinal        INTEGER NOT NULL,
    wall_height    REAL NOT NULL DEFAULT 9.0,
    wall_thickness REAL NOT NULL DEFAULT 0.5,
    geometry       TEXT NOT NULL DEFAULT '{"walls":[],"rooms":[],"openings":[],"furniture":[]}',
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (project_id, ordinal)
  );

  CREATE INDEX IF NOT EXISTS idx_floors_project ON floors(project_id, ordinal);

  CREATE TABLE IF NOT EXISTS materials (
    id          TEXT PRIMARY KEY,
    project_id  TEXT REFERENCES projects(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    color_hex   TEXT,
    texture_url TEXT,
    applies_to  TEXT NOT NULL,             -- JSON array of surface kinds
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS material_assignments (
    id           TEXT PRIMARY KEY,
    floor_id     TEXT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    surface_kind TEXT NOT NULL CHECK (surface_kind IN ('wall','floor','ceiling','roof')),
    target_id    TEXT,
    material_id  TEXT NOT NULL REFERENCES materials(id),
    UNIQUE (floor_id, surface_kind, target_id)
  );

  CREATE INDEX IF NOT EXISTS idx_assign_floor ON material_assignments(floor_id);

  CREATE TABLE IF NOT EXISTS comments (
    id          TEXT PRIMARY KEY,
    floor_id    TEXT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    author_id   TEXT NOT NULL REFERENCES users(id),
    body        TEXT NOT NULL,
    anchor      TEXT,                          -- JSON or NULL
    resolved_at TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_comments_floor ON comments(floor_id, created_at DESC);
`);

// Seed a handful of global preset materials once.
const PRESETS = [
  { name: 'Neutral Wall',    color: '#e8e2d5', applies: ['wall','ceiling'] },
  { name: 'Warm White',      color: '#f5f1ea', applies: ['wall','ceiling'] },
  { name: 'Soft Blue',       color: '#c5d5e0', applies: ['wall'] },
  { name: 'Sage Green',      color: '#b8c8a8', applies: ['wall'] },
  { name: 'Charcoal',        color: '#3a3a3a', applies: ['wall','floor'] },
  { name: 'Oak Floor',       color: '#c8a677', applies: ['floor'] },
  { name: 'Walnut Floor',    color: '#6d4a2a', applies: ['floor'] },
  { name: 'Concrete',        color: '#9a9a95', applies: ['floor','wall'] },
  { name: 'Terracotta Roof', color: '#a55a35', applies: ['roof'] },
  { name: 'Slate Roof',      color: '#4a5058', applies: ['roof'] }
];
{
  const existing = db.prepare('SELECT COUNT(*) AS n FROM materials WHERE project_id IS NULL').get();
  if (existing.n === 0) {
    const insert = db.prepare(
      'INSERT INTO materials (id, project_id, name, color_hex, applies_to) VALUES (?, NULL, ?, ?, ?)'
    );
    const tx = db.transaction(() => {
      for (const p of PRESETS) insert.run(randomUUID(), p.name, p.color, JSON.stringify(p.applies));
    });
    tx();
  }
}

// Small helper: bump updated_at on projects/floors after mutating writes.
export function touchProject(projectId) {
  db.prepare(`UPDATE projects SET updated_at = datetime('now') WHERE id = ?`).run(projectId);
}
export function touchFloor(floorId) {
  const row = db.prepare(`UPDATE floors SET updated_at = datetime('now') WHERE id = ? RETURNING project_id, updated_at`).get(floorId);
  if (row) touchProject(row.project_id);
  return row?.updated_at;
}
