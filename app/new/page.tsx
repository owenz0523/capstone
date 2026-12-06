import { redirect } from "next/navigation";
import EventForm from "@/components/EventForm";
import Header from "@/components/Header";
import { currentUser } from "@/lib/session";

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function NewEvent() {
  if (!(await currentUser())) redirect("/login?next=/new");
  const now = Date.now();
  return (
    <>
      <Header />
      <main className="container page page-narrow">
        <h1>Create an event</h1>
        <EventForm today={iso(new Date(now))} weekAhead={iso(new Date(now + 6 * 86_400_000))} />
      </main>
    </>
  );
}
