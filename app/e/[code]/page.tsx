import Link from "next/link";
import { notFound } from "next/navigation";
import CardScroller from "@/components/CardScroller";
import ConfirmPicker from "@/components/ConfirmPicker";
import { EventPolls } from "@/components/EventPreferences";
import { listPolls } from "@/lib/polls";
import CopyButton from "@/components/CopyButton";
import Header from "@/components/Header";
import PlanningSettings from "@/components/PlanningSettings";
import ResponseForm from "@/components/ResponseForm";
import RsvpButtons from "@/components/RsvpButtons";
import AddInvitesForm from "@/components/AddInvitesForm";
import { formatPhone } from "@/lib/phone";
import { fmtDate, fmtDuration, fmtRange } from "@/lib/format";
import { rankOptions, scheduleKey } from "@/lib/schedule";
import { viewer } from "@/lib/session";
import { eventIdentity, getEventByCode, inviteResponse, listInvites, listResponses } from "@/lib/store";

export const metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function EventPage({
  params, searchParams,
}: {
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
  const confirmed = event.status === "confirmed" && event.finalDate && event.finalStartMin != null;
  const closed = event.responseDeadline && event.responseDeadline < new Date().toISOString().slice(0, 10);
  const withAvail = responses.filter((r) => r.hasAvailability);
  const path = `/e/${event.code}`;
  const trackedInvites = isHost ? invites.map((entry) => {
    const response = inviteResponse(entry, responses);
    return {
      phone: entry.phone,
      path: `${path}?invite=${entry.token}`,
      label: response?.name || entry.guestName || formatPhone(entry.phone),
      response,
      responded: response?.hasAvailability ?? false,
      required: Boolean(entry.required || response?.required),
    };
  }) : [];
  const invitedResponseIds = new Set(trackedInvites.map((entry) => entry.response?.id));
  const sharedGuests = isHost ? responses.filter((response) =>
    response.userId !== event.hostId && !invitedResponseIds.has(response.id)
  ) : [];
  const guests = [
    ...trackedInvites.map(({ phone, label, path, required, responded }) => ({
      id: `phone:${phone}`, phone, label, path, required, responded,
    })),
    ...sharedGuests.map((response) => ({
      id: `response:${response.id}`, phone: response.phone, label: response.name,
      required: response.required, responded: response.hasAvailability,
    })),
  ];
  const labelCounts = new Map<string, number>();
  for (const guest of guests) {
    const label = guest.label.toLowerCase();
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  const settingsGuests = guests.map(({ phone, ...guest }) => ({
    ...guest,
    label: phone && (labelCounts.get(guest.label.toLowerCase()) ?? 0) > 1
      ? `${guest.label} (ending in ${phone.slice(-4)})`
      : guest.label,
  }));
  const unanswered = settingsGuests.filter((guest) => !guest.responded);
  const requiredIds = new Set(trackedInvites.filter((entry) => entry.required).map((entry) => entry.response?.id));
  const options = isHost
    ? rankOptions(event, [
        ...withAvail.map((r) => ({
          id: String(r.id), name: r.name, avail: r.avail, required: r.required || requiredIds.has(r.id),
        })),
        ...unanswered.filter((entry) => entry.required).map((entry) => ({
          id: entry.id, name: entry.label, avail: {}, required: true, unanswered: true,
        })),
      ]).slice(0, 6)
    : [];
  const best = options[0];
  const needsFallback = withAvail.length > 0 &&
    (!best || best.requiredMissing.length > 0 || best.attendance * 2 < withAvail.length);

  return (
    <>
      <Header />
      <main className="container" style={{ display: "grid", gap: 24, maxWidth: 860 }}>
        {user && (
          <Link href="/home" className="btn back-link">← Back to dashboard</Link>
        )}
        <div style={{ display: "grid", gap: 6 }}>
          <span className={`badge ${confirmed ? "badge-free" : ""}`} style={{ justifySelf: "start" }}>
            {confirmed ? "Confirmed" : closed ? "Responses closed" : "Collecting responses"}
          </span>
          <h1 style={{ fontSize: 38 }}>{event.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Hosted by {isHost ? "you" : event.hostName} · {fmtDuration(event.durationMin)}
            {!confirmed && <> · {fmtDate(event.dateStart)}{event.dateStart !== event.dateEnd && ` – ${fmtDate(event.dateEnd)}`}</>}
          </p>
          {event.description && <p className="event-description">{event.description}</p>}
          {isHost && <Link className="btn" style={{ justifySelf: "start" }} href={`${path}/edit`}>Edit event</Link>}
        </div>

        {!confirmed && event.responseDeadline && (
          <p className="muted small">Availability deadline: {fmtDate(event.responseDeadline)} (end of day UTC)</p>
        )}

        {confirmed && (
          <section className="card confirmed">
            <h2 style={{ fontSize: 22 }}>It&apos;s happening</h2>
            <p style={{ fontSize: 22, margin: "6px 0 0", fontWeight: 600 }}>
              {fmtDate(event.finalDate!, true)}
            </p>
            <p style={{ fontSize: 18, margin: 0 }}>{fmtRange(event.finalStartMin!, event.finalStartMin! + event.durationMin)}</p>
            <a className="btn" href={`${path}/calendar`}>Add to calendar</a>
          </section>
        )}

        {confirmed && (
          <section className="card" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ fontSize: 22 }}>Are you going?</h2>
            <RsvpButtons schedule={scheduleKey(event, event.finalDate, event.finalStartMin)} code={code} invite={inviteToken} current={mine?.rsvp ?? null} needsName={!mine && (!user || Boolean(inviteToken))} />
          </section>
        )}

        {confirmed && isHost && (() => {
          const going = responses.filter((r) => r.rsvp === "going");
          const notGoing = responses.filter((r) => r.rsvp === "not_going");
          const noReply = responses.filter((r) => !r.rsvp);
          const pendingInvites = trackedInvites.filter((entry) => !entry.response);
          return (
            <section className="card" style={{ display: "grid", gap: 12 }}>
              <h2 style={{ fontSize: 22 }}>RSVP summary</h2>
              <div className="stats">
                <div><strong>{going.length}</strong><span className="muted">Going</span></div>
                <div><strong>{notGoing.length}</strong><span className="muted">Not going</span></div>
                <div><strong>{noReply.length + pendingInvites.length}</strong><span className="muted">No response</span></div>
              </div>
              <dl className="details">
                <dt>Going</dt><dd>{going.map((r) => r.name).join(", ") || "—"}</dd>
                <dt>Not going</dt><dd>{notGoing.map((r) => r.name).join(", ") || "—"}</dd>
                <dt>No response</dt>
                <dd>{[...noReply.map((r) => r.name), ...pendingInvites.map((entry) => entry.label)].join(", ") || "—"}</dd>
              </dl>
            </section>
          );
        })()}

        {!confirmed && !closed && (
          <ResponseForm
            isHost={isHost}
            key={`${scheduleKey(event)}:${inviteToken ?? ""}`}
            code={code}
            invite={inviteToken}
            dateStart={event.dateStart}
            dateEnd={event.dateEnd}
            dayStartMin={event.dayStartMin}
            dayEndMin={event.dayEndMin}
            durationMin={event.durationMin}
            defaultName={inviteToken ? "" : user?.name ?? ""}
            initial={mine?.hasAvailability ? { name: mine.name, avail: mine.avail } : null}
          />
        )}
        {!confirmed && !user && !inviteToken && (
          <p className="muted small">
            Have an account? <Link href={`/login?next=${encodeURIComponent(path)}`}>Sign in</Link> to keep this event on your home screen.
          </p>
        )}

        <EventPolls code={code} polls={listPolls(event.id, ownerKey)} isHost={isHost} />

        {isHost && (
          <>
            <section className="card" style={{ display: "grid", gap: 12 }}>
              <h2 style={{ fontSize: 22 }}>Invite people</h2>
              <div className="row" style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
                <a className="link-box" href={path}>{path}</a>
                <CopyButton path={path} label="Copy invite link" />
              </div>
              <p className="muted small" style={{ margin: 0 }}>Anyone with the link can respond — no account needed.</p>
              <AddInvitesForm code={code} />
              {confirmed && trackedInvites.map((entry) => (
                <div key={entry.phone} className="row" style={{ flexWrap: "wrap" }}>
                  <span className="small">{entry.label}</span>
                  <CopyButton path={entry.path} label="Copy personal link" />
                </div>
              ))}
            </section>

            {!confirmed && (
              <PlanningSettings
                code={code}
                title={event.title}
                dateEnd={event.dateEnd}
                deadline={event.responseDeadline}
                guests={settingsGuests}
              />
            )}

            <details open={!confirmed} className="card disclosure-card">
              <summary><h2>{confirmed ? "Availability results" : "Best times"}</h2></summary>
              <div className="card-stack">
                <p className="muted small" style={{ margin: 0 }}>
                  {withAvail.length} {withAvail.length === 1 ? "person has" : "people have"} responded. For the full {fmtDuration(event.durationMin)}, times rank by how many must-attend guests
                  are Free, then by Free plus Maybe replies. More Free replies break ties.{options.length > 4 && " Scroll for more times."}
                </p>
                {!confirmed && needsFallback && (
                  <p className="muted small">
                    {!best ? "No time fits the full event duration." : best.requiredMissing.length > 0
                      ? "No time has every must-attend guest marked Free. The closest options are below."
                      : "Even the closest option works for fewer than half the people who replied."}
                    {" "}<a href="#planning-settings">Extend the date window</a> and ask guests to update their availability.
                  </p>
                )}
                {withAvail.length === 0 ? (
                  <p className="muted">
                    {confirmed ? "No availability responses were submitted." : "Share the invite link to start collecting availability."}
                  </p>
                ) : (
                  options.length === 0 && confirmed ? (
                    <p className="muted">No availability overlaps for the full event duration.</p>
                  ) : options.length > 0 && <CardScroller label="Ranked time options">
                    {options.map((o) => {
                      const includesConfirmedTime = confirmed && o.date === event.finalDate &&
                        event.finalStartMin! >= o.start && event.finalStartMin! <= o.latestStart;
                      return (
                        <div key={`${o.date}-${o.start}`} className="option">
                          <div className="row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                            <div>
                              <strong>{fmtDate(o.date)} · {fmtRange(o.start, o.end)}</strong>
                              {includesConfirmedTime && <div className="small t-free">Includes the confirmed time</div>}
                              {o.latestStart > o.start && (
                                <div className="muted small">Same group works for any start up to {fmtRange(o.latestStart, o.latestStart + event.durationMin).split(" – ")[0]}</div>
                              )}
                            </div>
                            <span className="badge">{o.free.length} Free · {o.maybe.length} Maybe · {o.no.length} Busy · {unanswered.length} No response</span>
                          </div>
                          <div className="small" style={{ display: "grid", gap: 2 }}>
                            <span><b className="t-free">Free:</b> {o.free.map((p) => p.name).join(", ") || "—"}</span>
                            <span><b className="t-maybe">Maybe:</b> {o.maybe.map((p) => p.name).join(", ") || "—"}</span>
                            <span><b>Busy:</b> {o.no.map((p) => p.name).join(", ") || "—"}</span>
                            <span><b>No response:</b> {unanswered.map((entry) => entry.label).join(", ") || "—"}</span>
                            {o.requiredMissing.length > 0 && (
                              <span className="error"><b>Must-attend guests not marked Free:</b> {o.requiredMissing.map((p) => p.name).join(", ")}</span>
                            )}
                          </div>
                          {!confirmed && <ConfirmPicker code={code} date={o.date} start={o.start} latestStart={o.latestStart} dateLabel={fmtDate(o.date)} />}
                        </div>
                      );
                    })}
                  </CardScroller>
                )}
                {confirmed && options.length > 0 && (
                  <div><Link className="btn" href={`${path}/edit`}>Edit confirmed time</Link></div>
                )}
              </div>
            </details>

          </>
        )}
      </main>
    </>
  );
}
