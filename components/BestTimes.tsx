import Link from "next/link";
import ConfirmTime from "@/components/ConfirmTime";
import { fmtDate, fmtDuration, fmtRange, fmtTime } from "@/lib/format";
import type { TimeOption } from "@/lib/schedule";
import type { EventRow } from "@/lib/store";

const names = (people: { name: string }[]) => people.map((p) => p.name).join(", ");

function Option({ event, option, confirmed, top }: { event: EventRow; option: TimeOption; confirmed: boolean; top: boolean }) {
  const includesConfirmed = confirmed && option.date === event.finalDate &&
    event.finalStartMin! >= option.start && event.finalStartMin! <= option.latestStart;
  const { free, maybe, no, requiredMissing } = option;
  return (
    <div className={`inset option ${top ? "option-top" : ""}`}>
      <div className="between" style={{ alignItems: "flex-start" }}>
        <div className="stack-sm" style={{ gap: 2 }}>
          {top && <span className="eyebrow accent">{requiredMissing.length ? "Closest option" : "Top pick"}</span>}
          <div className="option-when">
            <strong>{fmtDate(option.date)}</strong>
            <span>{fmtRange(option.start, option.end)}</span>
          </div>
          {includesConfirmed && <span className="small free">Includes the confirmed time</span>}
          {option.latestStart > option.start && (
            <span className="small muted">Same group works for any start up to {fmtTime(option.latestStart)}</span>
          )}
        </div>
        <div className="cluster" style={{ gap: 6 }}>
          <span className="badge badge-free">{free.length} free</span>
          {maybe.length > 0 && <span className="badge badge-maybe">{maybe.length} maybe</span>}
          {no.length > 0 && <span className="badge">{no.length} busy</span>}
        </div>
      </div>
      <div className="bar" aria-hidden="true">
        <span className="b-free" style={{ flexGrow: free.length }} />
        <span className="b-maybe" style={{ flexGrow: maybe.length }} />
        <span className="b-busy" style={{ flexGrow: no.length }} />
      </div>
      <dl className="people">
        <dt className="free">Free</dt><dd>{names(free) || "—"}</dd>
        {maybe.length > 0 && <><dt className="maybe">Maybe</dt><dd>{names(maybe)}</dd></>}
        {no.length > 0 && <><dt className="muted">Busy</dt><dd>{names(no)}</dd></>}
      </dl>
      {requiredMissing.length > 0 && (
        <p className="callout"><b>Must-attend not marked Free:</b> {names(requiredMissing)}</p>
      )}
      {!confirmed && <ConfirmTime code={event.code} date={option.date} start={option.start} latestStart={option.latestStart} />}
    </div>
  );
}

/** Host-only ranked list of the best times, with who can make each. */
export default function BestTimes({ event, options, responded, unanswered, confirmed }: {
  event: EventRow; options: TimeOption[]; responded: number; unanswered: string[]; confirmed: boolean;
}) {
  const best = options[0];
  const weak = responded > 0 && (!best || best.requiredMissing.length > 0 || best.attendance * 2 < responded);
  const SHOWN = 3;
  const card = (o: TimeOption, i: number) => (
    <Option key={`${o.date}-${o.start}`} event={event} option={o} confirmed={confirmed} top={i === 0 && !confirmed} />
  );

  return (
    <details open={!confirmed} className="card">
      <summary>
        <span className="stack-sm" style={{ gap: 2 }}>
          <h2>{confirmed ? "Availability results" : "Best times"}</h2>
          <span className="muted small">
            {responded} {responded === 1 ? "person has" : "people have"} responded
            {unanswered.length > 0 && ` · waiting on ${unanswered.length}`}
          </span>
        </span>
      </summary>
      <div className="stack">
        {unanswered.length > 0 && <p className="small"><b>No response yet:</b> {unanswered.join(", ")}</p>}
        {!confirmed && weak && (
          <p className="callout">
            {!best ? "No time fits the full event duration."
              : best.requiredMissing.length > 0 ? "No time has every must-attend guest marked Free. The closest options are below."
              : "Even the closest option works for fewer than half the people who replied."}
            {" "}Try <Link href={`/e/${event.code}/edit`}>extending the dates</Link> and asking guests to update their availability.
          </p>
        )}
        {responded === 0 ? (
          <p className="muted">{confirmed ? "No availability responses were submitted." : "Share the invite link to start collecting availability."}</p>
        ) : options.length === 0 ? (
          confirmed && <p className="muted">No availability overlaps for the full event duration.</p>
        ) : (
          <div>
            {options.slice(0, SHOWN).map(card)}
            {options.length > SHOWN && (
              <details className="disclosure">
                <summary>Show {options.length - SHOWN} more</summary>
                <div style={{ marginTop: 12 }}>{options.slice(SHOWN).map((o, i) => card(o, i + SHOWN))}</div>
              </details>
            )}
          </div>
        )}
        <details className="disclosure" style={{ marginTop: 0 }}>
          <summary>How are times ranked?</summary>
          <p className="muted small" style={{ marginTop: 8 }}>
            Ranked by must-attend guests who are free, then total attendance, then fully free guests.
            Only times that fit {fmtDuration(event.durationMin)} are shown.
          </p>
        </details>
      </div>
    </details>
  );
}
