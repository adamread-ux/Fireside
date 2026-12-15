import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { dataDir } from "./config.ts";

export const db = new DatabaseSync(join(dataDir, "fireside.db"));
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  created_at INTEGER NOT NULL,
  suspended_at INTEGER
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  name TEXT NOT NULL,
  date_of_birth TEXT NOT NULL,
  town TEXT NOT NULL,
  interests TEXT NOT NULL DEFAULT '[]',
  prompts TEXT NOT NULL DEFAULT '[]',
  id_verified INTEGER NOT NULL DEFAULT 0,
  id_skipped INTEGER NOT NULL DEFAULT 0,
  member INTEGER NOT NULL DEFAULT 0,
  age_min INTEGER NOT NULL DEFAULT 30,
  age_max INTEGER NOT NULL DEFAULT 45,
  distance_miles INTEGER NOT NULL DEFAULT 60,
  is_sample INTEGER NOT NULL DEFAULT 0,
  sample_likes_back INTEGER NOT NULL DEFAULT 0,
  opener TEXT NOT NULL DEFAULT '',
  visual TEXT NOT NULL,
  intro TEXT,
  finished_intro INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  path TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);

CREATE TABLE IF NOT EXISTS likes (
  from_id TEXT NOT NULL,
  to_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (from_id, to_id)
);

CREATE TABLE IF NOT EXISTS passes (
  from_id TEXT NOT NULL,
  to_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (from_id, to_id)
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (user_a, user_b)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id),
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_closures (
  match_id TEXT PRIMARY KEY REFERENCES matches(id),
  closed_by TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reads (
  user_id TEXT NOT NULL,
  match_id TEXT NOT NULL,
  read_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, match_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS messages_match ON messages (match_id, created_at);
CREATE INDEX IF NOT EXISTS videos_user ON videos (user_id, created_at);
`);

db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('video_auto_approve', '0')").run();

export type SqlRow = Record<string, unknown>;

function bound(params: unknown[]) {
  return params as (string | number | bigint | null | Uint8Array)[];
}

export function all<T extends SqlRow>(sql: string, ...params: unknown[]): T[] {
  return db.prepare(sql).all(...bound(params)) as T[];
}

export function get<T extends SqlRow>(sql: string, ...params: unknown[]): T | undefined {
  const row = db.prepare(sql).get(...bound(params)) as T | undefined;
  return row && Object.keys(row).length ? row : undefined;
}

export function run(sql: string, ...params: unknown[]) {
  return db.prepare(sql).run(...bound(params));
}
