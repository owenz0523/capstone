"use client";
import { useActionState, useTransition } from "react";
import { addGuestsAction, removeGuestAction, setRequiredAction } from "@/app/actions";
import CopyButton from "./CopyButton";

export type GuestRow = {
  phone: string; label: string; path: string; required: boolean;
  /** Whether they've answered what the event currently asks: availability while planning, RSVP once confirmed. */
  responded: boolean; status: string;
};

const initial = (label: string) => label.replace(/[^\p{L}\p{N}]/gu, "")[0]?.toUpperCase() ?? "#";

/** Host-only: the shared link, plus the people invited by phone number and their personal links. */
export default function GuestsPanel({ code, shareLabel, title, deadline, confirmed, guests, walkIns }: {
  code: string; shareLabel: string; title: string; deadline: string | null; confirmed: boolean;
  guests: GuestRow[]; walkIns: number;
}) {
  const path = `/e/${code}`;
  const [state, add, adding] = useActionState(addGuestsAction.bind(null, code), null);
  const [pending, run] = useTransition();

  return (
    <section className="card stack">
      <h2>Invite people</h2>
      <div className="stack-sm">
        <div className="cluster">
          <a className="link-box" href={path}>{shareLabel}</a>
          <CopyButton path={path} label="Copy invite link" />
        </div>
        <p className="muted small">
          No account needed to respond.
          {walkIns > 0 && ` ${walkIns} so far via this link.`}
        </p>
      </div>

      <form action={add} className="stack-sm">
        <div className="cluster" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ flex: "1 1 160px" }}>
            <span>Name <span className="hint">(optional)</span></span>
            <input className="input" name="guestName" maxLength={60} />
          </label>
          <label className="field" style={{ flex: "1 1 180px" }}>
            Phone number
            <input className="input" name="phones" type="tel" required />
          </label>
          <button className="btn" disabled={adding}>{adding ? "Adding…" : "Add guest"}</button>
        </div>
        <p className="small muted">
          Each guest gets a personal link. Separate numbers with commas to add several.
        </p>
        {state?.error && <p className="error" role="alert">{state.error}</p>}
      </form>

      {guests.length > 0 && (
        <div>
          {guests.map((guest) => (
            <div key={guest.phone} className="guest-row">
              <span className={`avatar ${guest.responded ? "done" : ""}`} aria-hidden="true">{initial(guest.label)}</span>
              <div className="guest-name">
                <strong>{guest.label}</strong>
                <span className={`small ${guest.responded ? "free" : "muted"}`}>
                  {guest.status}
                </span>
              </div>
              <div className="cluster guest-actions" style={{ gap: 6 }}>
                {!confirmed && (
                  <button className="chip chip-sm" aria-pressed={guest.required} disabled={pending}
                    onClick={() => run(() => setRequiredAction(code, guest.phone, !guest.required))}>
                    Must attend
                  </button>
                )}
                <CopyButton path={guest.path} label="Copy link" />
                {!confirmed && !guest.responded && (
                  <CopyButton
                    path={guest.path}
                    label="Copy reminder"
                    message={`Can you share your availability for ${title}${deadline ? ` by the end of ${deadline} (UTC)` : ""}? Use your personal link:`}
                  />
                )}
                <button className="icon-btn" aria-label={`Remove ${guest.label}`} title="Remove" disabled={pending}
                  onClick={() => window.confirm(`Remove ${guest.label}?`) && run(() => removeGuestAction(code, guest.phone))}>
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
