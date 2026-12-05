"use client";

import { startTransition, useActionState, useState } from "react";
import { updatePlanningAction } from "@/app/actions";
import CardScroller from "./CardScroller";
import CopyButton from "./CopyButton";

type GuestStatus = {
  id: string;
  label: string;
  path?: string;
  required: boolean;
  responded: boolean;
};

export default function PlanningSettings({
  code, title, dateEnd, deadline, guests,
}: {
  code: string; title: string; dateEnd: string; deadline: string | null; guests: GuestStatus[];
}) {
  const [state, action, pending] = useActionState(updatePlanningAction, null);
  const [edited, setEdited] = useState(false);
  const [lastDate, setLastDate] = useState(dateEnd);
  const [responseDeadline, setResponseDeadline] = useState(deadline ?? "");
  const [required, setRequired] = useState(() => guests.filter((guest) => guest.required).map((guest) => guest.id));

  return (
    <form
      id="planning-settings" action={action} className="card" style={{ display: "grid", gap: 12 }}
      onChange={() => setEdited(true)}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        data.delete("required");
        for (const guest of guests) {
          if (required.includes(guest.id)) data.append("required", guest.id);
        }
        setEdited(false);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="code" value={code} />
      <h2 style={{ fontSize: 22 }}>Availability settings</h2>
      <fieldset className="field-group">
        <legend>Dates</legend>
        <label className="field">Last event date
          <input className="input" type="date" name="dateEnd" value={lastDate} onChange={(e) => setLastDate(e.target.value)} min={dateEnd} required />
        </label>
        <label className="field">Response deadline (end of day UTC)
          <input className="input" type="date" name="deadline" value={responseDeadline} onChange={(e) => setResponseDeadline(e.target.value)} max={lastDate} />
        </label>
      </fieldset>
      {guests.length > 0 && (
        <fieldset className="field-group guest-list">
          <legend>Guest availability</legend>
          {guests.some((guest) => guest.path && !guest.responded) && <p className="small muted">Send each personal link privately so the invitee can edit their reply.</p>}
          <CardScroller label="Guest availability">
            {guests.map((guest) => (
              <div key={guest.id} className="guest-row">
                <label className="small">
                  <input
                    type="checkbox" name="required" value={guest.id} checked={required.includes(guest.id)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRequired((current) => checked ? [...current, guest.id] : current.filter((id) => id !== guest.id));
                    }}
                  />
                  {" "}Must attend · {guest.label}
                </label>
                <span className="small">{guest.responded ? "Responded" : "No response"}</span>
                {guest.path && !guest.responded && (
                  <div className="guest-actions">
                    <CopyButton path={guest.path} label="Copy personal link" />
                    <CopyButton
                      path={guest.path}
                      label="Copy reminder"
                      message={`Can you share your availability for ${title}${deadline ? ` by the end of ${deadline} (UTC)` : ""}? Use your personal link:`}
                    />
                  </div>
                )}
              </div>
            ))}
          </CardScroller>
        </fieldset>
      )}
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <div className="row" style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
        <p className="success" role="status">{!pending && !edited && state?.saved ? "Settings saved." : ""}</p>
      </div>
    </form>
  );
}
