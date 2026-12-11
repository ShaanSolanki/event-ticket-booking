# Event Ticket Booking: build plan

This plan is for the Incubyte TDD kata in `assessment.pdf`. Read the PDF first; this file does not replace it.

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + TypeScript + Express | Express is listed in the brief and stays small enough to show clean layering without framework magic. |
| DB | PostgreSQL 16 (docker compose) + Prisma | Real relational DB, migrations in git, transactions for seat counts. |
| Auth | JWT (access token, 1 day) + bcrypt | The brief asks for token-based auth. Role (`USER` / `ADMIN`) lives on the user row, not in the request body. |
| Validation | zod | One schema per request body; errors map to 400 with field messages. |
| Backend tests | Vitest + Supertest against a separate test database | Tests run against real Postgres so unique indexes, transactions and the race test behave as they do in production. (The brief's "in-memory DB is not sufficient" rule is about the app's own database, not the tests.) Test files run one at a time (`fileParallelism: false`) and `resetDb` truncates every table before each test, so tests cannot leak data into each other and the race test is not flaky. |
| Frontend | Vite + React + TypeScript + Tailwind + React Router + TanStack Query | Tailwind and React are required by the brief; the rest is boring on purpose. |
| Frontend tests | Vitest + React Testing Library + MSW | Test behaviour (button disabled when sold out), not markup. |
| Deploy (bonus) | Render or Railway (API + Postgres), Vercel (SPA) | Free tiers, one URL each. |

## 2. Architecture (backend)

```
src/
  app.ts                 createApp({ now }): express app, no listen (tests import this with a fixed clock)
  server.ts              listen only
  config.ts              env parsing with zod, fails fast
  http/
    routes/              thin: parse -> call service -> send result (auth, events, bookings, health)
    middleware/          requireAuth (+ callerOf), requireAdmin, errorHandler
    validate.ts          parseInput(schema, input) -> typed value or 400 VALIDATION_FAILED
  domain/
    errors.ts            DomainError subclasses; errorHandler maps each to an HTTP status in one table
    auth/                authService, authSchemas, userRepo, passwords, tokens
    events/              eventService, eventRepo, eventSchemas, eventTypes
    bookings/            bookingService, bookingRepo, bookingSchemas, bookingTypes
  db/                    prisma.ts (client + pingDatabase), errors.ts (P2002 / P2003 / P2025 helpers)
  generated/prisma/      Prisma client (git-ignored, rebuilt by `prisma generate`)
tests/
  health auth accessControl events search bookings addSeats myBookings cancel (.test.ts)
  helpers/               resetDb, factories (makeUser, makeAdmin, makeEvent, makeBooking, authHeader)
```

Rules: routes never touch Prisma directly; services never see `req`/`res`. That split is the SOLID story for the interview.

Services are built by factories that take their dependencies (`createEventService({ now })`, `createBookingService({ now })`), and `createApp` builds each one once. Repos return *outcomes* (`booked`, `event-started`, `not-enough-seats`, ...) and the service turns each into the right DomainError, so business decisions stay in the service even when the check has to run inside a database transaction.

Comments (the brief asks for "meaningful comments"): explain *why*, not *what*. Every service function gets a short doc comment naming the business rule it enforces. Non-obvious choices get a one-line reason where they happen, for example the conditional `UPDATE`, the price snapshot and the delete policy. Don't write comments that repeat the code.

## 3. Data model

- **User**: id (uuid), name, email (unique, stored trimmed and lower-case), passwordHash (bcrypt, cost 10), role (USER / ADMIN, default USER), createdAt
- **Event**: id (uuid), code (unique, stored trimmed and upper-case), name, venue, category (enum: CONCERT, CONFERENCE, SPORTS, THEATRE, OTHER), startsAt (timestamptz, indexed), pricePaise (int, CHECK >= 0), seatsAvailable (int, CHECK >= 0), createdAt, updatedAt
- **Booking**: id (uuid), userId (FK, RESTRICT), eventId (FK, RESTRICT), tickets (int, CHECK >= 1), unitPricePaise (int, CHECK >= 0), totalPaise (**BIGINT**, CHECK = unitPricePaise × tickets), status (CONFIRMED / CANCELLED), bookedAt, cancelledAt (null until cancelled); indexes on (userId, bookedAt) and (eventId, status)

