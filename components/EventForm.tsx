"use client";
import Link from "next/link";
import { startTransition, useActionState } from "react";
import { createEventAction, editEventAction } from "@/app/actions";
import { toTimeInput } from "@/lib/format";
import type { EventRow } from "@/lib/store";

/** Creates an event, or edits `event` when given. */
export default function EventForm({ event, revision, today, weekAhead }: { event?: EventRow; revision?: string; today?: string; weekAhead?: string }) {
  const [state, action, pending] = useActionState(
    event ? editEventAction.bind(null, event.code) : createEventAction, null,
  );
  return (
    <form
      action={action}
      // React clears uncontrolled fields after an action; submitting manually keeps them on error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="card stack"
      style={{ gap: 24 }}
    >
      {revision && <input type="hidden" name="revision" value={revision} />}
      <label className="field">
        Event title
        <input className="input" name="title" defaultValue={event?.title} placeholder="e.g. End-of-term dinner" required maxLength={100} />
      </label>
      <label className="field">
        <span>Description <span className="hint">(optional)</span></span>
        <textarea className="input" name="description" defaultValue={event?.description} rows={3} maxLength={3000} placeholder="What should guests know?" />
      </label>
      <fieldset className="fields">
        <legend className="eyebrow">Duration</legend>
        <label className="field">Hours<input className="input" type="number" name="durHours" min={0} max={24} defaultValue={event ? Math.floor(event.durationMin / 60) : 2} /></label>
        <label className="field">Minutes<input className="input" type="number" name="durMinutes" min={0} max={59} defaultValue={event ? event.durationMin % 60 : 0} /></label>
      </fieldset>
      <fieldset className="fields">
        <legend className="eyebrow">Dates (up to 14 days)</legend>
        <label className="field">First date<input className="input" type="date" name="dateStart" defaultValue={event?.dateStart ?? today} min={event ? undefined : today} required /></label>
        <label className="field">Last date<input className="input" type="date" name="dateEnd" defaultValue={event?.dateEnd ?? weekAhead} min={event ? undefined : today} required /></label>
      </fieldset>
      <fieldset className="fields">
        <legend className="eyebrow">Daily window guests can pick from</legend>
        <label className="field">Earliest start<input className="input" type="time" name="dayStart" defaultValue={toTimeInput(event?.dayStartMin ?? 540)} required /></label>
        <label className="field">Latest end<input className="input" type="time" name="dayEnd" defaultValue={toTimeInput((event?.dayEndMin ?? 1320) % 1440)} required /></label>
      </fieldset>
      <label className="field">
        <span>Reply by <span className="hint">(optional, end of day UTC)</span></span>
        <input className="input" type="date" name="deadline" defaultValue={event?.responseDeadline ?? ""} />
      </label>
      {event?.status === "confirmed" && (
        <fieldset className="fields">
          <legend className="eyebrow">Confirmed time</legend>
          <label className="field">Date<input className="input" type="date" name="finalDate" defaultValue={event.finalDate ?? ""} required /></label>
          <label className="field">Start<input className="input" type="time" name="finalStart" defaultValue={toTimeInput(event.finalStartMin ?? 0)} required /></label>
          <p className="small muted" style={{ gridColumn: "1 / -1" }}>
            Changing the time or duration clears RSVPs.
          </p>
        </fieldset>
      )}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <div className="between" style={{ paddingTop: 4 }}>
        <Link className="btn btn-link" href={event ? `/e/${event.code}` : "/home"}>Cancel</Link>
        <button className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : event ? "Save changes" : "Create event"}
        </button>
      </div>
    </form>
  );
}
