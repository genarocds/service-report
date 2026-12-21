// Lector mínimo de iCalendar (RFC 5545) para la agenda del servicio.
// Lee eventos simples (VEVENT). Las reglas de repetición (RRULE) no se expanden:
// un evento repetido aparece solo en su primera fecha.

export const TZ = "America/Puerto_Rico"; // UTC-04:00 todo el año (sin horario de verano)

export interface AgendaEvent {
  id: string;
  summary: string;
  start: string; // ISO 8601 (UTC) o YYYY-MM-DD si es de día completo
  end: string | null;
  allDay: boolean;
  location: string;
  description: string;
  recurring: boolean;
}

// Diferencia (ms) entre la hora local de una zona horaria y UTC, en el instante dado.
function tzOffset(ts: number, tz: string): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(new Date(ts))) p[x.type] = x.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - ts;
}

function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    return guess - tzOffset(guess, tz);
  } catch {
    return guess + 4 * 3600 * 1000; // zona no reconocida: usa Puerto Rico (UTC-4)
  }
}

function unfold(text: string): string[] {
  return text.replace(/\r\n[ \t]|\n[ \t]/g, "").split(/\r\n|\n/);
}

function unescapeText(v: string): string {
  return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
}

// Convierte DTSTART/DTEND a ISO (UTC) o a fecha YYYY-MM-DD para días completos.
function parseWhen(params: Record<string, string>, value: string): { iso: string; allDay: boolean } | null {
  const isDate = params["VALUE"] === "DATE" || /^\d{8}$/.test(value);
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (isDate || h === undefined) {
    return { iso: `${y}-${mo}-${d}`, allDay: true };
  }
  const ts = z
    ? Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s || 0))
    : zonedToUtc(+y, +mo, +d, +h, +mi, +(s || 0), params["TZID"] || TZ);
  return { iso: new Date(ts).toISOString(), allDay: false };
}

export function parseIcs(text: string): AgendaEvent[] {
  const events: AgendaEvent[] = [];
  let cur: Record<string, { params: Record<string, string>; value: string }> | null = null;

  for (const line of unfold(text)) {
    if (line === "BEGIN:VEVENT") {
      cur = {};
      continue;
    }
    if (line === "END:VEVENT") {
      if (cur) {
        const ev = buildEvent(cur);
        if (ev) events.push(ev);
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const head = line.slice(0, colon).split(";");
    const name = head[0].toUpperCase();
    const params: Record<string, string> = {};
    for (const p of head.slice(1)) {
      const eq = p.indexOf("=");
      if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
    }
    cur[name] = { params, value: line.slice(colon + 1) };
  }
  return events;
}

function buildEvent(p: Record<string, { params: Record<string, string>; value: string }>): AgendaEvent | null {
  const startRaw = p["DTSTART"];
  if (!startRaw) return null;
  const start = parseWhen(startRaw.params, startRaw.value.trim());
  if (!start) return null;

  let end: string | null = null;
  const endRaw = p["DTEND"];
  if (endRaw) {
    const e = parseWhen(endRaw.params, endRaw.value.trim());
    if (e) end = e.iso;
  }
  if (!end) {
    // Sin DTEND: un día completo dura un día; una cita sin duración, una hora.
    if (start.allDay) {
      const [y, mo, d] = start.iso.split("-").map(Number);
      end = new Date(Date.UTC(y, mo - 1, d + 1)).toISOString().slice(0, 10);
    } else {
      end = new Date(new Date(start.iso).getTime() + 3600 * 1000).toISOString();
    }
  }

  const uid = p["UID"]?.value || `${start.iso}-${p["SUMMARY"]?.value || ""}`;
  return {
    id: uid,
    summary: unescapeText(p["SUMMARY"]?.value || "(sin título)"),
    start: start.iso,
    end,
    allDay: start.allDay,
    location: unescapeText(p["LOCATION"]?.value || ""),
    description: unescapeText(p["DESCRIPTION"]?.value || ""),
    recurring: !!p["RRULE"],
  };
}

// Devuelve los eventos que se cruzan con [fromMs, toMs).
export function inWindow(ev: AgendaEvent, fromMs: number, toMs: number): boolean {
  const s = ev.allDay ? Date.parse(`${ev.start}T00:00:00-04:00`) : Date.parse(ev.start);
  const e = ev.allDay ? Date.parse(`${ev.end}T00:00:00-04:00`) : Date.parse(ev.end!);
  return s < toMs && e > fromMs;
}
