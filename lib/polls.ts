import { db } from "./db";

export type PollOption = { id: number; label: string; votes: number };
export type Poll = {
  id: number;
  question: string;
  options: PollOption[];
  total: number;
  /** The option this viewer voted for. */
  choice: number | null;
};

export function listPolls(eventId: number, ownerKey: string | null): Poll[] {
  const rows = db().prepare(`
    SELECT p.id, p.question, o.id AS optionId, o.label,
           COUNT(v.owner_key) AS votes, MAX(v.owner_key = ?) AS chosen
    FROM polls p JOIN poll_options o ON o.poll_id = p.id
    LEFT JOIN poll_votes v ON v.poll_id = p.id AND v.option_id = o.id
    WHERE p.event_id = ? GROUP BY p.id, o.id ORDER BY p.id, o.id
  `).all(ownerKey, eventId);
  const polls = new Map<number, Poll>();
  for (const row of rows) {
    const id = Number(row.id);
    const poll = polls.get(id) ?? { id, question: String(row.question), options: [], total: 0, choice: null };
    polls.set(id, poll);
    poll.options.push({ id: Number(row.optionId), label: String(row.label), votes: Number(row.votes) });
    poll.total += Number(row.votes);
    if (row.chosen) poll.choice = Number(row.optionId);
  }
  return [...polls.values()];
}

/** Records or changes a guest's vote. Returns false if the poll or option isn't part of the event. */
export function castVote(eventId: number, pollId: number, optionId: number, ownerKey: string) {
  return db().prepare(`
    INSERT INTO poll_votes (poll_id, owner_key, option_id)
    SELECT p.id, ?, o.id FROM polls p JOIN poll_options o ON o.poll_id = p.id
    WHERE p.event_id = ? AND p.id = ? AND o.id = ?
    ON CONFLICT (poll_id, owner_key) DO UPDATE SET option_id = excluded.option_id
  `).run(ownerKey, eventId, pollId, optionId).changes === 1;
}

/** Creates a poll from a question and one choice per line. Returns an error message, or null. */
export function createPoll(eventId: number, question: string, choices: string): string | null {
  const options = choices.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!question || question.length > 200) return "Enter a question of up to 200 characters.";
  if (options.length < 2 || options.length > 20 || options.some((s) => s.length > 100)) {
    return "Enter 2–20 choices, one per line, up to 100 characters each.";
  }
  if (new Set(options.map((s) => s.toLowerCase())).size !== options.length) return "Give each choice a different name.";

  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const { lastInsertRowid } = d.prepare("INSERT INTO polls (event_id, question) VALUES (?, ?)").run(eventId, question);
    const insert = d.prepare("INSERT INTO poll_options (poll_id, label) VALUES (?, ?)");
    for (const label of options) insert.run(lastInsertRowid, label);
    d.exec("COMMIT");
  } catch (error) {
    d.exec("ROLLBACK");
    throw error;
  }
  return null;
}

export function deletePoll(eventId: number, pollId: number) {
  db().prepare("DELETE FROM polls WHERE id = ? AND event_id = ?").run(pollId, eventId);
}
