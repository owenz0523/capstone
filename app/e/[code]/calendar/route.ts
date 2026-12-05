import { getEventByCode } from "@/lib/store";

function calendarTime(date: string, minute: number): string {
  const time = new Date(`${date}T00:00:00Z`);
  time.setUTCMinutes(minute);
  return time.toISOString().slice(0, 19).replace(/[-:]/g, "");
}

function calendarText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
}

function foldLine(value: string): string {
  const lines = [];
  let line = "";
  let bytes = 0;
  for (const char of value) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      lines.push(line);
      line = " ";
      bytes = 1;
    }
    line += char;
    bytes += size;
  }
  return [...lines, line].join("\r\n");
}

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const event = getEventByCode(code);
  if (event?.status !== "confirmed" || !event.finalDate || event.finalStartMin == null) {
    return new Response("Confirmed event not found.", { status: 404 });
  }

  // The scheduler stores local clock times without a time zone. Calendar imports use that same convention.
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ketchup//Events//EN",
    "BEGIN:VEVENT",
    `UID:${event.code}@ketchup`,
    `DTSTAMP:${new Date().toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`,
    `DTSTART:${calendarTime(event.finalDate, event.finalStartMin)}`,
    `DTEND:${calendarTime(event.finalDate, event.finalStartMin + event.durationMin)}`,
    `SUMMARY:${calendarText(event.title)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return new Response(lines.map(foldLine).join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ketchup-event.ics"',
    },
  });
}
