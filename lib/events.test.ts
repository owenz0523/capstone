import { DatabaseSync } from "node:sqlite";
import { expect, it, vi } from "vitest";
import { removeGuestAction, setRequiredAction, addGuestsAction } from "../app/actions";
import { buildGuests, eventIdentity } from "./guests";
import { db } from "./db";
import { rankOptions } from "./schedule";
import { currentUser } from "./session";
import {
  addInvites, confirmEvent, createEvent, getEventByCode, listHosted, listInvited, listInvites, listResponses, saveResponse, saveRsvp, updateEvent,
} from "./store";
import { reopen, useTestDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./session", () => ({ currentUser: vi.fn(), viewer: vi.fn() }));
useTestDb();

const host = { id: 1, name: "Host", phone: "123" };
const base = { hostId: 1, title: "Dinner", description: "", durationMin: 30, dateStart: "2026-12-01", dateEnd: "2026-12-02",
  dayStartMin: 540, dayEndMin: 720, responseDeadline: null };
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
};

it("refuses an old database instead of misreading it", () => {
  db().exec("PRAGMA user_version = 0");
  reopen();
  expect(() => db()).toThrow(/Delete ketchup.db/);
  // The failed open closed the file; restore the version so later tests can reopen it.
  const d = new DatabaseSync(process.env.DATABASE_PATH!);
  d.exec("PRAGMA user_version = 1");
  d.close();
});

it("edits an event, keeping guest availability and clearing RSVPs only when the confirmed time moves", () => {
  const code = createEvent(base);
  const event = getEventByCode(code)!;
  const guest = { eventId: event.id, ownerKey: "g:regular", userId: null, name: "Guest" };
  saveResponse({ ...guest, avail: { "2026-12-01": { all: "free" } } });
  confirmEvent(event.id, "2026-12-01", 540);
  saveRsvp({ ...guest, rsvp: "going" });

  const edited = { ...base, title: "Lunch", dayStartMin: 480 };
  expect(updateEvent(code, { ...edited, hostId: 2 }, "2026-12-01", 540)).toMatch(/host/);
  expect(updateEvent(code, edited, "2026-12-03", 540)).toMatch(/confirmed time/);
  expect(updateEvent(code, edited, "2026-12-01", 540)).toBeNull();
  const response = () => listResponses(event.id).find((r) => r.ownerKey === guest.ownerKey);
  // "All day" from the old 9am start must not silently stretch to the new 8am start.
  expect(response()).toMatchObject({ rsvp: "going", avail: { "2026-12-01": { ranges: [{ start: 540, end: 720 }] } } });
  expect(updateEvent(code, edited, "2026-12-01", 600)).toBeNull();
  expect(response()?.rsvp).toBeNull();
});

it("stops accepting availability after the deadline or confirmation", () => {
  const guest = (id: number) => ({ eventId: id, ownerKey: "g:late", userId: null, name: "Late", avail: {} });
  const expired = getEventByCode(createEvent({ ...base, responseDeadline: "2000-01-01" }))!;
  expect(saveResponse(guest(expired.id))).toBe(false);
  const open = getEventByCode(createEvent({ ...base, responseDeadline: "2999-01-01" }))!;
  expect(saveResponse(guest(open.id))).toBe(true);
  confirmEvent(open.id, "2026-12-01", 540);
  expect(saveResponse(guest(open.id))).toBe(false);
});

it("lets the host manage guests, and only the host", async () => {
  const code = createEvent(base);
  const event = getEventByCode(code)!;
  vi.mocked(currentUser).mockResolvedValue({ ...host, id: 2 });
  expect((await addGuestsAction(code, null, form({ phones: "5195550101" })))?.error).toMatch(/host/);

  vi.mocked(currentUser).mockResolvedValue(host);
  expect((await addGuestsAction(code, null, form({ phones: "nope" })))?.error).toMatch(/phone/);
  expect((await addGuestsAction(code, null, form({ phones: "5195550101, 5195550102", guestName: "Alex" })))?.error).toMatch(/one phone/);
  expect(await addGuestsAction(code, null, form({ phones: "5195550101", guestName: "Alex" }))).toBeNull();
  // Re-adding the same number keeps the existing personal link.
  const [{ token }] = listInvites(event.id);
  addInvites(event.id, ["+15195550101"]);
  expect(listInvites(event.id)[0]).toMatchObject({ guestName: "Alex", token, required: false });

  await setRequiredAction(code, "+15195550101", true);
  expect(listInvites(event.id)[0].required).toBe(true);
  await removeGuestAction(code, "+15195550101");
  expect(listInvites(event.id)).toEqual([]);
});

