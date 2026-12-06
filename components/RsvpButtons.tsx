"use client";
import { useState, useTransition } from "react";
import { rsvpAction } from "@/app/actions";

export default function RsvpButtons({ code, current, needsName, schedule, invite }: {
  code: string; current: "going" | "not_going" | null; needsName: boolean; schedule: string; invite?: string;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, run] = useTransition();
  const send = (rsvp: "going" | "not_going") =>
    run(async () => setError((await rsvpAction({ code, rsvp, name, schedule, invite })).error ?? ""));

  return (
    <div className="stack-sm">
      {needsName && (
        <label className="field">
          Your name
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </label>
      )}
      <div className="cluster">
        {([["going", "Going", "free"], ["not_going", "Not going", "neutral"]] as const).map(([value, label, tone]) => (
          <button key={value} className="chip chip-lg" data-tone={tone} aria-pressed={current === value}
            disabled={pending} onClick={() => send(value)}>
            {current === value && "✓ "}{label}
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
