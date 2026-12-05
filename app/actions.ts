"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parsePhones, normalizePhone } from "@/lib/phone";
import { currentUser, viewer } from "@/lib/session";
import { dateRange, isValidStart, sanitizeAvail, scheduleKey } from "@/lib/schedule";
import {
  addInvites,
  confirmEvent,
  createEvent,
  eventIdentity,
  getEventByCode,
  updateEvent,
  listInvites,
  listResponses,
  saveResponse,
  saveRsvp,
  updatePlanning,
} from "@/lib/store";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 14;
const MS_PER_DAY = 86_400_000;

function validDate(date: string): boolean {
  return DATE_RE.test(date) && dateRange(date, date)[0] === date;
}

function windowDays(start: string, end: string): number {
  return (Date.parse(end) - Date.parse(start)) / MS_PER_DAY + 1;
}

/** "HH:MM" -> minutes from midnight, or null. */
function parseTime(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && v <= 24 * 60 ? v : null;
}

export type FormState = { error?: string; saved?: true } | null;

async function saveEventForm(edit: { code: string; revision: string } | null, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) {
    if (edit) return { error: "Sign in as the host to edit this event." };
    redirect("/login?next=/new");
  }
  const title = String(fd.get("title") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim();
  if (description.length > 3000) return { error: "Keep the description within 3,000 characters." };
  const durationMin = Number(fd.get("durHours") || 0) * 60 + Number(fd.get("durMinutes") || 0);
  const dateStart = String(fd.get("dateStart") ?? "");
  const dateEnd = String(fd.get("dateEnd") ?? "");
  const dayStartMin = parseTime(String(fd.get("dayStart") ?? ""));
  const endTime = String(fd.get("dayEnd") ?? "");
  const dayEndMin = endTime === "00:00" ? 1440 : parseTime(endTime);

  if (!title) return { error: "Give your event a title." };
  if (title.length > 100) return { error: "Title is too long (100 characters max)." };
  if (!DATE_RE.test(dateStart) || !DATE_RE.test(dateEnd)) return { error: "Pick a date window." };
  const first = new Date(dateStart + "T00:00:00Z");
  const last = new Date(dateEnd + "T00:00:00Z");
  if (!Number.isFinite(+first) || !Number.isFinite(+last) ||
      !first.toISOString().startsWith(dateStart) || !last.toISOString().startsWith(dateEnd)) {
    return { error: "Choose valid calendar dates." };
  }
  const days = (+last - +first) / 86400000 + 1;
  if (days < 1) return { error: "The last date must be on or after the first date." };
  if (days > MAX_DAYS) return { error: `Date window can be at most ${MAX_DAYS} days.` };
  if (dayStartMin == null || dayEndMin == null || dayStartMin >= dayEndMin)
    return { error: "Earliest start must be before latest end." };
  if (!Number.isInteger(durationMin) || durationMin < 5)
    return { error: "Enter how long the event will be (at least 5 minutes)." };
  if (durationMin > dayEndMin - dayStartMin)
    return { error: "Duration is longer than the daily time window you chose." };

  const phones = String(fd.get("phones") ?? "");
  if (phones.split(/[\n,;]+/).some(part => part.trim() && !normalizePhone(part))) {
    return { error: "Check the invite list. Separate valid phone numbers with commas or new lines." };
  }
  const details = {
    hostId: user.id,
    title,
    description,
    durationMin,
    dateStart,
    dateEnd,
    dayStartMin,
    dayEndMin,
    invitePhones: parsePhones(phones),
  };
  let code;
  if (edit) {
    const error = updateEvent(edit.code, edit.revision, details,
      String(fd.get("finalDate") ?? ""), parseTime(String(fd.get("finalStart") ?? "")));
    if (error) return { error };
    code = edit.code;
    revalidatePath(`/e/${code}`);
    revalidatePath(`/e/${code}/edit`);
    revalidatePath("/home");
  } else {
    code = createEvent(details);
  }
  redirect(`/e/${code}`);
}

export async function createEventAction(_prev: FormState, fd: FormData) {
  return saveEventForm(null, fd);
}

export async function editEventAction(code: string, revision: string, _prev: FormState, fd: FormData) {
  return saveEventForm({ code, revision }, fd);
}

export async function addInvitesAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  const code = String(fd.get("code") ?? "");
  const event = getEventByCode(code);
  if (!user || !event || event.hostId !== user.id) return { error: "Only the host can add invites." };
  const phones = parsePhones(String(fd.get("phones") ?? ""));
  const guestName = String(fd.get("guestName") ?? "").trim().slice(0, 60);
  if (!phones.length) return { error: "Enter a valid phone number." };
  if (guestName && phones.length !== 1) return { error: "Enter one phone number when adding a guest name." };
  addInvites(event.id, phones, guestName || undefined);
  revalidatePath(`/e/${code}`);
  return null;
}

export async function updatePlanningAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await currentUser();
  const code = String(fd.get("code") ?? "");
  const event = getEventByCode(code);
  if (!user || !event || event.hostId !== user.id || event.status !== "open")
    return { error: "Only the host can update an open event." };

  const dateEnd = String(fd.get("dateEnd") ?? "");
  const deadline = String(fd.get("deadline") ?? "");
  if (!validDate(dateEnd) || dateEnd < event.dateEnd)
    return { error: "The last date must be on or after the current last date." };
  if (windowDays(event.dateStart, dateEnd) > MAX_DAYS)
    return { error: `The extended date window can cover at most ${MAX_DAYS} days.` };
  if (deadline && (!validDate(deadline) || deadline > dateEnd))
    return { error: "Choose a response deadline on or before the last event date." };
  const required = fd.getAll("required").map(String);
  const requiredPhones = required.filter((key) => key.startsWith("phone:")).map((key) => key.slice(6));
  const requiredResponses = required.filter((key) => /^response:\d+$/.test(key)).map((key) => Number(key.slice(9)));
  updatePlanning(event.id, dateEnd, deadline || null, requiredPhones, requiredResponses);
  revalidatePath(`/e/${code}`);
  return { saved: true };
}

export type ResponseInput = {
  code: string;
  name: string;
  avail: unknown;
  schedule: string;
  invite?: string;
};

export async function saveResponseAction(input: ResponseInput): Promise<{ error?: string; ok?: true }> {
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
  const saved = saveResponse({
    eventId: event.id,
    ownerKey: identity.ownerKey!,
    userId: identity.userId,
    name,
    avail,
  });
  if (!saved) return { error: "Availability responses are closed." };
  revalidatePath(`/e/${input.code}`);
  return { ok: true };
}

export async function confirmAction(input: { code: string; date: string; start: number }) {
  const user = await currentUser();
  const event = getEventByCode(input.code);
  if (!user || !event || event.hostId !== user.id) return { error: "Only the host can confirm." };
  if (!isValidStart(event, input.date, input.start)) return { error: "That time isn't valid for this event." };
  if (!confirmEvent(event.id, input.date, input.start)) return { error: "This event is already confirmed." };
  revalidatePath(`/e/${input.code}`);
  revalidatePath("/home");
  return { ok: true as const };
}

export async function rsvpAction(input: { code: string; rsvp: "going" | "not_going"; name?: string; schedule: string; invite?: string }) {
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
  return { ok: true as const };
}