it("matches responses to invites and ranks must-attend guests first", () => {
  const code = createEvent({ ...base, dayEndMin: 600 });
  const event = getEventByCode(code)!;
  addInvites(event.id, ["+15195550101"], "Alex");
  addInvites(event.id, ["+15195550102"], "Alex");
  const [alex1] = listInvites(event.id);

  // A personal link stores its answer under the invite, and a later visit finds it again.
  const identity = eventIdentity(listInvites(event.id), [], null, "g:browser", alex1.token);
  saveResponse({ eventId: event.id, ownerKey: identity.ownerKey!, userId: null, name: "Alex", avail: { "2026-12-01": { all: "maybe" }, "2026-12-02": { all: "free" } } });
  expect(eventIdentity(listInvites(event.id), listResponses(event.id), null, "g:other", alex1.token).response?.name).toBe("Alex");

  const guests = buildGuests(listInvites(event.id), listResponses(event.id));
  expect(guests.map((g) => [g.label, g.responded])).toEqual([["Alex (ending in 0101)", true], ["Alex (ending in 0102)", false]]);

  saveResponse({ eventId: event.id, ownerKey: "g:two", userId: null, name: "Jo", avail: { "2026-12-01": { all: "free" } } });
  const [alex, jo] = listResponses(event.id);
  const rank = (required: number) => rankOptions(event, [alex, jo].map((r) => ({
    id: String(r.id), name: r.name, avail: r.avail, required: r.id === required,
  })))[0].date;
  expect(rank(alex.id)).toBe("2026-12-02");
  expect(rank(jo.id)).toBe("2026-12-01");
});

it("lists hosted and invited events, and counts only real availability responses", () => {
  const db_ = db();
  db_.prepare("INSERT INTO users (id, name, phone, password_hash) VALUES (50, 'Guest', '+15195550150', 'x')").run();
  const guest = { id: 50, name: "Guest", phone: "+15195550150" };
  const invitedCode = createEvent({ ...base, title: "Invited" });
  const respondedCode = createEvent({ ...base, title: "Responded" });
  createEvent({ ...base, title: "Unrelated" });
  addInvites(getEventByCode(invitedCode)!.id, [guest.phone]);
  const responded = getEventByCode(respondedCode)!;
  saveResponse({ eventId: responded.id, ownerKey: "u:50", userId: 50, name: "Guest", avail: { "2026-12-01": { all: "free" } } });

  expect(listInvited(guest).map((e) => e.title).sort()).toEqual(["Invited", "Responded"]);
  // The host never sees their own events as "invited", even after responding to them.
  saveResponse({ eventId: responded.id, ownerKey: "u:1", userId: 1, name: "Host", avail: { "2026-12-01": { all: "free" } } });
  expect(listInvited(host).map((e) => e.title)).not.toContain("Responded");
  expect(listHosted(1).map((e) => e.title)).toEqual(expect.arrayContaining(["Invited", "Responded", "Unrelated"]));

  // An RSVP without availability does not count as a response.
  saveRsvp({ eventId: responded.id, ownerKey: "g:rsvp", userId: null, name: "Rsvp", rsvp: "going" });
  expect(getEventByCode(respondedCode)!.responseCount).toBe(2);
});

it("keeps availability and RSVP together on one row, whichever comes first", () => {
  const event = getEventByCode(createEvent(base))!;
  const who = { eventId: event.id, ownerKey: "g:both", userId: null, name: "Both" };
  saveRsvp({ ...who, rsvp: "going" });
  saveResponse({ ...who, avail: { "2026-12-01": { all: "free" } } });
  expect(listResponses(event.id)).toHaveLength(1);
  expect(listResponses(event.id)[0]).toMatchObject({ rsvp: "going", hasAvailability: true });

  saveResponse({ ...who, avail: { "2026-12-02": { all: "maybe" } } });
  saveRsvp({ ...who, rsvp: "not_going" });
  const [row] = listResponses(event.id);
  expect(row).toMatchObject({ rsvp: "not_going", hasAvailability: true, avail: { "2026-12-02": { all: "maybe" } } });
});
