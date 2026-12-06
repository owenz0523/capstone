"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { createPollAction, deletePollAction, votePollAction } from "@/app/actions";
import type { Poll } from "@/lib/polls";

function PollCard({ code, poll, isHost }: { code: string; poll: Poll; isHost: boolean }) {
  const [pending, run] = useTransition();
  const [error, setError] = useState("");

  return (
    <div className="inset stack-sm">
      <div className="between">
        <h3>{poll.question}</h3>
        {isHost && (
          <button className="btn btn-link small" disabled={pending}
            onClick={() => window.confirm(`Delete “${poll.question}” and its votes?`) && run(() => deletePollAction(code, poll.id))}>
            Delete
          </button>
        )}
      </div>
      <ul className="poll-options">
        {poll.options.map((option) => {
          const percent = poll.total ? Math.round((100 * option.votes) / poll.total) : 0;
          const mine = poll.choice === option.id;
          return (
            <li key={option.id}>
              <button className="poll-option" aria-pressed={mine} disabled={pending}
                onClick={() => run(async () => setError((await votePollAction(code, poll.id, option.id)).error ?? ""))}>
                <span className="poll-fill" style={{ width: `${percent}%` }} />
                <span>{mine && <span className="free">✓ </span>}{option.label}</span>
                <span className="poll-tally">{option.votes} · {percent}%</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="small muted">
        {poll.total} {poll.total === 1 ? "vote" : "votes"} · {poll.choice === null ? "Tap to vote" : "Tap to change your vote"}
      </p>
      {error && <p className="error small" role="alert">{error}</p>}
    </div>
  );
}

function NewPoll({ code }: { code: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof createPollAction>[1], fd: FormData) => {
    const next = await createPollAction(code, prev, fd);
    if (!next) form.current?.reset();
    return next;
  }, null);

  return (
    <details>
      <summary className="btn btn-sm" style={{ display: "inline-flex", cursor: "pointer" }}>+ Add a poll</summary>
      <form ref={form} action={action} className="stack" style={{ marginTop: 16 }}>
        <label className="field">
          Question
          <input className="input" name="question" maxLength={200} required placeholder="Where should we eat?" />
        </label>
        <label className="field">
          <span>Choices <span className="hint">(one per line)</span></span>
          <textarea className="input" name="options" rows={4} required placeholder={"Pizza\nSushi"} />
        </label>
        {state?.error && <p className="error" role="alert">{state.error}</p>}
        <div><button className="btn btn-primary" disabled={pending}>{pending ? "Creating…" : "Create poll"}</button></div>
      </form>
    </details>
  );
}

export function Polls({ code, polls, isHost }: { code: string; polls: Poll[]; isHost: boolean }) {
  if (!isHost && !polls.length) return null;
  return (
    <section className="card stack">
      <h2>Preference polls</h2>
      {!polls.length && <p className="muted">No polls yet. Ask your guests about food, activities, or a meeting place.</p>}
      {polls.map((poll) => <PollCard key={poll.id} code={code} poll={poll} isHost={isHost} />)}
      {isHost && <NewPoll code={code} />}
    </section>
  );
}
