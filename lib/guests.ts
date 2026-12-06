import { formatPhone } from "./phone";
import type { Invite, ResponseRow, User } from "./store";

/** The response an invite has produced: via its personal link, or from the invitee's own account. */
export function inviteResponse(invite: Invite, responses: ResponseRow[]) {
  return responses.find((r) => r.ownerKey === `i:${invite.token}`)
    ?? responses.find((r) => r.phone === invite.phone);
}

/**
 * Work out who is acting on an event: a personal-link token, a signed-in user whose phone was
 * invited, or just the browser's own key. Answers are always stored under one stable ownerKey.
 */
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

export type Guest = {
  phone: string;
  token: string;
  label: string;
  required: boolean;
  responded: boolean;
  response: ResponseRow | undefined;
};

/** Invited people with their response status. Duplicate names get the end of their number. */
export function buildGuests(invites: Invite[], responses: ResponseRow[]): Guest[] {
  const guests = invites.map((invite) => {
    const response = inviteResponse(invite, responses);
    return {
      phone: invite.phone,
      token: invite.token,
      label: response?.name || invite.guestName || formatPhone(invite.phone),
      required: invite.required,
      responded: response?.hasAvailability ?? false,
      response,
    };
  });
  const seen = new Map<string, number>();
  for (const { label } of guests) seen.set(label.toLowerCase(), (seen.get(label.toLowerCase()) ?? 0) + 1);
  return guests.map((guest) =>
    (seen.get(guest.label.toLowerCase()) ?? 0) > 1
      ? { ...guest, label: `${guest.label} (ending in ${guest.phone.slice(-4)})` }
      : guest);
}

/** People who joined through the shared link: everyone with a reply who wasn't invited, except the host. */
export function walkIns(guests: Guest[], responses: ResponseRow[], hostId: number): ResponseRow[] {
  const invited = new Set(guests.map((g) => g.response?.id));
  return responses.filter((r) => r.userId !== hostId && !invited.has(r.id));
}
