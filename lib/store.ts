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
  status: "open" | "confirmed";
  responseDeadline: string | null;
  finalDate: string | null;
  finalStartMin: number | null;
};

export type ResponseRow = {
  id: number;
  ownerKey: string;
  userId: number | null;
  phone: string | null;
  name: string;
  avail: Avail;
  hasAvailability: boolean;
  required: boolean;
  rsvp: "going" | "not_going" | null;
};

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const EVENT_SELECT = `
  SELECT e.id, e.code, e.host_id AS hostId, u.name AS hostName, e.title, e.description,
         e.duration_min AS durationMin, e.date_start AS dateStart, e.date_end AS dateEnd,
         e.day_start_min AS dayStartMin, e.day_end_min AS dayEndMin, e.status,
         e.response_deadline AS responseDeadline, e.final_date AS finalDate, e.final_start_min AS finalStartMin
  FROM events e JOIN users u ON u.id = e.host_id`;

const plain = <T>(r: unknown) => (r ? ({ ...(r as object) } as T) : null);

// ---- users ----
export async function createUser(name: string, phone: string, password: string): Promise<User | null> {
  const hash = await hashPassword(password);
  return plain<User>(db().prepare(
    `INSERT INTO users (name, phone, password_hash) VALUES (?, ?, ?)
     ON CONFLICT(phone) DO NOTHING RETURNING id, name, phone`,
  ).get(name, phone, hash));
}

export async function authenticate(phone: string, password: string): Promise<User | null> {
  const row = plain<User & { password_hash: string | null }>(
    db().prepare("SELECT id, name, phone, password_hash FROM users WHERE phone = ?").get(phone),
  );
  if (!row?.password_hash || !(await matchesPassword(password, row.password_hash))) return null;
  return { id: row.id, name: row.name, phone: row.phone };
}

export function getUser(id: number): User | null {
  return plain<User>(db().prepare("SELECT id, name, phone FROM users WHERE id = ?").get(id));
}

// ---- events ----
export type EventDetails = EventConfig & {
  hostId: number;
  title: string;
  invitePhones: string[];
  description?: string;
};

