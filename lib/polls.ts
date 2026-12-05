import { db } from "./db";

export type PollOption = { id: number; label: string; votes: number };
export type Poll = {
  id: number; question: string; closed: boolean; options: PollOption[];
  total: number; choice: number | null;
};

export function listPolls(eventId: number, ownerKey: string | null): Poll[] {
  const rows = db().prepare(`
    SELECT p.id, p.question, p.closed, o.id AS optionId, o.label,
           COUNT(v.owner_key) AS votes, MAX(v.owner_key = ?) AS chosen
    FROM polls p JOIN poll_options o ON o.poll_id = p.id
    LEFT JOIN poll_votes v ON v.poll_id = p.id AND v.option_id = o.id
    WHERE p.event_id = ? GROUP BY p.id, o.id ORDER BY p.id, o.id
  `).all(ownerKey, eventId);
  const polls = new Map<number, Poll>();
  for (const row of rows) {
    const id = Number(row.id);
    let poll = polls.get(id);
    if (!poll) {
      poll = { id, question: String(row.question), closed: !!row.closed, options: [], total: 0, choice: null };
      polls.set(id, poll);
    }
    const option = { id: Number(row.optionId), label: String(row.label), votes: Number(row.votes) };
    poll.options.push(option);
    poll.total += option.votes;
    if (row.chosen) poll.choice = option.id;
  }
  return [...polls.values()];
}

export function castVote(eventId: number, pollId: number, optionId: number, ownerKey: string) {
  // Resolve the event, open poll and option in the same statement as the write.
  return db().prepare(`
    INSERT INTO poll_votes (poll_id, owner_key, option_id)
    SELECT p.id, ?, o.id FROM polls p JOIN poll_options o ON o.poll_id = p.id
    WHERE p.event_id = ? AND p.id = ? AND o.id = ? AND p.closed = 0
    ON CONFLICT (poll_id, owner_key) DO UPDATE SET option_id = excluded.option_id
  `).run(ownerKey, eventId, pollId, optionId).changes === 1;
}

type Result = { error: string } | { message: string };

export function managePoll(eventId: number, fd: FormData): Result {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const result = changePoll(eventId, fd);
    d.exec("COMMIT");
    return result;
  } catch (error) {
    d.exec("ROLLBACK");
    throw error;
  }
}

function changePoll(eventId: number, fd: FormData): Result {
  const d = db();
  const action = fd.get("intent");
  const pollId = Number(fd.get("pollId"));
  const poll = action === "create" ? null : listPolls(eventId, null).find(p => p.id === pollId);
  if (action !== "create" && !poll) return { error: "This poll is no longer available." };
  if (action === "delete" && poll) {
    if (!fd.has("confirmDelete")) return { error: "Confirm deletion of the poll and its votes." };
    d.prepare("DELETE FROM polls WHERE id = ?").run(poll.id);
    return { message: "Poll deleted." };
  }
  if (action === "close" && poll) {
    d.prepare("UPDATE polls SET closed = 1 WHERE id = ?").run(poll.id);
    return { message: "Poll closed." };
  }
  if (action !== "create" && action !== "edit") return { error: "Unknown poll action." };
  if (poll?.closed) return { error: "This poll is closed." };

  const question = String(fd.get("question") ?? "").trim();
  const options = String(fd.get("options") ?? "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (!question || question.length > 200) return { error: "Enter a question of up to 200 characters." };
  if (options.length < 2 || options.length > 20 || options.some(s => s.length > 100)) {
    return { error: "Enter 2–20 choices, one per line, up to 100 characters each." };
  }
  if (new Set(options.map(s => s.toLowerCase())).size !== options.length) {
    return { error: "Give each choice a different name." };
  }
  let id;
  if (poll) {
    if (question === poll.question && JSON.stringify(options) === JSON.stringify(poll.options.map(o => o.label))) {
      return { message: "Poll is up to date." };
    }
    if (poll.total && !fd.has("resetVotes")) return { error: "Confirm clearing existing votes before saving these changes." };
    d.prepare("UPDATE polls SET question = ? WHERE id = ?").run(question, poll.id);
    d.prepare("DELETE FROM poll_options WHERE poll_id = ?").run(poll.id);
    id = poll.id;
  } else {
    id = d.prepare("INSERT INTO polls (event_id, question) VALUES (?, ?)").run(eventId, question).lastInsertRowid;
  }
  const insert = d.prepare("INSERT INTO poll_options (poll_id, label) VALUES (?, ?)");
  for (const label of options) insert.run(id, label);
  return { message: poll ? "Poll updated." : "Poll created." };
}
