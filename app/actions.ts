"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eventIdentity } from "@/lib/guests";
import { normalizePhone, parsePhones } from "@/lib/phone";
import { castVote, createPoll, deletePoll } from "@/lib/polls";
import { isValidStart, sanitizeAvail, scheduleKey } from "@/lib/schedule";
import { currentUser, viewer } from "@/lib/session";
import {
  addInvites, confirmEvent, createEvent, getEventByCode, listInvites, listResponses,
  removeInvite, removeResponse, saveResponse, saveRsvp, setInviteRequired, setResponseRequired, updateEvent,
} from "@/lib/store";

export type FormState = { error?: string } | null;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 14;
const MS_PER_DAY = 86_400_000;

function validDate(s: string): boolean {
  const t = Date.parse(`${s}T00:00:00Z`);
  return DATE_RE.test(s) && Number.isFinite(t) && new Date(t).toISOString().startsWith(s);
}

/** "HH:MM" -> minutes from midnight, or null. */
function parseTime(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && v <= 24 * 60 ? v : null;
}

/** The event with this code, if the signed-in user is its host. */
async function hostedEvent(code: string) {
  const [user, event] = [await currentUser(), getEventByCode(code)];
  return user && event?.hostId === user.id ? event : null;
}

// ---- events ----
async function saveEventForm(code: string | null, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) {
    if (code) return { error: "Sign in as the host to edit this event." };
    redirect("/login?next=/new");
  }
  const title = String(fd.get("title") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim();
  const durationMin = Number(fd.get("durHours") || 0) * 60 + Number(fd.get("durMinutes") || 0);
  const dateStart = String(fd.get("dateStart") ?? "");
  const dateEnd = String(fd.get("dateEnd") ?? "");
  const deadline = String(fd.get("deadline") ?? "");
  const dayStartMin = parseTime(String(fd.get("dayStart") ?? ""));
  const endTime = String(fd.get("dayEnd") ?? "");
  const dayEndMin = endTime === "00:00" ? 1440 : parseTime(endTime);

  if (!title) return { error: "Give your event a title." };
  if (title.length > 100) return { error: "Title is too long (100 characters max)." };
  if (description.length > 3000) return { error: "Keep the description within 3,000 characters." };
  if (!validDate(dateStart) || !validDate(dateEnd)) return { error: "Choose valid calendar dates." };
  const days = (Date.parse(dateEnd) - Date.parse(dateStart)) / MS_PER_DAY + 1;
  if (days < 1) return { error: "The last date must be on or after the first date." };
  if (days > MAX_DAYS) return { error: `Date window can be at most ${MAX_DAYS} days.` };
  if (deadline && (!validDate(deadline) || deadline > dateEnd)) {
    return { error: "Choose a response deadline on or before the last date." };
  }
  if (dayStartMin == null || dayEndMin == null || dayStartMin >= dayEndMin) {
    return { error: "Earliest start must be before latest end." };
  }
  if (!Number.isInteger(durationMin) || durationMin < 5) {
    return { error: "Enter how long the event will be (at least 5 minutes)." };
  }
  if (durationMin > dayEndMin - dayStartMin) return { error: "Duration is longer than the daily time window you chose." };

  const details = {
    hostId: user.id, title, description, durationMin, dateStart, dateEnd, dayStartMin, dayEndMin,
    responseDeadline: deadline || null,
  };
  if (code) {
    const error = updateEvent(code, String(fd.get("revision") ?? ""), details, String(fd.get("finalDate") ?? ""), parseTime(String(fd.get("finalStart") ?? "")));
    if (error) return { error };
    revalidatePath("/home");
  } else {
    code = createEvent(details);
  }
  revalidatePath(`/e/${code}`);
  redirect(`/e/${code}`);
}

export async function createEventAction(_prev: FormState, fd: FormData) {
  return saveEventForm(null, fd);
}

export async function editEventAction(code: string, _prev: FormState, fd: FormData) {
  return saveEventForm(code, fd);
}

export async function confirmAction(code: string, date: string, start: number) {
  const event = await hostedEvent(code);
  if (!event) return { error: "Only the host can confirm." };
  if (!isValidStart(event, date, start)) return { error: "That time isn't valid for this event." };
  if (!confirmEvent(event.id, date, start)) return { error: "This event is already confirmed." };
  revalidatePath(`/e/${code}`);
  revalidatePath("/home");
  return {};
}

