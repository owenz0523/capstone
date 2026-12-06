import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import BestTimes from "@/components/BestTimes";
import GuestsPanel from "@/components/GuestsPanel";
import Header from "@/components/Header";
import { Polls } from "@/components/Polls";
import ResponseForm from "@/components/ResponseForm";
import RsvpButtons from "@/components/RsvpButtons";
import { dateParts, fmtDate, fmtDuration, fmtRange } from "@/lib/format";
import { buildGuests, eventIdentity, walkIns } from "@/lib/guests";
import { listPolls } from "@/lib/polls";
import { rankOptions, scheduleKey } from "@/lib/schedule";
import { viewer } from "@/lib/session";
import { getEventByCode, listInvites, listResponses } from "@/lib/store";

export const metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

function guestStatus(confirmed: boolean, responded: boolean, rsvp: "going" | "not_going" | null | undefined) {
  if (!confirmed) return responded ? "Responded" : "No response yet";
  return rsvp === "going" ? "Going" : rsvp === "not_going" ? "Not going" : "No RSVP yet";
}

export default async function EventPage({ params, searchParams }: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ invite?: string | string[] }>;
}) {
  const { code } = await params;
  const { invite } = await searchParams;
  const event = getEventByCode(code);
  if (!event) notFound();

  const { user, ownerKey } = await viewer();
  const isHost = user?.id === event.hostId;
  const responses = listResponses(event.id);
  const invites = listInvites(event.id);
  const inviteToken = typeof invite === "string" ? invite : undefined;
  const identity = eventIdentity(invites, responses, user, ownerKey, inviteToken);
  if (invite !== undefined && (!inviteToken || !identity.invite)) notFound();
  const mine = identity.response;

  const path = `/e/${event.code}`;
  const shareLabel = `${(await headers()).get("x-forwarded-host") ?? (await headers()).get("host")}${path}`;
  const confirmed = event.status === "confirmed" && event.finalDate !== null && event.finalStartMin !== null;
  const closed = !!event.responseDeadline && event.responseDeadline < new Date().toISOString().slice(0, 10);
  const withAvail = responses.filter((r) => r.hasAvailability);
  const { dateStart, dateEnd, dayStartMin, dayEndMin, durationMin } = event;

  // Host-only: who was invited, who hasn't replied, and the ranked times.
  const guests = isHost ? buildGuests(invites, responses) : [];
  const unanswered = guests.filter((g) => !g.responded);
  const joined = isHost ? walkIns(guests, responses, event.hostId) : [];
  const mustAttendIds = new Set([
    ...guests.filter((g) => g.required).map((g) => g.response?.id),
    ...joined.filter((r) => r.required).map((r) => r.id),
  ]);
  const options = isHost
    ? rankOptions(event, [
        ...withAvail.map((r) => ({ id: String(r.id), name: r.name, avail: r.avail, required: mustAttendIds.has(r.id) })),
        ...unanswered.filter((g) => g.required).map((g) => ({
          id: `phone:${g.phone}`, name: g.label, avail: {}, required: true, unanswered: true,
        })),
      ]).slice(0, 6)
    : [];

  const rsvps = {
    going: responses.filter((r) => r.rsvp === "going").map((r) => r.name),
    notGoing: responses.filter((r) => r.rsvp === "not_going").map((r) => r.name),
    waiting: [
      ...responses.filter((r) => !r.rsvp).map((r) => r.name),
      ...guests.filter((g) => !g.response).map((g) => g.label),
    ],
  };

  return (
    <>
      <Header />
      <main className="container page page-event">
        <div className="stack-sm">
          <span className={`badge badge-dot ${confirmed ? "badge-free" : closed ? "" : "badge-maybe"}`} style={{ justifySelf: "start" }}>
            {confirmed ? "Confirmed" : closed ? "Responses closed" : "Collecting responses"}
          </span>
          <h1>{event.title}</h1>
          <p className="meta">
            <span>Hosted by {isHost ? "you" : event.hostName}</span>
            <span>{fmtDuration(event.durationMin)}</span>
            {!confirmed && <span>{fmtDate(event.dateStart)}{event.dateStart !== event.dateEnd && ` – ${fmtDate(event.dateEnd)}`}</span>}
            {!confirmed && event.responseDeadline && <span className="maybe">Reply by {fmtDate(event.responseDeadline)} (UTC)</span>}
          </p>
          {event.description && <p className="pre-wrap" style={{ marginTop: 4 }}>{event.description}</p>}
          {isHost && <div style={{ marginTop: 4 }}><Link className="btn btn-sm" href={`${path}/edit`}>Edit event</Link></div>}
        </div>

        {confirmed && (
          <>
            <section className="card card-confirmed confirmed-hero">
              <div className="date-tile" aria-hidden="true">
                <span>{dateParts(event.finalDate!).month}</span>
                <strong>{dateParts(event.finalDate!).day}</strong>
              </div>
              <div className="grow stack-sm" style={{ gap: 2 }}>
                <span className="eyebrow free">It&apos;s happening</span>
                <p className="when">{fmtDate(event.finalDate!, true)}</p>
                <p className="muted">{fmtRange(event.finalStartMin!, event.finalStartMin! + event.durationMin)}</p>
              </div>
              <a className="btn btn-primary" href={`${path}/calendar`}>Add to calendar</a>
            </section>

            <section className="card stack">
              <h2>Are you going?</h2>
              <RsvpButtons
                code={code}
                invite={inviteToken}
                schedule={scheduleKey(event, event.finalDate, event.finalStartMin)}
                current={mine?.rsvp ?? null}
                needsName={!mine && (!user || Boolean(inviteToken))}
              />
            </section>

            {isHost && (
              <section className="card stack">
                <h2>RSVP summary</h2>
                <div className="rsvp-cols">
                  {([["Going", rsvps.going, "free"], ["Not going", rsvps.notGoing, ""], ["No response", rsvps.waiting, ""]] as const).map(
                    ([label, names, tone]) => (
                      <div key={label}>
                        <strong className={tone}>{names.length}</strong>
                        <span className="muted small">{label}</span>
                        <p className="small">{names.join(", ") || "—"}</p>
                      </div>
                    ),
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {isHost && (
          <GuestsPanel
            code={code}
            shareLabel={shareLabel}
            title={event.title}
            deadline={event.responseDeadline}
            confirmed={confirmed}
            guests={[
              ...guests.map((g) => {
                const rsvp = g.response?.rsvp;
                const responded = confirmed ? Boolean(rsvp) : g.responded;
                return {
                  who: { phone: g.phone }, label: g.label, path: `${path}?invite=${g.token}`, required: g.required, responded,
                  status: guestStatus(confirmed, responded, rsvp),
                };
              }),
              ...joined.map((r) => {
                const responded = confirmed ? Boolean(r.rsvp) : r.hasAvailability;
                return {
                  who: { response: r.id }, label: r.name, path: null, required: r.required, responded,
                  status: guestStatus(confirmed, responded, r.rsvp),
                };
              }),
            ]}
          />
        )}

        {isHost && (
          <BestTimes
            event={event}
            options={options}
            responded={withAvail.length}
            unanswered={unanswered.map((g) => g.label)}
            confirmed={confirmed}
          />
        )}

        {!confirmed && !closed && (
          <ResponseForm
            key={`${scheduleKey(event)}:${inviteToken ?? ""}`}
            code={code}
            config={{ dateStart, dateEnd, dayStartMin, dayEndMin, durationMin }}
            invite={inviteToken}
            isHost={isHost}
            defaultName={inviteToken ? "" : user?.name ?? ""}
            initial={mine?.hasAvailability ? { name: mine.name, avail: mine.avail } : null}
          />
        )}
        {!confirmed && !closed && !user && !inviteToken && (
          <p className="muted small">
            Have an account? <Link href={`/login?next=${encodeURIComponent(path)}`}>Sign in</Link> to save this event to your dashboard.
          </p>
        )}

        <Polls code={code} polls={listPolls(event.id, ownerKey)} isHost={isHost} />
      </main>
    </>
  );
}
