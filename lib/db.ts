import { DatabaseSync } from "node:sqlite";
import { hashPasswordSync } from "./password";

const SCHEMA_VERSION = 1;

const SCHEMA = `
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);
CREATE TABLE events (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  host_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_min INTEGER NOT NULL,
  date_start TEXT NOT NULL,
  date_end TEXT NOT NULL,
  day_start_min INTEGER NOT NULL,
  day_end_min INTEGER NOT NULL,
  response_deadline TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  final_date TEXT,
  final_start_min INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE invites (
  event_id INTEGER NOT NULL REFERENCES events(id),
  phone TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  guest_name TEXT,
  required INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, phone)
);
CREATE TABLE responses (
  id INTEGER PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES events(id),
  owner_key TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id),
  name TEXT NOT NULL,
  avail TEXT NOT NULL DEFAULT '{}',
  has_availability INTEGER NOT NULL DEFAULT 0,
  rsvp TEXT,
  required INTEGER NOT NULL DEFAULT 0,
  UNIQUE (event_id, owner_key)
);
CREATE TABLE polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  question TEXT NOT NULL
);
CREATE TABLE poll_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  UNIQUE (poll_id, id)
);
CREATE TABLE poll_votes (
  poll_id INTEGER NOT NULL,
  owner_key TEXT NOT NULL,
  option_id INTEGER NOT NULL,
  PRIMARY KEY (poll_id, owner_key),
  FOREIGN KEY (poll_id, option_id) REFERENCES poll_options(poll_id, id) ON DELETE CASCADE
);
`;

/** Upgrades a database made before schema versioning in place, keeping all of its data. */
function upgrade(d: DatabaseSync) {
  const has = (table: string, column: string) =>
    !!d.prepare("SELECT 1 FROM pragma_table_info(?) WHERE name = ?").get(table, column);
  const add = (table: string, column: string, ddl: string) => {
    if (!has(table, column)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  };
  // The earliest versions stored plain-text passwords in a `password` column.
  if (has("users", "password")) {
    d.exec("ALTER TABLE users RENAME COLUMN password TO password_hash");
    const update = d.prepare("UPDATE users SET password_hash = ? WHERE id = ?");
    for (const row of d.prepare("SELECT id, password_hash FROM users WHERE password_hash IS NOT NULL").all()) {
      update.run(hashPasswordSync(String(row.password_hash)), row.id);
    }
  }
  add("events", "description", "TEXT NOT NULL DEFAULT ''");
  add("events", "response_deadline", "TEXT");
  add("invites", "guest_name", "TEXT");
  add("invites", "required", "INTEGER NOT NULL DEFAULT 0");
  add("responses", "required", "INTEGER NOT NULL DEFAULT 0");
  if (!has("invites", "token")) {
    d.exec(`ALTER TABLE invites ADD COLUMN token TEXT;
      UPDATE invites SET token = lower(hex(randomblob(24)));
      CREATE UNIQUE INDEX invites_token ON invites(token);`);
  }
}

const g = globalThis as unknown as { __ketchupDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (!g.__ketchupDb) {
    const d = new DatabaseSync(process.env.DATABASE_PATH ?? "ketchup.db");
    d.exec("PRAGMA foreign_keys = ON");
    d.exec("PRAGMA secure_delete = ON");
    const { user_version: version } = d.prepare("PRAGMA user_version").get() as { user_version: number };
    const exists = !!d.prepare("SELECT 1 FROM sqlite_master WHERE name = 'users'").get();
    if (version > SCHEMA_VERSION) {
      d.close();
      throw new Error("The database was created by a newer version of Ketchup.");
    }
    if (version < SCHEMA_VERSION) {
      d.exec("BEGIN IMMEDIATE");
      try {
        if (exists) upgrade(d); else d.exec(SCHEMA);
        d.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
        d.exec("COMMIT");
      } catch (error) {
        d.close(); // Rolls back the open transaction.
        throw error;
      }
    }
    g.__ketchupDb = d;
  }
  return g.__ketchupDb;
}
