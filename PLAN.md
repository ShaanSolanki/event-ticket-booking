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
  app.ts                 express app, no listen (tests import this)
  server.ts              listen only
  config.ts              env parsing with zod, fails fast
  http/
    routes/              thin: parse -> call service -> map result
    middleware/          requireAuth, requireAdmin, errorHandler
  domain/
    errors.ts            DomainError subclasses -> HTTP status in one place
    events/              eventService.ts, eventRepo.ts, eventSchemas.ts
    bookings/            bookingService.ts, bookingRepo.ts
    auth/                authService.ts, passwords.ts, tokens.ts
  db/prisma.ts
tests/
  auth.test.ts events.test.ts search.test.ts bookings.test.ts cancel.test.ts
  helpers/               resetDb, makeUser, makeAdmin, makeEvent, authHeader
```

Rules: routes never touch Prisma directly; services never see `req`/`res`. That split is the SOLID story for the interview.

Comments (the brief asks for "meaningful comments"): explain *why*, not *what*. Every service function gets a short doc comment naming the business rule it enforces. Non-obvious choices get a one-line reason where they happen, for example the conditional `UPDATE`, the price snapshot and the delete policy. Don't write comments that repeat the code.

## 3. Data model

- **User**: id, name, email (unique), passwordHash, role, createdAt
- **Event**: id, code (unique), name, venue, category (enum: CONCERT, CONFERENCE, SPORTS, THEATRE, OTHER), startsAt (timestamptz), pricePaise (int, CHECK >= 0), seatsAvailable (int, CHECK >= 0), createdAt, updatedAt
- **Booking**: id, userId, eventId, tickets, unitPricePaise, totalPaise, status (CONFIRMED / CANCELLED), bookedAt, cancelledAt

Money is stored as integer paise (`pricePaise` / `unitPricePaise` / `totalPaise`), never as floats; the UI converts paise to rupees for display. The price is copied onto the booking at booking time, so a later price edit does not change old bookings.

## 4. Business rules, and the test that proves each one

| Rule | Implementation | Test |
|---|---|---|
| Protected routes (the PDF marks every event and booking route "Protected") | `requireAuth` on all `/api/events*` and `/api/bookings*` routes; only `/api/auth/*` is public | no token or a bad token on `GET /api/events`, `GET /api/events/search`, book, `GET /api/bookings/me` -> 401 |
| Upcoming events only | list and search both filter `startsAt > now()` (injected clock); list sorted by `startsAt` ascending | a past event is in the DB but absent from both list and search; order asserted |
| Unique event code | DB unique index + service maps P2002 to `409 EVENT_CODE_TAKEN`; same on update | create twice -> 409; update B to A's code -> 409 |
| Tickets: integer >= 1 and <= seats | zod `int().min(1)`; seat check inside the transaction | 0, -1, 1.5, "2", more than available -> 400/409 and `seatsAvailable` unchanged |
| No past events | service compares `startsAt` with an injected clock | event 1 minute ago -> 409 `EVENT_STARTED` |
| Race-safe seat count | `UPDATE "Event" SET seats = seats - $n WHERE id = $id AND seats >= $n` inside `$transaction`, check rowcount | 10 parallel bookings for 5 seats -> exactly 5 succeed |
| Booking record | stores user, event, tickets, unit price, total, bookedAt, status | response + DB row asserted |
| Cancel: owner only, before start, once | 403 for other user, 409 if started, 409 if already cancelled; seats returned in the same transaction | four separate tests |
| Admin only | `requireAdmin` middleware | USER on POST/PUT/DELETE/add-seats -> 403 |
| Add seats: integer >= 1 | zod `int().min(1)`; atomic `seats = seats + $n` | 0, -1, 1.5, "50" -> 400 and `seatsAvailable` unchanged; valid request adds exactly n |
| Delete event with bookings | reject with 409 while confirmed bookings exist (explain the choice in README) | test |

Inject the clock (`now: () => Date`) into services so the time rules can be tested without sleeping.

**Our choices where the PDF is silent** (say so in the README): deleting an event that has confirmed bookings returns 409; cancelling someone else's booking returns 403 (not 404); `tickets` and `seats` must be JSON integers, so the string `"2"` is rejected; search, like the list, shows upcoming events only.

## 5. API error shape

```json
{ "error": { "code": "NOT_ENOUGH_SEATS", "message": "Only 3 seats left for this event.", "details": {} } }
```

Use one `errorHandler` and one table mapping each DomainError to a status.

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
