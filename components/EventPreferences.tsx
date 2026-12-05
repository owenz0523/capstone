"use client";

import { useRef, useState, type FormEvent } from "react";
import { hostPreferences, votePreference, type Feedback } from "@/app/preference-actions";
import type { Poll } from "@/lib/polls";

const saveError = "Could not save. Check your connection and try again.";

function PollEditor({ code, poll, disabled }: { code: string; poll?: Poll; disabled?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    data.set("intent", poll ? "edit" : "create");
    if (poll) data.set("pollId", String(poll.id));
    setPending(true);
    setError("");
    try {
      const result = await hostPreferences(code, data);
      if (result.error) setError(result.error);
      else dialog.current?.close();
    } catch {
      setError(saveError);
    } finally {
      setPending(false);
    }
  }

  const title = poll ? "Edit poll" : "Create a poll";
  return <>
    <button type="button" className="btn" disabled={disabled} onClick={() => {
      dialog.current?.querySelector("form")?.reset();
      setError("");
      dialog.current?.showModal();
    }}>{title}</button>
    <dialog ref={dialog} className="modal" aria-label={title} onCancel={e => { if (pending) e.preventDefault(); }}>
      <form onSubmit={save} className="preference-form">
        <h3>{title}</h3>
        <label className="field">Question
          <input className="input" name="question" maxLength={200} required defaultValue={poll?.question} placeholder="Where should we eat?" />
        </label>
        <label className="field">Choices (one per line)
          <textarea className="input" name="options" rows={4} required defaultValue={poll?.options.map(o => o.label).join("\n")} placeholder={"Pizza\nSushi"} />
        </label>
        {poll && <label><input type="checkbox" name="resetVotes" /> Clear existing votes if I change the question or choices</label>}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="poll-actions">
          <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : poll ? "Save changes" : "Create poll"}</button>
          <button type="button" className="btn" onClick={() => dialog.current?.close()} disabled={pending}>Cancel</button>
        </div>
      </form>
    </dialog>
  </>;
}

function PollCard({ code, poll, isHost }: { code: string; poll: Poll; isHost: boolean }) {
  const [pending, setPending] = useState(false);
  const [savingChoice, setSavingChoice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>({});

  async function submit(intent: "vote" | "close" | "delete", option?: string) {
    if (pending) return;
    if (intent === "delete" && !window.confirm(`Delete “${poll.question}” and all its votes?`)) return;
    const data = new FormData();
    data.set("pollId", String(poll.id));
    data.set("intent", intent);
    if (intent === "delete") data.set("confirmDelete", "yes");
    if (option !== undefined) data.set("optionId", option);
    setSavingChoice(option ?? null);
    setPending(true);
    setFeedback({});
    try {
      const action = intent === "vote" ? votePreference : hostPreferences;
      setFeedback(await action(code, data));
    } catch {
      setFeedback({ error: saveError });
    } finally {
      setPending(false);
      setSavingChoice(null);
    }
  }

  return <details className="preference-poll">
    <summary>
      <h3>{poll.question}</h3>{" "}
      <span className={`badge ${poll.choice !== null ? "badge-free" : ""}`}>{poll.choice !== null ? "Voted" : "Unvoted"}</span>
      {poll.closed && <span className="small muted"> · Closed</span>}
    </summary>
    <div className="poll-body">
      {!poll.closed && <label className="poll-choice">Your choice
        <select className="input" value={savingChoice ?? poll.choice ?? ""} disabled={pending}
          onChange={e => submit("vote", e.currentTarget.value)}>
          <option value="" disabled>Choose an option</option>
          {poll.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>}
      <div>
        <p className="small muted">{poll.total} {poll.total === 1 ? "participant" : "participants"}</p>
        <ul className="poll-results" aria-label="Poll results">{poll.options.map(option => {
          const percent = poll.total ? Math.round(100 * option.votes / poll.total) : 0;
          return <li key={option.id}>
            <span>{option.label}{poll.choice === option.id && <strong className="t-free" aria-label="Your vote"> ✓</strong>}</span>
            <span className="poll-track" aria-hidden="true"><span style={{ width: percent + "%" }} /></span>
            <span className="poll-tally">{option.votes} {option.votes === 1 ? "vote" : "votes"} · {percent}%</span>
          </li>;
        })}</ul>
      </div>
      {isHost && <div className="poll-actions">
        {!poll.closed && <>
          <PollEditor code={code} poll={poll} disabled={pending} />
          <button className="btn" disabled={pending} onClick={() => submit("close")}>Close poll</button>
        </>}
        <button className="btn" disabled={pending} onClick={() => submit("delete")}>Delete poll</button>
      </div>}
      {feedback.error && <p className="error" role="alert">{feedback.error}</p>}
      <span className="poll-announcement" role="status">{pending ? "Saving…" : feedback.message}</span>
    </div>
  </details>;
}

export function EventPolls({ code, polls, isHost }: { code: string; polls: Poll[]; isHost: boolean }) {
  if (!isHost && !polls.length) return null;
  return <section className="card preferences">
    <div className="poll-heading">
      <h2>Preference polls</h2>
      {isHost && <PollEditor code={code} />}
    </div>
    {!polls.length && <p className="muted">No polls yet. Ask your guests about food, activities, or a meeting place.</p>}
    {polls.map(poll => <PollCard key={poll.id} code={code} poll={poll} isHost={isHost} />)}
  </section>;
}
