import { expect, it } from "vitest";
import { dateParts } from "./format";
import { buildGuests, eventIdentity } from "./guests";
import type { Invite, ResponseRow } from "./store";

const invite = (phone: string, extra: Partial<Invite> = {}): Invite =>
  ({ phone, token: `tok${phone.slice(-4)}`, guestName: null, required: false, userId: null, ...extra });
const response = (extra: Partial<ResponseRow>): ResponseRow =>
  ({ id: 1, ownerKey: "g:x", userId: null, phone: null, name: "Someone", avail: {}, hasAvailability: true, rsvp: null, required: false, ...extra });

const alex = invite("+15195550101", { guestName: "Alex" });
const sam = { id: 7, name: "Sam", phone: "+15195550101" };

it("identifies a guest by personal link, falling back to their own browser key", () => {
  const viaLink = eventIdentity([alex], [], null, "g:browser", alex.token);
  expect(viaLink).toMatchObject({ invite: alex, response: undefined, ownerKey: `i:${alex.token}`, userId: null });

  // A bad token never matches an invite, so nothing is attributed to anyone.
  expect(eventIdentity([alex], [], null, "g:browser", "wrong").invite).toBeUndefined();

  // A walk-in with no invite is just their browser key.
  const walkIn = response({ ownerKey: "g:browser", name: "Pat" });
  expect(eventIdentity([alex], [walkIn], null, "g:browser")).toMatchObject({ invite: undefined, response: walkIn, ownerKey: "g:browser" });
});

it("recognizes a signed-in user whose phone was invited, and keeps their earlier answer", () => {
  const earlier = response({ ownerKey: `i:${alex.token}`, name: "Alex" });
  const id = eventIdentity([alex], [earlier], sam, "u:7");
  expect(id.invite).toBe(alex);
  expect(id.response).toBe(earlier);
  expect(id.ownerKey).toBe(`i:${alex.token}`);

  // Invite known by phone alone: found via the account's own response too.
  const own = response({ ownerKey: "u:7", userId: 7, phone: sam.phone, name: "Sam" });
  expect(eventIdentity([alex], [own], sam, "u:7").response).toBe(own);
});

it("builds guest labels from response name, invite name, then formatted number", () => {
  const guests = buildGuests(
    [alex, invite("+15195550102"), invite("+15195550103", { guestName: "Kim" })],
    [response({ ownerKey: `i:${alex.token}`, name: "Alexandra" }), response({ id: 2, ownerKey: "g:y", phone: "+15195550103", name: "Kimberly", hasAvailability: false })],
  );
  expect(guests.map((g) => g.label)).toEqual(["Alexandra", "(519) 555-0102", "Kimberly"]);
  expect(guests.map((g) => g.responded)).toEqual([true, false, false]); // RSVP-only is not a response
});

it("tells apart guests that share a name, case-insensitively", () => {
  const labels = buildGuests([alex, invite("+15195550102", { guestName: "alex" })], []).map((g) => g.label);
  expect(labels).toEqual(["Alex (ending in 0101)", "alex (ending in 0102)"]);
});

it("formats the calendar tile from a date string", () => {
  expect(dateParts("2026-12-01")).toEqual({ month: "Dec", day: 1 });
  expect(dateParts("2026-01-31")).toEqual({ month: "Jan", day: 31 });
});
