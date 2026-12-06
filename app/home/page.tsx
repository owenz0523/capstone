import Link from "next/link";
import { redirect } from "next/navigation";
import EventList, { type EventSummary } from "@/components/EventList";
import Header from "@/components/Header";
import { fmtDate, fmtRange } from "@/lib/format";
import { currentUser } from "@/lib/session";
import { listHosted, listInvited, type EventRow } from "@/lib/store";

function summarize(e: EventRow, viewerId: number): EventSummary {
  const confirmed = e.status === "confirmed" && e.finalDate !== null && e.finalStartMin !== null;
  return {
    code: e.code,
    title: e.title,
    hostName: e.hostName,
    isHost: e.hostId === viewerId,
    confirmed,
    when: confirmed
      ? `${fmtDate(e.finalDate!)} · ${fmtRange(e.finalStartMin!, e.finalStartMin! + e.durationMin)}`
      : e.dateStart === e.dateEnd
        ? fmtDate(e.dateStart)
        : `${fmtDate(e.dateStart)} – ${fmtDate(e.dateEnd)}`,
    responses: e.responseCount,
  };
}

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/home");
  const hosted = listHosted(user.id).map((e) => summarize(e, user.id));
  const invited = listInvited(user).map((e) => summarize(e, user.id));

  return (
    <>
      <Header />
      <main className="container page" style={{ gap: 36 }}>
        <div className="between">
          <h1>Hi, {user.name}</h1>
          <Link href="/new" className="btn btn-primary">+ Create event</Link>
        </div>
        <section className="stack">
          <h2>Events you created<span className="count">{hosted.length}</span></h2>
          <EventList events={hosted} empty="You haven't created any events yet." />
        </section>
        <section className="stack">
          <h2>You&apos;re invited to<span className="count">{invited.length}</span></h2>
          <EventList events={invited} empty="No invitations yet. Open an invite link to respond to an event." />
        </section>
      </main>
    </>
  );
}
