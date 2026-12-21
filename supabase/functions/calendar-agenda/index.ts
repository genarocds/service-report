// Edge Function: devuelve las citas del calendario de Google como JSON.
// Requiere sesión de Supabase (verify_jwt por defecto). La dirección secreta
// iCal se guarda como secreto del proyecto, nunca en el repositorio:
//   supabase secrets set GOOGLE_CALENDAR_ICAL_URL="https://calendar.google.com/calendar/ical/.../basic.ics"
// Parámetros: ?from=YYYY-MM-DD&to=YYYY-MM-DD (hora de Puerto Rico, ambos incluidos).

import { AgendaEvent, inWindow, parseIcs, TZ } from "./ics.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Medianoche de un día YYYY-MM-DD en Puerto Rico (UTC-04:00, sin horario de verano).
const startOfDay = (d: string) => Date.parse(`${d}T00:00:00-04:00`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return json({ error: "Método no permitido" }, 405);

  const url = new URL(req.url);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  const from = url.searchParams.get("from") ?? today;
  const to =
    url.searchParams.get("to") ??
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + 14 * 864e5));
  if (!DAY.test(from) || !DAY.test(to)) return json({ error: "Fechas en formato YYYY-MM-DD" }, 400);

  const fromMs = startOfDay(from);
  const toMs = startOfDay(to) + 864e5; // incluye todo el día "to"
  if (!(toMs > fromMs) || toMs - fromMs > 62 * 864e5) {
    return json({ error: "Rango no válido (máximo 62 días)" }, 400);
  }

  const icalUrl = Deno.env.get("GOOGLE_CALENDAR_ICAL_URL");
  if (!icalUrl) return json({ error: "Calendario no configurado" }, 500);

  let text: string;
  try {
    const res = await fetch(icalUrl, { redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = await res.text();
  } catch {
    // No se devuelve la URL ni el detalle del error: contienen el enlace secreto.
    return json({ error: "No se pudo leer el calendario" }, 502);
  }

  const events: AgendaEvent[] = parseIcs(text)
    .filter((ev) => inWindow(ev, fromMs, toMs))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

  return json({ from, to, timezone: TZ, fetchedAt: new Date().toISOString(), events });
});
