import { expect, it, vi } from "vitest";
import { createPollAction, deletePollAction, votePollAction } from "../app/actions";
import { db } from "./db";
import { listPolls } from "./polls";
import { currentUser, viewer } from "./session";
import { createEvent, getEventByCode } from "./store";
import { useTestDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./session", () => ({ currentUser: vi.fn(), viewer: vi.fn() }));
useTestDb();

const host = { id: 1, name: "Host", phone: "123" };
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
};
const code = () => createEvent({ hostId: 1, title: "Dinner", description: "", durationMin: 30, dateStart: "2026-12-01",
  dateEnd: "2026-12-02", dayStartMin: 540, dayEndMin: 720, responseDeadline: null });

it("lets only the host create and delete polls", async () => {
  const c = code();
  for (const user of [null, { ...host, id: 2 }]) {
    vi.mocked(currentUser).mockResolvedValue(user);
    expect((await createPollAction(c, null, form({ question: "Q?", options: "A\nB" })))?.error).toMatch(/host/);
  }
});

it("validates polls, keeps one vote per guest, and deletes votes with the poll", async () => {
  const c = code();
  const { id } = getEventByCode(c)!;
  vi.mocked(currentUser).mockResolvedValue(host);
  const create = (question: string, options: string) => createPollAction(c, null, form({ question, options }));
  expect((await create("Dinner?", "Pizza"))?.error).toBeTruthy();
  expect((await create("Dinner?", "Pizza\npizza"))?.error).toBeTruthy();
  expect((await create("", "Pizza\nSushi"))?.error).toBeTruthy();
  expect(await create("Dinner?", "Pizza\nSushi")).toBeNull();
  expect(await create("When?", "Early\nLate")).toBeNull();
  const [poll, other] = listPolls(id, null);

  const guest = { user: null, ownerKey: "g:test" };
  vi.mocked(viewer).mockResolvedValue(guest);
  const vote = (pollId: number, optionId: number) => votePollAction(c, pollId, optionId);
  await vote(poll.id, poll.options[0].id);
  await vote(poll.id, poll.options[1].id); // changing a vote replaces it
  expect((await vote(poll.id, other.options[0].id)).error).toBeTruthy(); // option from another poll
  expect(listPolls(id, "g:test")[0]).toMatchObject({ total: 1, choice: poll.options[1].id, options: [{ votes: 0 }, { votes: 1 }] });
  expect(listPolls(id, null)[0].choice).toBeNull();

  await deletePollAction(c, poll.id);
  expect(listPolls(id, null).map((p) => p.id)).toEqual([other.id]);
  expect(db().prepare("SELECT * FROM poll_votes").all()).toEqual([]);
  expect(db().prepare("PRAGMA foreign_key_check").all()).toEqual([]);
});

it("never reuses ids, so a stale poll can't vote in its replacement", async () => {
  const c = code();
  const { id } = getEventByCode(c)!;
  vi.mocked(currentUser).mockResolvedValue(host);
  await createPollAction(c, null, form({ question: "Old?", options: "A\nB" }));
  const old = listPolls(id, null)[0];
  await deletePollAction(c, old.id);
  await createPollAction(c, null, form({ question: "New?", options: "C\nD" }));
  const fresh = listPolls(id, null)[0];
  expect(fresh.id).not.toBe(old.id);
  expect(fresh.options.map((o) => o.id)).not.toContain(old.options[0].id);

  // A vote from the old poll's open tab is rejected instead of landing on the new poll.
  vi.mocked(viewer).mockResolvedValue({ user: null, ownerKey: "g:late" });
  await votePollAction(c, old.id, old.options[0].id);
  expect(listPolls(id, "g:late")[0].choice).toBeNull();
  expect(listPolls(id, null)[0].total).toBe(0);
});
