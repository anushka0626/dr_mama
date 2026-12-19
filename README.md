# Dr Mama local pilot

Use Docker Desktop with Linux containers and Node 22.20 or newer. Start the API in one terminal from the project root.

```powershell
Set-Location services/api
npm.cmd ci
npm.cmd run setup
npm.cmd start
```

Setup creates the ignored root .env on first run, starts a dedicated PostgreSQL 17/PostGIS 3.5 database on 127.0.0.1:54329, and applies pending SQL migrations. Keep .env with the local volume. Setup is safe to repeat. The API uses a read-only directory role. The existing Windows database is separate.

In another terminal from the project root run

```powershell
Set-Location apps/patient
npm.cmd ci
npm.cmd run web
```

After initial installation skip both npm ci commands. Visit [the preview](http://localhost:8094) and [API health](http://127.0.0.1:4100/health). Both servers are local. Stop the foreground servers with Ctrl+C and run `docker compose stop db` at the root to pause PostgreSQL. The volume retains records.

## Local patient sign-in

Open the settings gear, then **Sign in or register**. Use fictional details only. Enter a ten-digit test mobile number starting with 6–9. The app displays the six-digit mock code on screen. New users enter a name after verification. Returning users go directly to their account. Discovery remains available to guests.

The simulator sends no SMS. Anyone who enters a number can read its code and access or delete that demo account. Never use real patient data. The routes are disabled when NODE_ENV is production. OTPs are held in API memory, expire after five minutes, allow five attempts and have a 30-second resend delay. An API restart invalidates pending codes.

The patient_auth role writes to a separate PostgreSQL schema. Sessions expire after seven days and are revoked on logout. The local browser uses an HttpOnly cookie. Android uses Expo SecureStore. Favourites and recent activity are scoped to the guest or account on the current device. Deletion removes the account and its sessions and clears its activity on the deleting device.

For an existing checkout run `npm run migrate` in services/api, restart the API and run `npm ci` in apps/patient before starting Expo. Keep the API on loopback and open the web app at http://localhost:8094.

## Family profiles

Sign in with fictional data, then open **Settings → Family profiles**. Every account has a Self profile. Editing its name updates the account name. Add a parent, child, spouse or other family member, then use **Select** to make them the active patient. The home screen shows the selected name and opens the switcher. The selection persists across sessions on that account. Removing the active member returns the selection to Self.

Only the name and relationship are required. Date of birth, gender, blood group, address, emergency mobile, medical notes and a square thumbnail are optional. Profiles are stored in local PostgreSQL. The mock OTP system gives anyone with the number access to these records. **Do not enter real personal details, health information or photos.**

Migration 007 creates profiles for existing accounts and adds a trigger for future registrations. The family routes require a valid session and matching X-Account-Id header. GET and POST use /api/auth/family. PUT and DELETE target /api/auth/family/{id}. POST /api/auth/family/{id}/activate changes the selection. Account deletion cascades to profiles. Discovery favourites and recent listings stay at the account level. Each patient has separate appointments, records and reminders.

## Demo appointments

Open a doctor's profile → **Book appointment**. Guests may pick a time before signing in. After sign-in, choose the patient and review the clinic and time before confirming. **My appointments** is available from the home calendar icon or Settings. It shows upcoming, past and cancelled visits for the whole account. Rescheduling keeps the clinic and patient. Cancelling or moving a visit releases its old slot. Removing a family member requires cancelling their upcoming appointments first. Deleting a profile or account removes its appointment history.

Migration 008 creates local schedules for the 17 imported clinic listings. This is a simulation with no clinic integration, SMS, billing or teleconsultation. The PDF does not establish working days or availability. The demo assumes Monday–Saturday, one appointment per 15-minute interval, and a rolling 14-day window including today in Asia/Kolkata. The UI shows only dates and times still available. Past means the scheduled start has passed, without implying a completed consultation.

The weekly rows in `clinic_schedule` use ISO weekday numbers (1 Monday through 7 Sunday) and minutes since midnight. A listing can have multiple windows in a day. Add a listing ID and local date to `clinic_closures` to block new slots on a holiday. Changes to schedules do not cancel existing appointments. PostgreSQL enforces one active reservation per doctor and per patient at a given time, including doctors with multiple clinics.

- GET `/api/providers/:id/slots` returns available UTC timestamps and the slot duration. No patient identities are exposed.
- GET and POST `/api/auth/appointments` list and create bookings. POST takes listing, member and start from the selected slot.
- POST `/api/auth/appointments/:id/reschedule` takes start and revision. POST `/api/auth/appointments/:id/cancel` takes revision. Stale changes or slot conflicts return 409. The authenticated routes use the same session and account header as family profiles.

## Health records and reminders

Run `npm.cmd run migrate` in services/api to apply migration 009 and install the updated dependencies in apps/patient with `npm.cmd ci`. Restart both servers. Use fictional data only. The local demo uses mock OTP and stores attachments in PostgreSQL.

Sign in and open **Health records**. Check the selected patient before adding information. **Switch patient** opens family profiles.

- **History** shows profile notes, past bookings and visits you enter. A past booking alone does not establish that a visit took place.
- **Prescriptions** accepts existing PDF, JPEG or PNG files up to 5 MiB each. The app does not issue prescriptions or infer doses.
- **Follow-ups** lets you set a dated reminder. To reserve a slot, complete the separate booking flow and confirm the clinic and time.
- **Medicines** supports one to four daily times for up to 90 days. Enter times in 24-hour format using India time. You can mark a dose taken or skipped and undo that choice.

Enable notifications on each device. The alert text omits patient and medicine names. Web alerts require an open, running tab with notification permission. Native scheduling queues the next 60 reminders on iOS or 400 on Android across the account. Reopen the app to refresh the queue. Device settings may delay or suppress delivery.

Routes under `/api/auth/care` require a session and matching account header. Removing a record preserves its reminders. Removing a schedule deletes its log. Deleting a profile deletes its records, attachments and schedules.

## Patient discovery

Run `npm run migrate` in services/api and restart the API after updating. Install the updated patient dependencies with `npm ci` in apps/patient. The location picker supports manual selection or a one-time foreground GPS fix. GPS selects both pilot areas using `area=pilot`. Coordinates stay in app memory. Select a manual area to clear them. Favourites are saved per listing on this device.

Distances are straight-line estimates to named landmarks. The sources for the nine mapped listings are recorded in migration 005 and facilities.geo_source. OpenStreetMap-based landmarks via Mapcarta are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Listings without coordinates sort last in nearest mode and are omitted by a radius filter. Google Maps search and directions use the full clinic address. WhatsApp and system sharing let users review clinic details before sending.

Hours are historical time windows in Pune local time. Where meridiems were omitted, the migration interprets 10 to 2.30pm as morning to afternoon, and 5.30 to 8.30pm as evening. No working days, live availability or spoken languages were supplied. Languages are stored as codes such as mr, hi and en on providers. Unlisted languages never match an explicit language filter.

In apps/patient run `node --experimental-strip-types --test discovery.test.mjs` for the filter and distance checks.

## Marathi voice search

The Express API mounts the voice module from `ai-voice` (5f60604) under `/api/voice`. The patient client adapts the speech service to Expo SDK 55 with `expo-audio`. Both directory and voice requests use the same API origin on port 4100. Install dependencies with `npm.cmd ci` in both services/api and apps/patient, apply migration 010 via `npm.cmd run migrate` in services/api, then restart both servers.

Open **Speak now** to record up to 30 seconds, or type a phrase such as “कात्रजमध्ये गुडघा दुखतो”. Review the words, location and specialty before opening results. Leaving the screen stops playback and discards an unfinished recording. If the service flags an emergency the app offers a call to 108 and skips directory lookup. This is a discovery tool and cannot reliably detect emergencies or diagnose illness.

- Local setup defaults to `VOICE_MOCK_MODE=true`. The mock accepts audio and returns a fixed transcript and silent WAV. Typed or edited text goes through local keyword matching. Use fictional examples.
- To try live speech, set `VOICE_MOCK_MODE=false` and `SARVAM_API_KEY` in the ignored root `.env`, then restart the API. Keep the key server-side. Live mode sends audio and text to Sarvam. A missing key selects mock mode. Check `GET /api/voice/status` for sample, silent and external flags. Keep this unauthenticated demo server private.
- The client uses `POST /api/voice/stt`, `/analyze` and `/tts` with Marathi playback at 0.9 pace. Search reuses `GET /api/providers` with catalog IDs. Ophthalmologist maps to Eye surgeon. Missing pilot specialties have empty results. Katraj and Bibwewadi are recognized directly. Pune or an unspecified area uses the selected locality.
- Run the API and browser test suites in mock mode. The voice browser tests use synthetic audio. Test live transcription, playback, and microphone permission separately on a device before a pilot.

### One-turn recommendations

Voice search gives one reply without follow-up questions. The model or local matcher selects a specialty. The app adds a fixed bilingual visit-preparation tip and the first matching directory listing, preferring the requested area. It labels alternatives in the other pilot area. Directory order does not indicate clinical quality or availability. Scores below 0.6 use a general physician fallback. This is a demo threshold without clinical validation. The reply contains no diagnosis or treatment advice.

## Directory API

- GET /api/catalog returns bilingual areas and specialties.
- GET /api/providers?area=0&kind=doctor&q=Jadhav searches Katraj. Use area=1 for Bibwewadi. Kind accepts all, doctor or hospital. Optional specialty takes a numeric ID. Search accepts up to 120 characters.
- GET /api/providers/10 returns one listing.
- GET /api/providers?ids=10,11 returns up to ten listings in recent-view order.

Migration 003 hides the original sample doctors and adds 17 clinic listings for 16 doctors from a May 2020 directory. The two standalone hospital cards remain fictional. Migration 004 assigns one random demo fee of ₹300–800 per listing. Real fees remain unknown. Verify contact numbers, hours and addresses before public use.

### Local contact import

The original PDF and phone numbers are excluded from Git. Place the original file at `docs/Listofdoctor.pdf`, install PyMuPDF with `python -m pip install pymupdf` and run `npm run contacts` in services/api after setup. The importer matches the pilot addresses, doctor names and source pages. Only the detail endpoint includes phone numbers. Call buttons open the dialer using India’s prefix for mobile numbers and Pune’s area code for eight-digit numbers. Seven-digit numbers are shown as printed with a warning. Without the PDF import, the directory works without calling.

### Address review

The clinic address determines the pilot area. Bibvewadi and Bibwewadi refer to the same area here. Pages 3 and 127 list Dhankawadi as the locality but explicitly place Sai Sneh Hospital in Katraj. Their PIN codes differ and were retained as printed. Page 128 lists Datt Memorial Hospital in Katraj with Bibvewadi as locality. Dr Sandip E Jadhav has one doctor record and two Katraj listings. His additional Shatayn Hospital entry on page 128 was excluded pending review because the address says Balagi Nagar. Page 145 places Sangam Hospital in Bibvewadi despite the broader Satara Road locality. Page 74 continues on page 75. The repeated address appendix was used for cross-checking only.

Run `npm.cmd test` in services/api with the seeded database running. Run `npm.cmd test` and `npm.cmd run test:ui` in apps/patient with both servers running and Chrome installed.
