"use server";

import { revalidatePath } from "next/cache";
import { currentUser, viewer } from "@/lib/session";
import { getEventByCode } from "@/lib/store";
import { castVote, managePoll } from "@/lib/polls";

export type Feedback = { error?: string; message?: string };

export async function hostPreferences(code: string, fd: FormData): Promise<Feedback> {
  const event = getEventByCode(code);
  const user = await currentUser();
  if (!event || !user || user.id !== event.hostId) return { error: "Only the event host can make this change." };
  const result = managePoll(event.id, fd);
  if (!("error" in result)) revalidatePath(`/e/${code}`);
  return result;
}

export async function votePreference(code: string, fd: FormData): Promise<Feedback> {
  const event = getEventByCode(code);
  if (!event) return { error: "Event not found." };
  const optionId = Number(fd.get("optionId"));
  if (!Number.isSafeInteger(optionId) || optionId < 1) return { error: "Choose an option first." };
  const { ownerKey } = await viewer({ create: true });
  if (!castVote(event.id, Number(fd.get("pollId")), optionId, ownerKey!)) {
    revalidatePath(`/e/${code}`);
    return { error: "This poll changed or closed. Check the current choices." };
  }
  revalidatePath(`/e/${code}`);
  return { message: "Vote saved." };
}
