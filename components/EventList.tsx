import Link from "next/link";

export type EventSummary = {
  code: string;
  title: string;
  hostName: string;
  isHost: boolean;
  confirmed: boolean;
  when: string;
  responses: number;
};

export default function EventList({ events, empty }: { events: EventSummary[]; empty: string }) {
  if (!events.length) return <p className="muted">{empty}</p>;
  return (
    <div className="grid">
      {events.map((e) => (
        <Link key={e.code} href={`/e/${e.code}`} className="card event-card">
          <span className={`badge badge-dot ${e.confirmed ? "badge-free" : "badge-maybe"}`} style={{ justifySelf: "start" }}>
            {e.confirmed ? "Confirmed" : "Planning"}
          </span>
          <h3>{e.title}</h3>
          <p className="when" style={{ fontSize: 17 }}>{e.when}</p>
          <p className="muted small">
            {e.isHost ? "Hosted by you" : `Hosted by ${e.hostName}`}
            {!e.confirmed && ` · ${e.responses} ${e.responses === 1 ? "response" : "responses"}`}
          </p>
        </Link>
      ))}
    </div>
  );
}
