import { DatabaseSync } from "node:sqlite";

import { hashLegacyPassword } from "./password";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  password_hash TEXT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  host_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  date_start TEXT NOT NULL,
  date_end TEXT NOT NULL,
  day_start_min INTEGER NOT NULL,
  day_end_min INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  final_date TEXT,
  final_start_min INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1))
);
CREATE INDEX IF NOT EXISTS polls_by_event ON polls(event_id);
CREATE TABLE IF NOT EXISTS poll_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  UNIQUE (poll_id, label COLLATE NOCASE),
  UNIQUE (poll_id, id)
);
CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id INTEGER NOT NULL,
  owner_key TEXT NOT NULL,
  option_id INTEGER NOT NULL,
  PRIMARY KEY (poll_id, owner_key),
  FOREIGN KEY (poll_id, option_id) REFERENCES poll_options(poll_id, id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS invites (
  event_id INTEGER NOT NULL REFERENCES events(id),
  phone TEXT NOT NULL,
  PRIMARY KEY (event_id, phone)
);
CREATE TABLE IF NOT EXISTS responses (
  id INTEGER PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES events(id),
  owner_key TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  avail TEXT NOT NULL DEFAULT '{}',
  has_availability INTEGER NOT NULL DEFAULT 0,
  rsvp TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (event_id, owner_key)
);
`;

const g = globalThis as unknown as { __ketchupDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (!g.__ketchupDb) {
    const d = new DatabaseSync(process.env.DATABASE_PATH ?? "ketchup.db");
    d.exec("PRAGMA foreign_keys = ON");
    try {
      d.exec("PRAGMA secure_delete = ON");
      d.exec("BEGIN IMMEDIATE");
      d.exec(SCHEMA);
      if (!d.prepare("SELECT 1 FROM pragma_table_info('events') WHERE name = 'description'").get()) {
        d.exec("ALTER TABLE events ADD COLUMN description TEXT NOT NULL DEFAULT ''");
      }
      if (d.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name = 'password'").get()) {
        d.exec("ALTER TABLE users RENAME COLUMN password TO password_hash");
        const rows = d.prepare("SELECT id, password_hash FROM users WHERE password_hash IS NOT NULL").all();
        const update = d.prepare("UPDATE users SET password_hash = ? WHERE id = ?");
        for (const row of rows) {
          update.run(hashLegacyPassword(String(row.password_hash)), row.id);
        }
      }
      if (!d.prepare("SELECT 1 FROM pragma_table_info('events') WHERE name = 'response_deadline'").get()) {
        d.exec("ALTER TABLE events ADD COLUMN response_deadline TEXT");
      }
      if (!d.prepare("SELECT 1 FROM pragma_table_info('invites') WHERE name = 'token'").get()) {
        d.exec(`
          ALTER TABLE invites ADD COLUMN token TEXT;
          ALTER TABLE invites ADD COLUMN required INTEGER NOT NULL DEFAULT 0;
          UPDATE invites SET token = lower(hex(randomblob(24)));
          CREATE UNIQUE INDEX invites_token ON invites(token);
        `);
      }
      if (!d.prepare("SELECT 1 FROM pragma_table_info('invites') WHERE name = 'guest_name'").get()) {
        d.exec("ALTER TABLE invites ADD COLUMN guest_name TEXT");
      }
      if (!d.prepare("SELECT 1 FROM pragma_table_info('responses') WHERE name = 'required'").get()) {
        d.exec("ALTER TABLE responses ADD COLUMN required INTEGER NOT NULL DEFAULT 0");
      }
      d.exec("COMMIT");
    } catch (error) {
      d.close(); // Rolls back the migration if the transaction is still open.
      throw error;
    }
    g.__ketchupDb = d;
  }
  return g.__ketchupDb;
}
