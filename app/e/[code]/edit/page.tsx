import { notFound, redirect } from "next/navigation";
import Header from "@/components/Header";
import EventForm from "@/components/EventForm";
import { currentUser } from "@/lib/session";
import { editRevision, getEventByCode, listInvitePhones } from "@/lib/store";

export default async function EditEvent({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/e/${code}/edit`)}`);
  const event = getEventByCode(code);
  if (!event || event.hostId !== user.id) notFound();
  const phones = listInvitePhones(event.id);
  return (
    <>
      <Header />
      <main className="container" style={{ maxWidth: 640, display: "grid", gap: 20 }}>
        <h1 style={{ fontSize: 34 }}>Edit event</h1>
        <EventForm edit={{ event, phones, revision: editRevision(event, phones) }} />
      </main>
    </>
  );
}