export function createEvent(input: EventDetails): string {
  const d = db();
  const code = crypto.randomBytes(5).toString("base64url");
  const r = d
    .prepare(
      `INSERT INTO events (code, host_id, title, description, duration_min, date_start, date_end, day_start_min, day_end_min)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(code, input.hostId, input.title, input.description ?? "", input.durationMin, input.dateStart, input.dateEnd, input.dayStartMin, input.dayEndMin);
  addInvites(Number(r.lastInsertRowid), input.invitePhones);
  return code;
}

export function editRevision(event: EventRow, phones: string[]) {
  return crypto.createHash("sha256").update(JSON.stringify([event, phones])).digest("hex");
}

export function updateEvent(code: string, revision: string, input: EventDetails, date: string, start: number | null) {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  let committed = false;
  try {
    const event = getEventByCode(code);
    if (!event || event.hostId !== input.hostId) return "Only the host can edit this event.";
    if (revision !== editRevision(event, listInvitePhones(event.id))) {
      return "The event details changed while you were editing. Reload to see the latest version.";
    }
    const confirmed = event.status === "confirmed";
    if (confirmed && (start === null || !isValidStart(input, date, start))) {
      return "Choose a confirmed time that fits the new date window, hours, and duration.";
    }
    d.prepare(`UPDATE events SET title=?, description=?, duration_min=?, date_start=?, date_end=?,
      day_start_min=?, day_end_min=?, final_date=?, final_start_min=? WHERE id=? AND host_id=?`)
      .run(input.title, input.description ?? "", input.durationMin, input.dateStart, input.dateEnd,
        input.dayStartMin, input.dayEndMin, confirmed ? date : null, confirmed ? start : null, event.id, input.hostId);
    const removeInvite = d.prepare("DELETE FROM invites WHERE event_id = ? AND phone = ?");
    for (const phone of listInvitePhones(event.id)) {
      if (!input.invitePhones.includes(phone)) removeInvite.run(event.id, phone);
    }
    addInvites(event.id, input.invitePhones);
    if (event.responseDeadline && event.responseDeadline > input.dateEnd) {
      d.prepare("UPDATE events SET response_deadline = NULL WHERE id = ?").run(event.id);
    }

    if (confirmed && (event.finalDate !== date || event.finalStartMin !== start || event.durationMin !== input.durationMin)) {
      d.prepare("UPDATE responses SET rsvp=NULL WHERE event_id=?").run(event.id);
    }
    if (event.dateStart !== input.dateStart || event.dateEnd !== input.dateEnd ||
        event.dayStartMin !== input.dayStartMin || event.dayEndMin !== input.dayEndMin) {
      const update = d.prepare("UPDATE responses SET avail=?, has_availability=? WHERE id=?");
      for (const row of listResponses(event.id).filter(r => r.hasAvailability)) {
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

// A previous “all day” response covers only the hours the guest originally saw.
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
    const kept = ranges.map(r => ({ ...r, start: Math.max(r.start, next.dayStartMin), end: Math.min(r.end, next.dayEndMin) }))
      .filter(r => r.start < r.end);
    if (all || kept.length) out[date] = { all, ranges: kept };
  }
  return out;
}

export function addInvites(eventId: number, phones: string[], guestName?: string) {
  const stmt = db().prepare(`
    INSERT INTO invites (event_id, phone, token, guest_name) VALUES (?, ?, lower(hex(randomblob(24))), ?)
    ON CONFLICT(event_id, phone) DO UPDATE SET guest_name = excluded.guest_name
    WHERE excluded.guest_name IS NOT NULL
  `);
  for (const phone of phones) stmt.run(eventId, phone, guestName ?? null);
}

export function getEventByCode(code: string): EventRow | null {
  return plain<EventRow>(db().prepare(`${EVENT_SELECT} WHERE e.code = ?`).get(code));
}

export function listHosted(userId: number): EventRow[] {
  return db()
    .prepare(`${EVENT_SELECT} WHERE e.host_id = ? ORDER BY e.created_at DESC, e.id DESC`)
    .all(userId)
    .map((r) => plain<EventRow>(r)!);
}

/** Events the user was invited to by phone number, or has responded to, excluding ones they host. */
export function listInvited(user: User): EventRow[] {
  return db()
    .prepare(
      `${EVENT_SELECT}
       WHERE e.host_id != ?1 AND (
         e.id IN (SELECT event_id FROM invites WHERE phone = ?2)
         OR e.id IN (SELECT event_id FROM responses WHERE user_id = ?1))
       ORDER BY e.created_at DESC, e.id DESC`,
    )
    .all(user.id, user.phone)
    .map((r) => plain<EventRow>(r)!);
}

export function confirmEvent(eventId: number, date: string, startMin: number) {
  return db().prepare(
    "UPDATE events SET status = 'confirmed', final_date = ?, final_start_min = ? WHERE id = ? AND status = 'open'",
  ).run(date, startMin, eventId).changes > 0;
}

type Invite = { guestName: string | null; phone: string; token: string; required: number; userId: number | null };

export function listInvitePhones(eventId: number): string[] {
  return db().prepare("SELECT phone FROM invites WHERE event_id = ? ORDER BY rowid")
    .all(eventId).map((row) => String(row.phone));
}

export function listInvites(eventId: number): Invite[] {
  return db().prepare(`
    SELECT i.phone, i.token, i.required, i.guest_name AS guestName, u.id AS userId
    FROM invites i LEFT JOIN users u ON u.phone = i.phone
    WHERE i.event_id = ? ORDER BY i.rowid
  `).all(eventId).map((r) => plain<Invite>(r)!);
}

export function inviteResponse(invite: Invite, responses: ResponseRow[]) {
  return responses.find((r) => r.ownerKey === `i:${invite.token}`)
    ?? responses.find((r) => r.phone === invite.phone);
}

export function eventIdentity(
  invites: Invite[], responses: ResponseRow[], user: User | null, ownerKey: string | null, token?: string,
) {
  const invite = token ? invites.find((i) => i.token === token) : invites.find((i) => i.phone === user?.phone);
  const response = invite ? inviteResponse(invite, responses) : responses.find((r) => r.ownerKey === ownerKey);
  return {
    invite,
    response,
    ownerKey: response?.ownerKey ?? (invite ? `i:${invite.token}` : ownerKey),
    userId: invite ? invite.userId : user?.id ?? null,
  };
}

export function updatePlanning(eventId: number, dateEnd: string, deadline: string | null, requiredPhones: string[], requiredResponses: number[]) {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const result = d.prepare(
      "UPDATE events SET date_end = max(date_end, ?), response_deadline = ? WHERE id = ? AND status = 'open'",
    ).run(dateEnd, deadline, eventId);
    if (result.changes) {
      d.prepare("UPDATE invites SET required = 0 WHERE event_id = ?").run(eventId);
      const setRequired = d.prepare("UPDATE invites SET required = 1 WHERE event_id = ? AND phone = ?");
      for (const phone of requiredPhones) setRequired.run(eventId, phone);
      d.prepare("UPDATE responses SET required = 0 WHERE event_id = ?").run(eventId);
      const setRequiredResponse = d.prepare("UPDATE responses SET required = 1 WHERE event_id = ? AND id = ?");
      for (const id of requiredResponses) setRequiredResponse.run(eventId, id);
    }
    d.exec("COMMIT");
  } catch (error) {
    d.exec("ROLLBACK");
    throw error;
  }
}

// ---- responses ----
function mapResponse(r: Row): ResponseRow {
  return {
    id: r.id,
    ownerKey: r.ownerKey,
    userId: r.userId,
    phone: r.phone,
    name: r.name,
    avail: JSON.parse(r.avail),
    hasAvailability: !!r.hasAvailability,
    required: !!r.required,
    rsvp: r.rsvp,
  };
}

const RESPONSE_SELECT = `
  SELECT r.id, r.owner_key AS ownerKey, r.user_id AS userId, u.phone AS phone, r.name, r.avail,
         r.has_availability AS hasAvailability, r.required, r.rsvp
  FROM responses r LEFT JOIN users u ON u.id = r.user_id`;

export function listResponses(eventId: number): ResponseRow[] {
  return db()
    .prepare(`${RESPONSE_SELECT} WHERE r.event_id = ? ORDER BY r.id`)
    .all(eventId)
    .map((r) => mapResponse(r as Row));
}

export function getResponse(eventId: number, ownerKey: string): ResponseRow | null {
  const r = db().prepare(`${RESPONSE_SELECT} WHERE r.event_id = ? AND r.owner_key = ?`).get(eventId, ownerKey);
  return r ? mapResponse(r as Row) : null;
}

export function saveResponse(input: {
  eventId: number;
  ownerKey: string;
  userId: number | null;
  name: string;
  avail: Avail;
}) {
  const result = db()
    .prepare(
      `INSERT INTO responses (event_id, owner_key, user_id, name, avail, has_availability)
       SELECT id, ?, ?, ?, ?, 1 FROM events
       WHERE id = ? AND status = 'open'
         AND (response_deadline IS NULL OR response_deadline >= date('now'))
       ON CONFLICT (event_id, owner_key) DO UPDATE SET
         name = excluded.name, avail = excluded.avail, has_availability = 1,
         updated_at = CURRENT_TIMESTAMP`,
    )
    .run(
      input.ownerKey, input.userId, input.name,
      JSON.stringify(input.avail), input.eventId,
    );
  return result.changes > 0;
}

export function saveRsvp(input: {
  eventId: number;
  ownerKey: string;
  userId: number | null;
  name: string;
  rsvp: "going" | "not_going";
}) {
  db()
    .prepare(
      `INSERT INTO responses (event_id, owner_key, user_id, name, rsvp) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (event_id, owner_key) DO UPDATE SET rsvp = excluded.rsvp`,
    )
    .run(input.eventId, input.ownerKey, input.userId, input.name, input.rsvp);
}
