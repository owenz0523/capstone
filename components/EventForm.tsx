"use client";
import { startTransition, useActionState } from "react";
import Link from "next/link";
import { toTimeInput } from "@/lib/format";
import type { EventRow } from "@/lib/store";
import { createEventAction, editEventAction } from "@/app/actions";

type Props = { today: string; weekAhead: string; edit?: never } |
  { edit: { event: EventRow; phones: string[]; revision: string }; today?: never; weekAhead?: never };

export default function EventForm({ today, weekAhead, edit }: Props) {
  const event = edit?.event;
  const save = edit ? editEventAction.bind(null, edit.event.code, edit.revision) : createEventAction;
  const [state, action, pending] = useActionState(save, null);
  return (
    <form action={action} onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      startTransition(() => action(data));
    }} className="card" style={{ display: "grid", gap: 18 }}>
      <label className="field">
        Event title
        <input className="input" name="title" defaultValue={event?.title} placeholder="e.g. End-of-term dinner" required maxLength={100} />
      </label>
      <label className="field">
        Description (optional)
        <textarea className="input" name="description" defaultValue={event?.description} rows={3} maxLength={3000} placeholder="What should guests know?" />
      </label>
      <fieldset className="field-group">
        <legend>How long will it be?</legend>
        <label className="field">Hours<input className="input" type="number" name="durHours" min={0} max={24} defaultValue={event ? Math.floor(event.durationMin / 60) : 2} /></label>
        <label className="field">Minutes<input className="input" type="number" name="durMinutes" min={0} max={59} defaultValue={event ? event.durationMin % 60 : 0} /></label>
      </fieldset>
      <fieldset className="field-group">
        <legend>Date window (up to 14 days)</legend>
        <label className="field">First date<input className="input" type="date" name="dateStart" defaultValue={event?.dateStart ?? today} min={today} required /></label>
        <label className="field">Last date<input className="input" type="date" name="dateEnd" defaultValue={event?.dateEnd ?? weekAhead} min={today} required /></label>
      </fieldset>
      <fieldset className="field-group">
        <legend>Times of day guests can pick from</legend>
        <label className="field">Earliest start<input className="input" type="time" name="dayStart" defaultValue={toTimeInput(event?.dayStartMin ?? 540)} required /></label>
        <label className="field">Latest end<input className="input" type="time" name="dayEnd" defaultValue={toTimeInput((event?.dayEndMin ?? 1320) % 1440)} required /></label>
      </fieldset>
      {event?.status === "confirmed" && (
        <fieldset className="field-group">
          <legend>Confirmed time</legend>
          <label className="field">Confirmed date<input className="input" type="date" name="finalDate" defaultValue={event.finalDate ?? ""} required /></label>
          <label className="field">Confirmed start<input className="input" type="time" name="finalStart" defaultValue={toTimeInput(event.finalStartMin ?? 0)} required /></label>
          <span className="small muted" style={{ gridColumn: "1 / -1" }}>Changing the confirmed date, start, or duration clears RSVPs so guests can answer for the new time.</span>
        </fieldset>
      )}
      <label className="field">
        Invite people by phone number (optional)
        <textarea className="input" name="phones" defaultValue={edit?.phones.join("\n")} rows={3} placeholder="(519) 555-1234, 416-555-0000" style={{ padding: 12 }} />
        <span className="muted small">They&apos;ll see the event on their home screen when they sign in. You&apos;ll also get a link to share with anyone.</span>
      </label>
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <div className="row">
        <Link className="btn" href={event ? `/e/${event.code}` : "/home"}>Cancel</Link>
        <button className="btn btn-primary" disabled={pending}>{edit ? (pending ? "Saving…" : "Save changes") : (pending ? "Creating…" : "Create event")}</button>
      </div>
    </form>
  );
}