Money is stored as integer paise (`pricePaise` / `unitPricePaise` / `totalPaise`), never as floats; the UI converts paise to rupees for display. The price is copied onto the booking at booking time, so a later price edit does not change old bookings.

`totalPaise` is BIGINT because the largest price (₹1,00,000) times the most seats (1,00,000) is 10¹² paise, which overflows a Postgres INTEGER. The API sends it as a JSON number, which is exact up to about 9 × 10¹⁵.

Limits enforced by validation: price 0 to 10,000,000 paise (₹1,00,000); seats 0 to 100,000; name up to 120 characters, venue up to 160; code 3 to 30 letters, digits or dashes; password 8 to 72 characters (bcrypt ignores bytes past 72).

The CHECK constraints are hand-written into the migrations (Prisma cannot express them), so the database refuses bad data even if the app has a bug.

## 4. Business rules, and the test that proves each one

| Rule | Implementation | Test |
|---|---|---|
| Protected routes (the PDF marks every event and booking route "Protected") | `requireAuth` on all `/api/events*` and `/api/bookings*` routes; only `/api/auth/*` is public | no token or a bad token on `GET /api/events`, `GET /api/events/search`, book, `GET /api/bookings/me` -> 401 |
| Upcoming events only | list and search both filter `startsAt > now()` (injected clock); list sorted by `startsAt` ascending | a past event is in the DB but absent from both list and search; order asserted |
| Unique event code | DB unique index on the upper-cased code; service maps P2002 to `409 EVENT_CODE_TAKEN`; same on update | create with the same code in another letter case -> 409; update B to A's code -> 409 |
| Unique email | DB unique index on the lower-cased email; P2002 -> `409 EMAIL_TAKEN` | register twice, second time in another letter case -> 409 |
| Events start in the future | service compares the new `startsAt` with the injected clock on create and update | a start time before "now" -> 400 naming `startsAt` |
| Tickets: integer >= 1 and <= seats | zod `int().min(1)`, JSON numbers only; seat check in the conditional UPDATE | 0, -1, 1.5, "2", null, missing -> 400; more than left or sold out -> `409 NOT_ENOUGH_SEATS`; `seatsAvailable` unchanged every time |
| No past events | the conditional UPDATE requires `startsAt > now` (injected clock); an event starting exactly now has started | past event and "starts now" -> `409 EVENT_STARTED` |
| Race-safe seat count | `UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - n WHERE id = ? AND "startsAt" > now AND "seatsAvailable" >= n RETURNING "pricePaise"` inside the booking transaction; no row back -> re-read to report why | 10 parallel bookings for 5 seats -> exactly five 201s. This test failed 3/3 against the earlier read-then-write version, and passes against this one. |
| Booking record | stores user, event, tickets, unit price (taken from the same UPDATE's RETURNING row), total, bookedAt from the clock, status | response + DB row asserted; My Bookings still shows the old price after the event price changes |
| Cancel: owner only, before start, once | inside one transaction: 404 / 403 (admins too) / 409 already cancelled / 409 started, then a conditional `updateMany WHERE status = CONFIRMED`; seats are returned only if that update changed the row | one test per rule, plus a deterministic race test: a rival transaction holds an uncommitted cancel and the API request blocks on its row lock, then must answer 409 without returning seats twice |
| Admin only | `requireAuth` + `requireAdmin` listed on each route | USER on POST/PUT/DELETE/add-seats -> 403; no token -> 401; data unchanged |
| Add seats: integer >= 1 | zod `int().min(1)`, JSON numbers only; atomic `seats = seats + n` | 0, -1, 1.5, "50", missing -> 400 and `seatsAvailable` unchanged; valid request adds exactly n |
| Delete event with bookings | 409 `EVENT_HAS_BOOKINGS` while any booking is confirmed; otherwise the event and its cancelled bookings are deleted in one transaction. The RESTRICT foreign key turns a booking that sneaks in between the check and the delete into 409 too | confirmed booking -> 409 and nothing deleted; only cancelled bookings -> 204 and all gone |

Inject the clock (`now: () => Date`) into services so the time rules can be tested without sleeping.

A test that passes the moment it is written is committed as "(green on arrival)", with the reason in the message. Where it guards a branch, break that branch locally to prove the test can fail, then restore it. Never fake a red.

**Our choices where the PDF is silent** (say so in the README):
- Deleting an event that has confirmed bookings returns 409. Its cancelled bookings are deleted with it.
- Cancelling someone else's booking returns 403 (not 404), and admins cannot cancel other people's bookings either.
- `tickets` and `seats` must be JSON integers, so the string `"2"` is rejected.
- Search, like the list, shows upcoming events only. An event starting exactly now counts as started.
- Events can only be created or rescheduled with a start time in the future.
- Event codes and emails are compared ignoring letter case.
- PUT replaces the whole event: the body must contain every field.
- Login gives the same 401 (and takes about as long) for an unknown email as for a wrong password, so accounts cannot be discovered.
- Register returns a token too, so the frontend can log the user in straight away.
- My Bookings includes `canCancel`, computed with the same rule as cancel, so the UI shows Cancel exactly when it would succeed.
- Seats can still be added to an event that has started (not tested either way).
- Each event reports its `capacity` (seats left + confirmed tickets), derived rather than stored, so the seat meter can show "128 / 400 left".

## 5. API contract and error shape

Every error has the same shape, produced by one `errorHandler` with one table mapping each DomainError class to a status:

```json
{ "error": { "code": "NOT_ENOUGH_SEATS", "message": "Only 3 seats are left for this event.", "details": { "seatsAvailable": 3 } } }
```

Validation errors use `400 VALIDATION_FAILED` with `details.fields` mapping each bad field to its message; a body that is not JSON is `400 INVALID_JSON`; anything unexpected is a logged `500 INTERNAL_ERROR` with no internals.

| Method and path | Who | Body or query | Success | Errors |
|---|---|---|---|---|
| POST /api/auth/register | public | `{ name, email, password }` | 201 `{ token, user }` | 400, 409 EMAIL_TAKEN |
| POST /api/auth/login | public | `{ email, password }` | 200 `{ token, user }` | 400, 401 INVALID_CREDENTIALS |
| GET /api/events | logged in | none | 200 `{ events }` (upcoming, soonest first) | 401 |
| GET /api/events/search | logged in | query: `name`, `venue`, `category`, `from`, `to` (ISO date-times with a zone), `minPrice`, `maxPrice` (paise); all optional, combined with AND, ranges inclusive | 200 `{ events }` | 400 (also when from > to or min > max), 401 |
| POST /api/events | admin | full event | 201 `{ event }` | 400, 401, 403, 409 EVENT_CODE_TAKEN |
| PUT /api/events/:id | admin | full event | 200 `{ event }` | 400, 401, 403, 404 EVENT_NOT_FOUND, 409 EVENT_CODE_TAKEN |
| DELETE /api/events/:id | admin | none | 204 | 401, 403, 404, 409 EVENT_HAS_BOOKINGS |
| POST /api/events/:id/add-seats | admin | `{ seats }` | 200 `{ event }` | 400, 401, 403, 404 |
| POST /api/events/:id/book | logged in | `{ tickets }` | 201 `{ booking }` | 400, 401, 404, 409 EVENT_STARTED, 409 NOT_ENOUGH_SEATS |
| GET /api/bookings/me | logged in | none | 200 `{ bookings }`, newest first, each with `event` and `canCancel` | 401 |
| POST /api/bookings/:id/cancel | the booking's owner | none | 200 `{ booking }` | 401, 403 FORBIDDEN, 404 BOOKING_NOT_FOUND, 409 BOOKING_ALREADY_CANCELLED, 409 EVENT_STARTED |
| GET /api/health | public | none | 200 `{ status: "ok", database: "up" }` | 500 |

A full event (the body of POST and PUT) is `{ code, name, venue, category, startsAt, pricePaise, seatsAvailable }`. Every event the API returns also has `id`, `createdAt`, `updatedAt` and `capacity`: seats left plus tickets in confirmed bookings, for the UI's seat meter. Capacity is derived on read (one grouped query per list), not stored, because PUT may set `seatsAvailable` directly and a stored total would drift from the bookings. `user` is `{ id, name, email, role }`. Dates are ISO strings in UTC.

## 6. UI direction: "box office", not "SaaS dashboard"

The idea is a real venue box office: printed tickets, departure-board numbers, and a clear sense of how many seats are left. Every visual choice has to come from that idea, not from a template.

**Avoid (this is what makes UI look AI-made):** purple/indigo gradients, glassmorphism, a hero with a blurred blob, every card `rounded-2xl shadow-lg`, emoji as icons, "Welcome back! 👋", three identical feature cards, Inter everywhere, grey-on-grey low-contrast text, spinners instead of skeletons, centered layouts that waste the screen.

**Colour** (checked for contrast; ink on paper is about 15:1):

| Token | Hex | Use |
|---|---|---|
| paper | `#F4F0E6` | page background (warm, like ticket stock) |
| card | `#FBF9F3` | ticket surface |
| ink | `#16171B` | text, primary buttons |
| ink-2 | `#5A5852` | secondary text (about 6.5:1 on paper) |
| rule | `#D9D3C4` | hairlines, perforations |
| signal | `#C2410C` | the only loud colour: "few seats left", destructive actions, focus ring |
| go | `#2F6B4F` | confirmed status, seats-available meter |
| category tints | concert `#E9D8C4`, conference `#D6DEE6`, sports `#D9E4D2`, theatre `#E6D3D8`, other `#E4E1DA` | small category stamp only, always with ink text |

Rule of one: on any screen only one thing uses `signal`. Dark mode is optional; if you add it, swap paper and ink and drop the tints by 60%. Don't just invert.

**Type**
- Display: **Big Shoulders Display** (condensed, stadium signage), for event names and page titles, in uppercase only at large sizes.
- Body: **Public Sans**, 15-16 px, line-height 1.5.
- Numbers: **JetBrains Mono** with `tabular-nums`, for prices, seats, dates, booking IDs and event codes.
- Scale: 12 / 14 / 16 / 20 / 28 / 44 / 64. Nothing else.

**Layout and components**
- 8 px spacing grid. Max content width 1200 px with a left-aligned 12-column grid, not centred text.
- **Event card = ticket stub.** Main part on the left (category stamp, name, venue, date as `SAT 14 FEB · 19:30`); a perforated divider (dashed border + two half-circle notches); a stub on the right with the price and the Book button. Corners are 4 px, not pill-shaped.
- **Seat meter:** a thin bar plus "128 / 400 left" in mono. It turns `signal` under 10% and shows "Sold out" printed diagonally like a stamp.
- **Book flow:** a side sheet, not a centred modal. It has a ticket count stepper (−/+ with keyboard support, clamped to 1..seats), a live total, and one primary button. After booking, show the booking as a printed ticket with its code.
- **My Bookings:** a ledger table (mono numbers, status chips) that becomes stacked cards on mobile. The Cancel button only appears when cancelling is allowed, with a confirm step that names the event.
- **Search/filter:** a sticky filter bar (name/venue text, category chips, date range, price range), with filters stored in the URL query so results can be shared.
- **Admin:** the same visual language plus a dense table with inline "add seats". Forms validate on blur and show the server's error text.
- **States** are designed, not left blank: skeleton tickets while loading, a sentence plus action when empty ("No events match 'jazz' in Pune. Clear filters"), an inline error with retry.
- **Motion:** 150-200 ms ease-out for opening the sheet and the hover lift on cards; respect `prefers-reduced-motion`.
- **Accessibility:** semantic HTML, labelled inputs, a visible focus ring in `signal`, disabled buttons that also say why ("Sold out", "Started"), and full keyboard use of the stepper and the sheet.

## 7. TDD and commit rhythm

For every rule in section 4:
1. `test: <rule> (red)` adds a failing test only. Run it and see it fail.
2. `feat: <rule> (green)` adds the smallest code that passes.
3. `refactor: <what>` only when there is something to clean up.

The frontend gets the same loop for its key behaviours: Book is disabled when the event is sold out or started, the stepper stays within 1..seats, and Cancel shows only when cancelling is allowed.

Commit messages describe intent, not "update files". Never squash: the red/green history is part of what gets graded.

**AI co-author trailer, exactly as the assessment shows.** Put it on every commit where AI helped: two empty lines at the end of the message, then the trailer, spelled `Co-authored-by:`:

```
feat: book tickets with a race-safe seat update (green)

Claude wrote the conditional UPDATE; I checked the rowcount handling.


Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>
```

By default git squeezes the two empty lines into one, so write the message to a file and commit with `git commit --cleanup=verbatim -F <file>`. Git still reads the trailer, and GitHub shows the co-author.

## 8. Build order

Each step ends with all tests green and an app that runs:

1. Scaffold: `git init`, monorepo, docker compose (dev + test Postgres), Prisma, Vitest harness with `resetDb`, health-check test (red, then green)
2. Auth: register, login, `requireAuth`, `requireAdmin`
3. Events: create, update, delete, the unique code rule, the delete policy
4. List and search: upcoming only, behind auth
5. Booking: ticket rules, no past events, price snapshot, race-safe seat update
6. Add seats, My Bookings, cancel
7. Backend refactor pass plus coverage
8. Frontend that works end to end (design tokens, base components, screens, RTL tests)
9. Visual polish and accessibility
10. Seed, README, test report, deploy, final check against the PDF

## 9. Deliverables checklist

- [ ] New repo (no code reused from an earlier kata), first commit dated after the day the assessment was received. Submit as a public GitHub link, or as a git bundle (`git bundle create <full-name>.bundle --all`, then `git bundle verify <full-name>.bundle`).
- [ ] README: what it is, architecture sketch, setup for backend and frontend (docker compose up, migrate, seed, dev), env vars, design decisions (seat locking, price snapshot, delete policy, the other choices from section 4), screenshots, test report, live links, and a **My AI Usage** section written honestly by you: which AI tools, how you used them, and your reflection on how AI changed your workflow
- [ ] `prompts/` at the repo root: **every** AI session used for this kata, exactly as the tool exports or saves it (.md, .json, .jsonl, .txt, or public share links). Do not summarise, edit or convert it. The only allowed changes are redacting credentials, personal information and local file paths. If a tool can't export, paste the full conversation into a file and name the tool.
- [ ] Test report: `vitest --coverage` output saved to `docs/test-report.md` plus a coverage summary
- [ ] Seed script: 1 admin, 2 users, about 12 events across all categories and several cities, including one sold out and one in the past (the past one must not appear in the list or search)
- [ ] `.gitignore` keeps `assessment.pdf`, `job-description.pdf` and `PROMPTS.md` out of the repo (already done)
- [ ] Bonus: deployed API + SPA