// ---- guests ----
export async function addGuestsAction(code: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const event = await hostedEvent(code);
  if (!event) return { error: "Only the host can add guests." };
  const text = String(fd.get("phones") ?? "");
  if (text.split(/[\n,;]+/).some((part) => part.trim() && !normalizePhone(part))) {
    return { error: "Check the phone numbers. Separate several with commas." };
  }
  const phones = parsePhones(text);
  const guestName = String(fd.get("guestName") ?? "").trim().slice(0, 60);
  if (!phones.length) return { error: "Enter a phone number." };
  if (guestName && phones.length > 1) return { error: "Enter one phone number when adding a name." };
  addInvites(event.id, phones, guestName || undefined);
  revalidatePath(`/e/${code}`);
  return null;
}

/** A guest is either invited by phone number or joined through the shared link (a response). */
export type GuestRef = { phone: string } | { response: number };

export async function removeGuestAction(code: string, who: GuestRef) {
  const event = await hostedEvent(code);
  if (!event) return;
  if ("phone" in who) removeInvite(event.id, who.phone);
  else removeResponse(event.id, who.response);
  revalidatePath(`/e/${code}`);
}

export async function setRequiredAction(code: string, who: GuestRef, required: boolean) {
  const event = await hostedEvent(code);
  if (!event) return;
  if ("phone" in who) setInviteRequired(event.id, who.phone, required);
  else setResponseRequired(event.id, who.response, required);
  revalidatePath(`/e/${code}`);
}

// ---- responses ----
export async function saveResponseAction(input: {
  code: string; name: string; avail: unknown; schedule: string; invite?: string;
}): Promise<{ error?: string }> {
  const { user, ownerKey } = await viewer({ create: true });
  const event = getEventByCode(input.code);
  if (!event) return { error: "Event not found." };
  if (event.status === "confirmed") return { error: "This event is already confirmed." };
  const name = String(input.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "Enter your name." };
  if (input.schedule !== scheduleKey(event)) return { error: "The host changed the schedule. Reload and review your availability." };
  const avail = sanitizeAvail(input.avail, event);
  if (!Object.keys(avail).length) return { error: "Mark at least one time you're available." };

  const identity = eventIdentity(listInvites(event.id), listResponses(event.id), user, ownerKey, input.invite);
  if (input.invite && !identity.invite) return { error: "This personal invite link is invalid." };
  const saved = saveResponse({ eventId: event.id, ownerKey: identity.ownerKey!, userId: identity.userId, name, avail });
  if (!saved) return { error: "Availability responses are closed." };
  revalidatePath(`/e/${input.code}`);
  return {};
}

export async function rsvpAction(input: {
  code: string; rsvp: "going" | "not_going"; name?: string; schedule: string; invite?: string;
}): Promise<{ error?: string }> {
  const { user, ownerKey } = await viewer({ create: true });
  const event = getEventByCode(input.code);
  if (!event || event.status !== "confirmed") return { error: "RSVPs open once the event is confirmed." };
  if (input.schedule !== scheduleKey(event, event.finalDate, event.finalStartMin)) {
    return { error: "The event time changed. Reload before sending your RSVP." };
  }
  if (input.rsvp !== "going" && input.rsvp !== "not_going") return { error: "Invalid RSVP." };
  const identity = eventIdentity(listInvites(event.id), listResponses(event.id), user, ownerKey, input.invite);
  if (input.invite && !identity.invite) return { error: "This personal invite link is invalid." };
  const name = (identity.response?.name || input.name?.trim() || (!input.invite ? user?.name : "") || "").slice(0, 60);
  if (!name) return { error: "Enter your name." };
  saveRsvp({ eventId: event.id, ownerKey: identity.ownerKey!, userId: identity.userId, name, rsvp: input.rsvp });
  revalidatePath(`/e/${input.code}`);
  return {};
}

// ---- polls ----
export async function createPollAction(code: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const event = await hostedEvent(code);
  if (!event) return { error: "Only the host can add polls." };
  const error = createPoll(event.id, String(fd.get("question") ?? "").trim(), String(fd.get("options") ?? ""));
  if (error) return { error };
  revalidatePath(`/e/${code}`);
  return null;
}

export async function deletePollAction(code: string, pollId: number) {
  const event = await hostedEvent(code);
  if (!event) return;
  deletePoll(event.id, pollId);
  revalidatePath(`/e/${code}`);
}

export async function votePollAction(code: string, pollId: number, optionId: number): Promise<{ error?: string }> {
  const event = getEventByCode(code);
  if (!event) return { error: "Event not found." };
  const { ownerKey } = await viewer({ create: true });
  if (!castVote(event.id, pollId, optionId, ownerKey!)) {
    revalidatePath(`/e/${code}`);
    return { error: "This poll changed. Check the current choices." };
  }
  revalidatePath(`/e/${code}`);
  return {};
}
