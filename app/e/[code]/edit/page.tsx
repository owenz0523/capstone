import { notFound, redirect } from "next/navigation";
import EventForm from "@/components/EventForm";
import Header from "@/components/Header";
import { currentUser } from "@/lib/session";
import { editRevision, getEventByCode } from "@/lib/store";

export default async function EditEvent({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/e/${code}/edit`)}`);
  const event = getEventByCode(code);
  if (!event || event.hostId !== user.id) notFound();
  return (
    <>
      <Header />
      <main className="container page page-narrow">
        <h1>Edit event</h1>
        <EventForm event={event} revision={editRevision(event)} />
      </main>
    </>
  );
}
