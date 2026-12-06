"use client";
import { useState, useTransition } from "react";
import { confirmAction } from "@/app/actions";
import { fmtDate, fmtTime, fromTimeInput, toTimeInput } from "@/lib/format";

/** Confirms a ranked option. When several starts are equally good, the host can fine-tune the start. */
export default function ConfirmTime({ code, date, start, latestStart }: {
  code: string; date: string; start: number; latestStart: number;
}) {
  const [text, setText] = useState(toTimeInput(start));
  const [error, setError] = useState("");
  const [pending, run] = useTransition();
  const chosen = fromTimeInput(text);
  const valid = chosen != null && chosen >= start && chosen <= latestStart;

  return (
    <div className="cluster">
      {latestStart > start && (
        <label className="small cluster">
          Start at
          <input className="input input-auto" type="time" value={text}
            min={toTimeInput(start)} max={toTimeInput(latestStart)} onChange={(e) => setText(e.target.value)} />
        </label>
      )}
      {valid ? (
        <button
          className="btn btn-primary btn-sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`Confirm ${fmtDate(date)} at ${fmtTime(chosen)} as the final time?`)) return;
            run(async () => setError((await confirmAction(code, date, chosen)).error ?? ""));
          }}
        >
          {pending ? "Confirming…" : "Confirm this time"}
        </button>
      ) : (
        <span className="error small">Pick a start between {fmtTime(start)} and {fmtTime(latestStart)}</span>
      )}
      {error && <span className="error small">{error}</span>}
    </div>
  );
}
