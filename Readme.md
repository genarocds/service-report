# Service Report

A browser-based service report app for field technicians. It lets you complete a service report, record parts and labor/travel time, capture the customer's signature, attach up to 8 photos, and export the result as PDF or Word (.docx). Reports can be synced to Supabase.

## Features

- Report fields: report number and date, customer and contact details, address, ticket, machine serial number, service type, visit status, reason for call, field engineer, and signer.
- Service types: Contract, In warranty, Installation, Others, Maintenance.
- Visit status: Complete or Return req.
- Parts list (part number, description, quantity) and timelog (date, hours, Labor/Travel).
- Signature pad (touch or mouse).
- Up to 8 photos, resized before use. Photos appear on pages 2 and 3 of the PDF.
- Export to PDF (jsPDF) and Word (docx).
- Missing-field checks, with the option to complete them or continue.
- Works offline: drafts and pending reports are kept on the device and synced when there is a connection.
- Installable as a web app (manifest and service worker).

## Running it

The app is static: `index.html`, `sw.js` and `manifest.webmanifest`. There is no build step.

Serve the folder over HTTP or HTTPS. Opening `index.html` directly from disk will not register the service worker.

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

Libraries (jsPDF, docx, Supabase JS) load from CDNs on first use and are cached by the service worker.

## Configuration

The Supabase project URL and public (anon) key are set in `index.html`. The public key is safe to ship in the browser only if Row Level Security and Storage policies are correctly configured. Never put a `service_role` key in this repository.

Reports are stored in the `service_reports` table, and photos in the `reportes-fotos` Storage bucket.

## Google Calendar agenda

The **Agenda** card lists the next 14 days of appointments from a Google Calendar. Tapping an appointment fills in the date, arrival and finish times (Puerto Rico time), customer (event title), address (location) and, if empty, the reason for call (description). Nothing is saved until the report is generated or the draft is saved as usual.

It is read by the Supabase Edge Function `supabase/functions/calendar-agenda`, which requires a signed-in user:

```bash
supabase secrets set GOOGLE_CALENDAR_ICAL_URL="<secret iCal address of the calendar>"
supabase functions deploy calendar-agenda
```

The secret iCal address is found in Google Calendar under the calendar's settings, in "Secret address in iCal format". Anyone with that link can read the calendar, so keep it out of the repository. Recurring events are shown only on their first date. The last copy of the agenda is kept on the device for offline use.

## Where data is stored on the device

- Draft form and sync queue: `localStorage`.
- Signature and photos: IndexedDB (database `svcreport`). Older values in `localStorage` are migrated automatically.

Clearing site data on the device deletes unsynced drafts and pending reports.

## Project notes

See `CLAUDE.md` for architecture notes, development rules, and the manual test checklist.
