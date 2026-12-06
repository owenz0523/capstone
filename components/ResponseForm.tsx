"use client";
import { useState, useTransition } from "react";
import { saveResponseAction } from "@/app/actions";
import { type Avail, type EventConfig, dateRange, scheduleKey } from "@/lib/schedule";
import AvailabilityEditor, { availError } from "./AvailabilityEditor";

export default function ResponseForm({ code, config, invite, initial, defaultName, isHost }: {
  code: string;
  config: EventConfig;
  invite?: string;
  initial: { name: string; avail: Avail } | null;
  defaultName: string;
  isHost: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? defaultName);
  const [avail, setAvail] = useState<Avail>(initial?.avail ?? {});
  const [msg, setMsg] = useState<{ error?: string; saved?: boolean }>({});
  const [pending, start] = useTransition();

  return (
    <details open={!isHost} className="card">
      <summary><h2>{isHost ? "Your availability" : "Your response"}</h2></summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const bad = availError(avail);
          if (bad) return setMsg({ error: bad });
          start(async () => {
            const { error } = await saveResponseAction({ code, name, avail, schedule: scheduleKey(config), invite });
            setMsg(error ? { error } : { saved: true });
          });
        }}
      >
        {isHost ? (
          <p className="muted small">Attending too? Add your times below.</p>
        ) : (
          <label className="field">
            Your name
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
          </label>
        )}
        <AvailabilityEditor
          dates={dateRange(config.dateStart, config.dateEnd)}
          dayStartMin={config.dayStartMin}
          dayEndMin={config.dayEndMin}
          durationMin={config.durationMin}
          value={avail}
          onChange={setAvail}
        />
        {msg.error && <p className="error" role="alert">{msg.error}</p>}
        {msg.saved && <p className="success" role="status">Saved! You can come back and edit this until responses close.</p>}
        <div>
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : initial || msg.saved ? "Update response" : "Submit response"}
          </button>
        </div>
      </form>
    </details>
  );
}
