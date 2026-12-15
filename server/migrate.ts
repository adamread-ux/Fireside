import { all, db } from "./db.ts";

function columns(table: string): Set<string> {
  const rows = all<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(rows.map((row) => row.name));
}

function addColumn(table: string, name: string, definition: string) {
  if (columns(table).has(name)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
}

export function migrate() {
  addColumn("profiles", "details", "details TEXT NOT NULL DEFAULT '{}'");
  addColumn("profiles", "discovery_paused", "discovery_paused INTEGER NOT NULL DEFAULT 0");
  addColumn("profiles", "last_active_at", "last_active_at INTEGER NOT NULL DEFAULT 0");
  addColumn("profiles", "read_receipts", "read_receipts INTEGER NOT NULL DEFAULT 0");
  addColumn("profiles", "show_typing", "show_typing INTEGER NOT NULL DEFAULT 1");
  addColumn("profiles", "media_opt_in", "media_opt_in INTEGER NOT NULL DEFAULT 0");
  addColumn("profiles", "selfie_status", "selfie_status TEXT NOT NULL DEFAULT 'none'");
  addColumn("profiles", "membership_status", "membership_status TEXT NOT NULL DEFAULT 'none'");
  addColumn("profiles", "cancelled_at", "cancelled_at INTEGER");
  addColumn("profiles", "cancel_reason", "cancel_reason TEXT NOT NULL DEFAULT ''");
  addColumn("profiles", "voice_path", "voice_path TEXT");
  addColumn("profiles", "notify_messages", "notify_messages INTEGER NOT NULL DEFAULT 1");
  addColumn("profiles", "notify_matches", "notify_matches INTEGER NOT NULL DEFAULT 1");
  addColumn("profiles", "notify_dates", "notify_dates INTEGER NOT NULL DEFAULT 1");
  addColumn("profiles", "interest_min", "interest_min INTEGER");

  addColumn("messages", "reply_to", "reply_to TEXT");
  addColumn("messages", "edited_at", "edited_at INTEGER");
  addColumn("messages", "kind", "kind TEXT NOT NULL DEFAULT 'text'");
  addColumn("messages", "media_path", "media_path TEXT");
  addColumn("messages", "held", "held INTEGER NOT NULL DEFAULT 0");
  addColumn("messages", "caution", "caution INTEGER NOT NULL DEFAULT 0");
  addColumn("messages", "caution_kinds", "caution_kinds TEXT NOT NULL DEFAULT ''");

  addColumn("reports", "target_kind", "target_kind TEXT NOT NULL DEFAULT 'user'");
  addColumn("users", "suspension_note", "suspension_note TEXT NOT NULL DEFAULT ''");

  db.exec(`
    CREATE TABLE IF NOT EXISTS reactions (
      message_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (message_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS consents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      version TEXT NOT NULL,
      granted INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      action TEXT NOT NULL,
      target TEXT NOT NULL DEFAULT '',
      meta TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      category TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      kind TEXT NOT NULL,
      town TEXT NOT NULL,
      venue TEXT NOT NULL,
      starts_on TEXT NOT NULL,
      part TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      guidance TEXT NOT NULL,
      created_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rsvps (
      event_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (event_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS date_plans (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      proposed_by TEXT NOT NULL,
      venue_id TEXT NOT NULL,
      budget TEXT NOT NULL,
      day TEXT NOT NULL,
      part TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      checkin TEXT,
      met TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS question_cards (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      prompt TEXT NOT NULL,
      answer_a TEXT,
      answer_b TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flags (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      detail TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sparks (
      user_id TEXT NOT NULL,
      day TEXT NOT NULL,
      target_id TEXT NOT NULL,
      position INTEGER NOT NULL,
      reasons TEXT NOT NULL,
      PRIMARY KEY (user_id, day, target_id)
    );

    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      path TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_optins (
      match_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (match_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS errors (
      id TEXT PRIMARY KEY,
      message TEXT NOT NULL,
      path TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS flags_user ON flags (user_id, created_at);
    CREATE INDEX IF NOT EXISTS feedback_category ON feedback (category, created_at);
    CREATE INDEX IF NOT EXISTS sparks_user_day ON sparks (user_id, day, position);
    CREATE INDEX IF NOT EXISTS audit_created ON audit_log (created_at);
  `);

  addColumn("date_plans", "met", "met TEXT");

  const defaults: [string, string][] = [
    ["show_samples", "1"],
    ["free_launch", "1"],
    ["founding_offer", "1"],
    ["sample_auto_like", "0"],
    ["require_id_to_message", "0"],
    ["retention_days", "365"],
    ["interest_overlap", "3"],
  ];
  const insert = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  for (const [key, value] of defaults) insert.run(key, value);

  db.exec(`
    UPDATE profiles
    SET membership_status = 'launch_free'
    WHERE member = 1 AND membership_status IN ('', 'none');
  `);
  db.exec(`
    UPDATE profiles
    SET last_active_at = COALESCE((SELECT created_at FROM users WHERE users.id = profiles.user_id), 0)
    WHERE last_active_at = 0;
  `);
}
