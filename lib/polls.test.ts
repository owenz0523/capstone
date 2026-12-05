import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { db } from "./db";
import { addInvites, listInvites, confirmEvent, editRevision, listInvitePhones, updateEvent, createEvent, getEventByCode, saveResponse, saveRsvp, listResponses } from "./store";
import { rankOptions } from "./schedule";
import { listPolls } from "./polls";
import { currentUser, viewer } from "./session";
import { updatePlanningAction } from "../app/actions";
import { hostPreferences, votePreference } from "../app/preference-actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./session", () => ({ currentUser: vi.fn(), viewer: vi.fn() }));
const host = { id: 1, name: "Host", phone: "123" };
const dir = mkdtempSync(join(tmpdir(), "ketchup-polls-"));
const connection = globalThis as typeof globalThis & { __ketchupDb?: ReturnType<typeof db> };
function reopen() {
  connection.__ketchupDb?.close();
  delete connection.__ketchupDb;
}
function form(fields: Record<string, string | number>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, String(value));
  return fd;
}
let code: string;
let id: number;
beforeAll(() => {
  vi.stubEnv("DATABASE_PATH", join(dir, "test.db"));
  db().prepare("INSERT INTO users (id, name, phone) VALUES (1, 'Host', '123')").run();
  code = createEvent({ hostId: 1, title: "Dinner", description: "Meet outside", durationMin: 30,
    dateStart: "2026-12-01", dateEnd: "2026-12-02", dayStartMin: 540, dayEndMin: 720, invitePhones: ["123"] });
  id = getEventByCode(code)!.id;
});
afterAll(() => {
  reopen();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

it("upgrades an existing event and preserves availability, invites and RSVPs across repeated starts", () => {
  expect(getEventByCode(code)?.description).toBe("Meet outside");
  db().exec("ALTER TABLE events DROP COLUMN description");
  const guest = { eventId: id, ownerKey: "g:old", userId: null, name: "Guest" };
  saveResponse({ ...guest, avail: {} });
  saveRsvp({ ...guest, rsvp: "going" });
  reopen();
  expect(getEventByCode(code)?.description).toBe("");
  reopen();
  expect(listResponses(id)[0]).toMatchObject({ rsvp: "going", hasAvailability: true });
  expect(db().prepare("SELECT phone FROM invites").get()?.phone).toBe("123");
});

it("edits the same event and invites, protecting guest availability and confirmed RSVPs", () => {
  const details = { hostId: host.id, title: "Lunch", description: "Bring snacks\nMeet outside", durationMin: 30,
    dateStart: "2026-12-01", dateEnd: "2026-12-02", dayStartMin: 480, dayEndMin: 720, invitePhones: ["456"] };
  const getRevision = () => editRevision(getEventByCode(code)!, listInvitePhones(id));
  const guest = { eventId: id, ownerKey: "g:regular", userId: null, name: "Guest" };
  saveResponse({ ...guest, avail: { "2026-12-01": { all: "free" } } });
  confirmEvent(id, "2026-12-01", 540);
  saveRsvp({ ...guest, rsvp: "going" });
  const revision = getRevision();
  expect(updateEvent(code, revision, { ...details, hostId: 2 }, "2026-12-01", 540)).toMatch(/host/);
  expect(updateEvent(code, revision, details, "2026-12-03", 540)).toMatch(/confirmed time/);
  expect(updateEvent(code, revision, details, "2026-12-01", 540)).toBeNull();
  expect(listInvitePhones(id)).toEqual(["456"]);
  expect(getEventByCode(code)).toMatchObject({ title: "Lunch", description: details.description, id, code });
  const response = () => listResponses(id).find(r => r.ownerKey === guest.ownerKey);
  expect(response()).toMatchObject({ rsvp: "going", avail: { "2026-12-01": { ranges: [{ start: 540, end: 720 }] } } });
  expect(updateEvent(code, revision, details, "2026-12-01", 600)).toMatch(/Reload/);
  expect(updateEvent(code, getRevision(), details, "2026-12-01", 600)).toBeNull();
  expect(response()?.rsvp).toBeNull();
});

it("restricts poll management to the host", async () => {
  for (const user of [null, { ...host, id: 2 }]) {
    vi.mocked(currentUser).mockResolvedValue(user);
    expect((await hostPreferences(code, form({ intent: "create" }))).error).toMatch(/host/);
  }
});

it("validates polls, replaces one guest vote, and protects results during edits and closure", async () => {
  vi.mocked(currentUser).mockResolvedValue(host);
  const change = (fields: Record<string, string | number>) => hostPreferences(code, form(fields));
  const create = (options: string) => change({ intent: "create", question: "Dinner?", options });
  expect((await create("Pizza")).error).toBeTruthy();
  expect((await create("Pizza\npizza")).error).toBeTruthy();
  await create("Pizza\nSushi");
  await create("Early\nLate");
  const [poll, other] = listPolls(id, null);
  const guest = { user: null, ownerKey: "g:test" };
  vi.mocked(viewer).mockResolvedValue(guest);
  const vote = (optionId: number) => votePreference(code, form({ pollId: poll.id, optionId }));
  await vote(poll.options[0].id);
  await vote(poll.options[1].id);
  await vote(poll.options[1].id);
  expect((await vote(other.options[0].id)).error).toBeTruthy();
  expect(listPolls(id, guest.ownerKey)[0]).toMatchObject({
    total: 1, choice: poll.options[1].id, options: [{ votes: 0 }, { votes: 1 }],
  });
  vi.mocked(viewer).mockResolvedValue({ user: host, ownerKey: "u:1" });
  await vote(poll.options[0].id);
  const edit = { intent: "edit", pollId: poll.id, question: "Lunch?", options: "Wraps\nSoup" };
  expect((await change(edit)).error).toMatch(/votes/);
  expect(listPolls(id, null)[0].total).toBe(2);
  await change({ ...edit, resetVotes: "on" });
  expect((await vote(poll.options[0].id)).error).toBeTruthy();
  const updated = listPolls(id, null)[0];
  expect(updated.total).toBe(0);
  await vote(updated.options[0].id);
  await change({ intent: "close", pollId: poll.id });
  expect((await vote(updated.options[1].id)).error).toBeTruthy();
  reopen();
  expect(listPolls(id, "u:1")[0]).toMatchObject({ closed: true, total: 1, choice: updated.options[0].id });
  await change({ intent: "delete", pollId: poll.id, confirmDelete: "on" });
  expect(listPolls(id, null).map(p => p.id)).toEqual([other.id]);
  expect(db().prepare("SELECT * FROM poll_votes").all()).toEqual([]);
  expect(db().prepare("PRAGMA foreign_key_check").all()).toEqual([]);
});

it("keeps a personal invite label and replaces the must-attend guest on a second save", async () => {
  vi.mocked(currentUser).mockResolvedValue(host);
  const dateStart = "2099-06-01";
  const dateEnd = "2099-06-02";
  const code = createEvent({ hostId: host.id, title: "Game night", durationMin: 30,
    dateStart, dateEnd, dayStartMin: 540, dayEndMin: 600, invitePhones: [] });
  const event = getEventByCode(code)!;
  addInvites(event.id, ["+15195550101"], "Alex");
  const [invite] = listInvites(event.id);
  addInvites(event.id, [invite.phone]);
  expect(listInvites(event.id)[0]).toMatchObject({ guestName: "Alex", token: invite.token });

  saveResponse({ eventId: event.id, ownerKey: "g:one", userId: null, name: "Sam",
    avail: { [dateStart]: { all: "maybe" }, [dateEnd]: { all: "free" } } });
  saveResponse({ eventId: event.id, ownerKey: "g:two", userId: null, name: "Jo",
    avail: { [dateStart]: { all: "free" } } });
  const [sam, jo] = listResponses(event.id);
  const save = (guestId: number) => updatePlanningAction(null, form({ code, dateEnd, required: `response:${guestId}` }));
  expect(await save(sam.id)).toEqual({ saved: true });
  const rank = () => rankOptions(event, listResponses(event.id).map((response) => ({
    id: String(response.id), name: response.name, avail: response.avail, required: response.required,
  })));
  expect(rank()[0].date).toBe(dateEnd);

  expect(await save(jo.id)).toEqual({ saved: true });
  expect(listResponses(event.id).filter((response) => response.required).map((response) => response.id)).toEqual([jo.id]);
  expect(rank()[0].date).toBe(dateStart);
});
