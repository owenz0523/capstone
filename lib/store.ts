import crypto from "node:crypto";
import { hashPassword, matchesPassword } from "./password";
import { db } from "./db";
import { isValidStart, type Avail, type EventConfig } from "./schedule";

export type User = { id: number; name: string; phone: string };

export type EventRow = {
  id: number;
  code: string;
  hostId: number;
  hostName: string;
  title: string;
  description: string;
  durationMin: number;
  dateStart: string;
  dateEnd: string;
  dayStartMin: number;
  dayEndMin: number;
  responseDeadline: string | null;
  status: "open" | "confirmed";
  finalDate: string | null;
  finalStartMin: number | null;
  responseCount: number;
};

export type ResponseRow = {
  id: number;
  ownerKey: string;
  userId: number | null;
  phone: string | null;
  name: string;
  avail: Avail;
  hasAvailability: boolean;
  rsvp: "going" | "not_going" | null;
  /** Host-set "must attend" for people who joined without an invite. Invited guests use the invite's flag. */
  required: boolean;
};

export type Invite = {
  phone: string;
  token: string;
  guestName: string | null;
  required: boolean;
  userId: number | null;
};

// node:sqlite rows have a null prototype; copy them so they can cross into client components.
const plain = <T>(row: unknown) => (row ? ({ ...(row as object) } as T) : null);
const plainAll = <T>(rows: unknown[]) => rows.map((row) => plain<T>(row)!);

// ---- users ----
export async function createUser(name: string, phone: string, password: string): Promise<User | null> {
  const hash = await hashPassword(password);
  return plain<User>(db().prepare(
    `INSERT INTO users (name, phone, password_hash) VALUES (?, ?, ?)
     ON CONFLICT(phone) DO NOTHING RETURNING id, name, phone`,
  ).get(name, phone, hash));
}

export async function authenticate(phone: string, password: string): Promise<User | null> {
  const row = plain<User & { password_hash: string }>(
    db().prepare("SELECT id, name, phone, password_hash FROM users WHERE phone = ?").get(phone),
  );
  if (!row || !(await matchesPassword(password, row.password_hash))) return null;
  return { id: row.id, name: row.name, phone: row.phone };
}

export function getUser(id: number): User | null {
  return plain<User>(db().prepare("SELECT id, name, phone FROM users WHERE id = ?").get(id));
}

// ---- events ----
const EVENT_SELECT = `
  SELECT e.id, e.code, e.host_id AS hostId, u.name AS hostName, e.title, e.description,
         e.duration_min AS durationMin, e.date_start AS dateStart, e.date_end AS dateEnd,
         e.day_start_min AS dayStartMin, e.day_end_min AS dayEndMin,
         e.response_deadline AS responseDeadline, e.status,
         e.final_date AS finalDate, e.final_start_min AS finalStartMin,
         (SELECT COUNT(*) FROM responses r WHERE r.event_id = e.id AND r.has_availability = 1) AS responseCount
  FROM events e JOIN users u ON u.id = e.host_id`;

export type EventDetails = EventConfig & {
  hostId: number;
  title: string;
  description: string;
  responseDeadline: string | null;
};

