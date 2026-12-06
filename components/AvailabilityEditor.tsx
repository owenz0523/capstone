"use client";
import { fmtDate, fmtTime, fromTimeInput, toTimeInput } from "@/lib/format";
import type { Avail, DayAvail, Range, Status } from "@/lib/schedule";

/** Returns an error message if any range is empty or backwards, else null. */
export function availError(avail: Avail): string | null {
  for (const [date, day] of Object.entries(avail)) {
    if (day.ranges?.some((r) => r.end <= r.start)) return `${fmtDate(date)}: a time range ends before it starts.`;
  }
  return null;
}

const hasTimes = (day: DayAvail | undefined) => Boolean(day && (day.all || day.ranges?.length));

export default function AvailabilityEditor({ dates, dayStartMin, dayEndMin, durationMin, value, onChange }: {
  dates: string[]; dayStartMin: number; dayEndMin: number; durationMin: number;
  value: Avail; onChange: (v: Avail) => void;
}) {
  const setDay = (date: string, day: DayAvail | undefined) => {
    const next = { ...value };
    if (hasTimes(day)) next[date] = day!;
    else delete next[date];
    onChange(next);
  };

  const setRange = (date: string, i: number, patch: Partial<Range>) =>
    setDay(date, { ranges: (value[date]?.ranges ?? []).map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  const addRange = (date: string) => {
    const day = value[date] ?? {};
    // Turning "all day" into an editable range keeps what they had selected.
    const existing: Range[] = day.all ? [{ start: dayStartMin, end: dayEndMin, status: day.all }] : (day.ranges ?? []);
    const last = existing[existing.length - 1];
    const start = last ? Math.min(last.end, dayEndMin - 1) : dayStartMin;
    const end = Math.min(start + Math.max(durationMin, 60), dayEndMin);
    setDay(date, { ranges: [...existing, { start, end, status: "free" }] });
  };

  return (
    <div className="stack">
      <p className="muted small">
        Add when you&apos;re free or maybe ({fmtTime(dayStartMin)}–{fmtTime(dayEndMin)}). Empty days count as busy.
      </p>
      {dates.map((date, index) => {
        const day = value[date] ?? {};
        const ranges = day.ranges ?? [];
        const prev = value[dates[index - 1]];
        return (
          <section key={date} aria-label={fmtDate(date, true)} className={`day-card ${hasTimes(day) ? "has" : ""}`}>
            <div className="between">
              <strong style={{ minWidth: 92 }}>{fmtDate(date)}</strong>
              <div className="cluster">
                {(["free", "maybe"] as const).map((status) => (
                  <button key={status} type="button" className="chip" aria-pressed={day.all === status}
                    onClick={() => setDay(date, day.all === status ? undefined : { all: status })}>
                    {status === "free" ? "Free" : "Maybe"} all day
                  </button>
                ))}
                {!ranges.length && (
                  <button type="button" className="chip chip-dashed" onClick={() => addRange(date)}>+ Time range</button>
                )}
                {hasTimes(prev) && (
                  <button type="button" className="chip" onClick={() => setDay(date, structuredClone(prev))}>
                    Copy previous day
                  </button>
                )}
              </div>
            </div>

            {day.all && (
              <p className={`small ${day.all === "free" ? "free" : "maybe"}`}>
                {day.all === "free" ? "Free" : "Maybe"} all day ({fmtTime(dayStartMin)} – {fmtTime(dayEndMin)})
              </p>
            )}

            {ranges.map((r, i) => (
              <div key={i} className="range-row">
                <select className={`input status ${r.status === "free" ? "free" : "maybe"}`} value={r.status}
                  aria-label="Free or maybe" onChange={(e) => setRange(date, i, { status: e.target.value as Status })}>
                  <option value="free">Free</option>
                  <option value="maybe">Maybe</option>
                </select>
                {(["start", "end"] as const).map((edge) => (
                  <span key={edge} className="cluster">
                    {edge === "end" && <span className="muted">to</span>}
                    <input className="input" type="time" required aria-label={edge === "start" ? "From" : "To"}
                      value={toTimeInput(r[edge])} min={toTimeInput(dayStartMin)} max={toTimeInput(dayEndMin)}
                      onChange={(e) => {
                        const v = fromTimeInput(e.target.value);
                        if (v != null) setRange(date, i, { [edge]: v });
                      }} />
                  </span>
                ))}
                <button type="button" className="icon-btn" aria-label="Remove time range"
                  onClick={() => setDay(date, { ranges: ranges.filter((_, j) => j !== i) })}>×</button>
                {r.end <= r.start && <span className="error small">Must end after it starts</span>}
              </div>
            ))}

            {ranges.length > 0 && (
              <div>
                <button type="button" className="chip chip-dashed" onClick={() => addRange(date)}>+ Another time range</button>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