export function createEvent(input: EventDetails): string {
  const code = crypto.randomBytes(5).toString("base64url");
  db().prepare(
    `INSERT INTO events (code, host_id, title, description, duration_min, date_start, date_end,
                         day_start_min, day_end_min, response_deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(code, input.hostId, input.title, input.description, input.durationMin, input.dateStart,
    input.dateEnd, input.dayStartMin, input.dayEndMin, input.responseDeadline);
  return code;
}

export function getEventByCode(code: string): EventRow | null {
  return plain<EventRow>(db().prepare(`${EVENT_SELECT} WHERE e.code = ?`).get(code));
}

export function listHosted(userId: number): EventRow[] {
  return plainAll<EventRow>(
    db().prepare(`${EVENT_SELECT} WHERE e.host_id = ? ORDER BY e.created_at DESC, e.id DESC`).all(userId),
  );
}

/** Events the user was invited to by phone number or has responded to, excluding ones they host. */
export function listInvited(user: User): EventRow[] {
  return plainAll<EventRow>(db().prepare(
    `${EVENT_SELECT}
     WHERE e.host_id != ?1 AND (
       e.id IN (SELECT event_id FROM invites WHERE phone = ?2)
       OR e.id IN (SELECT event_id FROM responses WHERE user_id = ?1))
     ORDER BY e.created_at DESC, e.id DESC`,
  ).all(user.id, user.phone));
}

/** Changes whenever the editable details change, so a stale edit form can be detected. */
export function editRevision(e: EventRow) {
  const { title, description, durationMin, dateStart, dateEnd, dayStartMin, dayEndMin,
    responseDeadline, status, finalDate, finalStartMin } = e;
  return crypto.createHash("sha256").update(JSON.stringify(
    [title, description, durationMin, dateStart, dateEnd, dayStartMin, dayEndMin, responseDeadline, status, finalDate, finalStartMin],
  )).digest("hex");
}

/**
 * Edits an event. Guest availability is trimmed to the new dates and hours, and RSVPs are
 * cleared if the confirmed time changes. Returns an error message, or null on success.
 */
export function updateEvent(code: string, revision: string, input: EventDetails, finalDate: string, finalStart: number | null) {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  let committed = false;
  try {
    const event = getEventByCode(code);
    if (!event || event.hostId !== input.hostId) return "Only the host can edit this event.";
    if (revision !== editRevision(event)) return "This event was changed while you were editing. Reload to see the latest version.";
    const confirmed = event.status === "confirmed";
    if (confirmed && (finalStart === null || !isValidStart(input, finalDate, finalStart))) {
      return "Choose a confirmed time that fits the new date window, hours, and duration.";
    }
    d.prepare(
      `UPDATE events SET title=?, description=?, duration_min=?, date_start=?, date_end=?,
         day_start_min=?, day_end_min=?, response_deadline=?, final_date=?, final_start_min=? WHERE id=?`,
    ).run(input.title, input.description, input.durationMin, input.dateStart, input.dateEnd,
      input.dayStartMin, input.dayEndMin, input.responseDeadline,
      confirmed ? finalDate : null, confirmed ? finalStart : null, event.id);

    if (confirmed && (event.finalDate !== finalDate || event.finalStartMin !== finalStart || event.durationMin !== input.durationMin)) {
      d.prepare("UPDATE responses SET rsvp = NULL WHERE event_id = ?").run(event.id);
    }
    if (event.dateStart !== input.dateStart || event.dateEnd !== input.dateEnd ||
        event.dayStartMin !== input.dayStartMin || event.dayEndMin !== input.dayEndMin) {
      const update = d.prepare("UPDATE responses SET avail = ?, has_availability = ? WHERE id = ?");
      for (const row of listResponses(event.id).filter((r) => r.hasAvailability)) {
        const avail = fitAvailability(row.avail, event, input);
        update.run(JSON.stringify(avail), Object.keys(avail).length ? 1 : 0, row.id);
      }
    }
    d.exec("COMMIT");
    committed = true;
    return null;
  } finally {
    if (!committed) d.exec("ROLLBACK");
  }
}

// A previous "all day" response covers only the hours the guest originally saw.
function fitAvailability(avail: Avail, old: EventConfig, next: EventConfig): Avail {
  const out: Avail = {};
  for (const [date, day] of Object.entries(avail)) {
    if (date < next.dateStart || date > next.dateEnd) continue;
    const ranges = [...(day.ranges ?? [])];
    let all = day.all;
    if (all && (old.dayStartMin > next.dayStartMin || old.dayEndMin < next.dayEndMin)) {
      ranges.push({ start: old.dayStartMin, end: old.dayEndMin, status: all });
      all = undefined;
    }
    const kept = ranges
      .map((r) => ({ ...r, start: Math.max(r.start, next.dayStartMin), end: Math.min(r.end, next.dayEndMin) }))
      .filter((r) => r.start < r.end);
    if (all || kept.length) out[date] = { all, ranges: kept };
  }
  return out;
}

export function confirmEvent(eventId: number, date: string, startMin: number) {
  return db().prepare(
    "UPDATE events SET status = 'confirmed', final_date = ?, final_start_min = ? WHERE id = ? AND status = 'open'",
  ).run(date, startMin, eventId).changes > 0;
}

// ---- invites ----
export function addInvites(eventId: number, phones: string[], guestName?: string) {
  const stmt = db().prepare(`
    INSERT INTO invites (event_id, phone, token, guest_name) VALUES (?, ?, lower(hex(randomblob(24))), ?)
    ON CONFLICT(event_id, phone) DO UPDATE SET guest_name = excluded.guest_name
    WHERE excluded.guest_name IS NOT NULL
  `);
  for (const phone of phones) stmt.run(eventId, phone, guestName ?? null);
}

/** Removes a guest along with their reply, so they stop counting toward the best times and RSVPs. */
export function removeInvite(eventId: number, phone: string) {
  const d = db();
  const invite = d.prepare("SELECT token FROM invites WHERE event_id = ? AND phone = ?").get(eventId, phone) as { token: string } | undefined;
  if (!invite) return;
  d.exec("BEGIN IMMEDIATE");
  try {
    d.prepare(
      "DELETE FROM responses WHERE event_id = ? AND (owner_key = ? OR user_id = (SELECT id FROM users WHERE phone = ?))",
    ).run(eventId, `i:${invite.token}`, phone);
    d.prepare("DELETE FROM invites WHERE event_id = ? AND phone = ?").run(eventId, phone);
    d.exec("COMMIT");
  } catch (error) {
    d.exec("ROLLBACK");
    throw error;
  }
}

/** Removes someone who joined through the shared link, along with their reply. */
export function removeResponse(eventId: number, responseId: number) {
  db().prepare("DELETE FROM responses WHERE event_id = ? AND id = ?").run(eventId, responseId);
}

export function setResponseRequired(eventId: number, responseId: number, required: boolean) {
  db().prepare("UPDATE responses SET required = ? WHERE event_id = ? AND id = ?").run(required ? 1 : 0, eventId, responseId);
}

export function setInviteRequired(eventId: number, phone: string, required: boolean) {
  db().prepare("UPDATE invites SET required = ? WHERE event_id = ? AND phone = ?").run(required ? 1 : 0, eventId, phone);
}

export function listInvites(eventId: number): Invite[] {
  return plainAll<Omit<Invite, "required"> & { required: number }>(db().prepare(`
    SELECT i.phone, i.token, i.guest_name AS guestName, i.required, u.id AS userId
    FROM invites i LEFT JOIN users u ON u.phone = i.phone
    WHERE i.event_id = ? ORDER BY i.rowid
  `).all(eventId)).map((invite) => ({ ...invite, required: !!invite.required }));
}

// ---- responses ----
const RESPONSE_SELECT = `
  SELECT r.id, r.owner_key AS ownerKey, r.user_id AS userId, u.phone AS phone, r.name, r.avail,
         r.has_availability AS hasAvailability, r.rsvp, r.required
  FROM responses r LEFT JOIN users u ON u.id = r.user_id`;

export function listResponses(eventId: number): ResponseRow[] {
  return plainAll<Omit<ResponseRow, "avail" | "required"> & { avail: string; required: number }>(
    db().prepare(`${RESPONSE_SELECT} WHERE r.event_id = ? ORDER BY r.id`).all(eventId),
  ).map((r) => ({ ...r, avail: JSON.parse(r.avail), hasAvailability: !!r.hasAvailability, required: !!r.required }));
}

type Responder = { eventId: number; ownerKey: string; userId: number | null; name: string };

/** Saves availability. Returns false if the event is confirmed or past its response deadline. */
export function saveResponse(input: Responder & { avail: Avail }) {
  return db().prepare(
    `INSERT INTO responses (event_id, owner_key, user_id, name, avail, has_availability)
     SELECT id, ?, ?, ?, ?, 1 FROM events
     WHERE id = ? AND status = 'open'
       AND (response_deadline IS NULL OR response_deadline >= date('now'))
     ON CONFLICT (event_id, owner_key) DO UPDATE SET
       name = excluded.name, avail = excluded.avail, has_availability = 1`,
  ).run(input.ownerKey, input.userId, input.name, JSON.stringify(input.avail), input.eventId).changes > 0;
}

export function saveRsvp(input: Responder & { rsvp: "going" | "not_going" }) {
  db().prepare(
    `INSERT INTO responses (event_id, owner_key, user_id, name, rsvp) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (event_id, owner_key) DO UPDATE SET rsvp = excluded.rsvp`,
  ).run(input.eventId, input.ownerKey, input.userId, input.name, input.rsvp);
}
