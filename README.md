# Box Office: event ticket booking

A full-stack event ticket booking system, built test-first for the Incubyte TDD kata. People sign up, browse and search upcoming events, book tickets and cancel them; admins create, edit and delete events and add seats.

![Upcoming events, shown as ticket stubs](docs/screenshots/events.png)

- **backend/**: REST API in Node.js 24, TypeScript, Express 5, Prisma 7 and PostgreSQL 16. Tested with Vitest and Supertest against a real Postgres test database.
- **frontend/**: single-page app in React 19, TypeScript, Vite, Tailwind CSS 4, React Router and TanStack Query. Tested with Vitest, React Testing Library and MSW.

**Live links:** not deployed yet.

## What it does

| Everyone (logged in) | Admins |
|---|---|
| Register and log in (JWT) | Create an event (code, name, venue, category, start time, price, seats) |
| See upcoming events, soonest first | Edit an event (full replacement) |
| Search by name, venue, category, date range and price range; the filters live in the URL | Delete an event that has no confirmed bookings |
| Book 1 or more tickets in a side sheet with a live total | Add seats to an event |
| See their bookings, with the amount paid and the status | |
| Cancel a booking before the event starts | |

## Architecture

```
 Browser (React SPA)                               API (Express)                          PostgreSQL 16
┌──────────────────────────┐   JSON over HTTP   ┌──────────────────────────────┐   SQL   ┌──────────────┐
│ pages/   screens         │  Bearer JWT        │ http/routes      parse input,│         │ User         │
│ events/  bookings/ admin/│ ─────────────────► │                  call service│         │ Event        │
│ api/client  one fetch    │                    │ http/middleware  auth, errors│         │ Booking      │
│   wrapper, ApiError      │ ◄───────────────── │ domain/*/service  the rules  │ ──────► │  CHECKs,     │
│ TanStack Query cache     │  {error:{code,     │ domain/*/repo    Prisma only │         │  unique and  │
│ ui/  design system       │   message,details}}│ db/              client      │         │  FK indexes  │
└──────────────────────────┘                    └──────────────────────────────┘         └──────────────┘
```

The backend has three layers, and each knows only the one below it:

- **Routes** parse and validate input with zod, call one service function, and send the result. They never touch Prisma.
- **Services** hold the business rules. They throw domain errors (`ConflictError`, `NotFoundError` and so on) and never see `req` or `res`. The current time is passed in (`now: () => Date`), so time rules are tested without sleeping.
- **Repositories** are the only code that talks to Prisma.

One error handler maps each domain error class to a status code, so every error leaves the API in the same shape: `{ "error": { "code", "message", "details" } }`. The full endpoint table is in [PLAN.md section 5](PLAN.md#5-api-contract-and-error-shape).

The frontend keeps server data in TanStack Query. A booking, cancel or admin change invalidates the `events` and `bookings` queries, so seat counts are fresh everywhere. The search filters live in the URL, so a search survives a reload and can be shared.

## Run it locally

Prerequisites: Node.js 20 or later, and Docker.

```bash
npm install                       # installs backend and frontend (npm workspaces)
npm run db:up                     # starts dev Postgres (port 5442) and test Postgres (port 5443)
cp .env.example backend/.env      # local settings; the defaults match docker-compose.yml
npm run db:generate -w backend    # generates the Prisma client
npm run db:migrate -w backend     # applies the migrations to the dev database
npm run db:seed -w backend        # demo data (replaces everything in the dev database)
npm run dev:backend               # API on http://localhost:4000
npm run dev:frontend              # app on http://localhost:5173
```

Demo accounts created by the seed:

| Role | Email | Password |
|---|---|---|
| Admin | admin@example.com | admin-pass-123 |
| User | asha@example.com | asha-pass-123 |
| User | ravi@example.com | ravi-pass-123 |

The seed creates 12 upcoming events across every category and several cities. One is sold out, one has under 10% of its seats left, and one is free. There is also one event that has already happened: it does not appear in the list or in search, but Asha's booking for it shows as Past in My Bookings. Dates are relative to when the seed runs, so the demo never goes stale. The seed refuses to run against a non-local database unless `ALLOW_REMOTE_SEED=1` is set.

### Environment variables

| Variable | Where | Purpose | Default in `.env.example` |
|---|---|---|---|
| `DATABASE_URL` | backend | Postgres the API uses | dev database on port 5442 |
| `TEST_DATABASE_URL` | backend tests | Postgres the tests use; it must contain "test", or the reset helper refuses to truncate it | test database on port 5443 |
| `JWT_SECRET` | backend | signs access tokens (1 day) | a placeholder; use a long random string anywhere real |
| `PORT` | backend | API port | 4000 |
| `CORS_ORIGIN` | backend | the origin the app is served from | http://localhost:5173 |
| `VITE_API_URL` | frontend (`frontend/.env`) | the API's base URL | http://localhost:4000 (also the built-in fallback) |

The API checks its environment at startup and exits with a clear message if anything is missing or malformed.

## Tests

```bash
npm run db:up            # the backend tests need the test database
npm test                 # both suites
npm run test:report      # both suites with coverage, written to docs/test-report.md
```

- **Backend (111 tests):** HTTP-level tests with Supertest against a real Postgres. Every table is truncated before each test, and test files run one at a time.
  - Booking concurrency is tested for real: 10 parallel requests for 5 seats must produce exactly five bookings.
  - The cancel race is tested deterministically: a second transaction holds the row lock while the API request waits on it.
- **Frontend (71 tests):**
  - Component tests for the design system and the key behaviours: Book is disabled with the reason when an event is sold out or has started; the ticket stepper stays within 1 and the seats left; Cancel is shown only when it is allowed.
  - Whole-page tests that render the real routes against MSW, covering login, filters synced to the URL, booking, cancelling and the admin pages.

Coverage, from [docs/test-report.md](docs/test-report.md):

| Suite | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| backend | 95% | 87% | 97% | 96% |
| frontend | 92% | 88% | 89% | 94% |

The commit history shows the TDD rhythm. Each behaviour has a `test: ... (red)` commit that fails, then a `feat: ... (green)` commit, with refactors committed separately. A test that passed the moment it was written is committed as "(green on arrival)", with the reason in the message. Where such a test guards a branch, the branch was broken locally to prove the test can fail.

## Design decisions

### Seats can never be oversold

Booking takes the seats with one conditional statement inside a transaction:

```sql
UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - $tickets
WHERE "id" = $id AND "startsAt" > $now AND "seatsAvailable" >= $tickets
RETURNING "pricePaise"
```

Postgres locks the row for the UPDATE, so a second request waits and then re-checks `seatsAvailable >= tickets` against the row as the first request left it. If no row comes back, the service re-reads the event to report the exact reason: 404, `EVENT_STARTED`, or `NOT_ENOUGH_SEATS` with the number of seats left.

The obvious read-then-write version ("read the seats, check, write seats minus n") was written first on purpose, and the concurrency test failed against it 3 times out of 3: all 10 requests read 5 seats, all passed the check, and their writes overwrote each other. The database CHECK (`seatsAvailable >= 0`) cannot catch this, because every value written is valid.

Other changes are race-safe in the same way:

- **Adding seats** is an atomic increment.
- **Cancelling** flips the status with `UPDATE ... WHERE status = 'CONFIRMED'`. Only the request that actually changed the row returns the seats.
- **Deleting an event** checks for confirmed bookings first. If a booking slips in after that check, the RESTRICT foreign key stops the delete and the API answers 409.

### Price snapshot

A booking stores the unit price and the total at the moment of booking. The unit price comes from the same UPDATE that took the seats, so it is exactly the price of the row version that was sold. A later price change never rewrites what someone paid. Money is stored in whole paise (`pricePaise` INTEGER, `totalPaise` BIGINT, with a CHECK that the total equals unit × tickets) and formatted as rupees only in the UI.

### Delete policy

An event with confirmed bookings cannot be deleted: people hold tickets for it, so the API returns `409 EVENT_HAS_BOOKINGS`. When an event has only cancelled bookings, the event and those bookings are deleted together in one transaction.

### Seat meter capacity

The seat meter shows "128 / 400 left". The 400 is `capacity`, which every event the API returns includes: seats left plus tickets in confirmed bookings. It is derived on read (one grouped query per list) rather than stored. `PUT` may set `seatsAvailable` directly, and a stored total would then drift from the bookings.

### Our choices where the PDF is silent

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

### The interface

The design direction is "box office", not "SaaS dashboard" ([PLAN.md section 6](PLAN.md#6-ui-direction-box-office-not-saas-dashboard)):

- **Look:** warm paper, ink, and one loud signal colour used about once per screen. Events are printed tickets with a perforated stub. Big Shoulders Display for headings, Public Sans for text, and JetBrains Mono with tabular figures for every number.
- **Living styleguide:** the design system's real components are on one page at `/styleguide`.
- **Accessibility:**
  - Every disabled button says why it is disabled ("Sold out", "Started").
  - The whole booking flow works from the keyboard. The side sheet traps focus, opens on the ticket count and returns focus to the Book button.
  - Field errors from the API are announced on their fields.
  - All text meets WCAG AA contrast; this was computed, not eyeballed.
  - Motion stops under reduced-motion settings.
  - At 375 px the filters fold, so the first events are visible without scrolling.

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Booking side sheet with stepper and live total](docs/screenshots/booking-sheet.png) |
| ![My Bookings ledger, confirming a cancel](docs/screenshots/my-bookings.png) | ![Admin: manage events](docs/screenshots/admin.png) |

<img src="docs/screenshots/events-mobile.png" alt="Events on a 375 px phone screen" width="300">

## Known limitations

- Admins can manage upcoming events only (the admin list uses the same upcoming-only search). Past events stay in the database for My Bookings.
- There is no pagination; the lists are fine at demo scale.
- The access token lives in `localStorage`, so a reload keeps you logged in. The app renders no user-supplied HTML, which keeps the usual XSS risk low. A production build would use short-lived tokens with an httpOnly refresh cookie.
- `npm audit` reports 3 high-severity issues in `effect`, a dependency of the Prisma CLI, which is a development tool and is not shipped with the API. The only fix on offer is downgrading to Prisma 6.

## My AI Usage

### Tools I used

- **Claude Code with Claude Opus 5.5** wrote nearly all of the code, tests, commit messages and docs in this repo. Every commit carries the `Co-authored-by: Claude Opus 5.5` trailer.
- **Playwright**, driven by Claude Code, checked the running app in a real browser and took the screenshots.
- PLAN.md was prepared with Claude in a separate planning chat before this repo started.

### How I used them

1. **Plan.** Claude worked through PLAN.md one step at a time. After the backend was built, PLAN.md was updated to match it, with an exact API contract for the frontend (9d9b767).
2. **Backend, red then green.** For each business rule Claude first committed a failing test marked `(red)`, saying why it fails, then the smallest code to pass marked `(green)`, with refactors as separate commits. The history has 51 red, 51 green and 6 refactor commits. The tests run against a real Postgres.
3. **Frontend.** The design tokens and a `/styleguide` page came first, so the look could be reviewed before the screens. The key behaviours from the brief (Book disabled when sold out or started, the ticket stepper's limits, Cancel only when allowed) followed the same red/green rhythm, using React Testing Library and MSW.
4. **Polish and docs.** An accessibility and phone-layout pass in the browser, then the seed script, test report and README.
5. **Deploy.** Not deployed yet.

### Where the AI was wrong and how it was caught

Each of these is recorded in the commit history:

- The scaffold left `react` and `react-dom` out of `frontend/package.json`; it only worked because other packages pulled them in (fixed in 2b0beb7).
- A test of two simultaneous cancels passed even with the race-handling code removed, because the requests never actually overlapped. It was replaced with a test that forces the race with a held row lock, and that test fails 3 times out of 3 without the code (ebdb8c2, e18e62a).
- Three frontend tests were wrong in how they found elements, not in what they checked, and were fixed in the green commit (7cd1597).
- A test that passed as soon as it was written is labelled "(green on arrival)". The code it guards was broken locally to prove the test can fail (199fe1d, ea06ba7).
- The booking code was first written the obvious way (read the seats, check, write). The concurrency test showed 10 bookings sold for 5 seats, and it was replaced by one conditional UPDATE (1d22e1c, cb1e961).
- The passing tests missed problems that only showed in the browser: a focus ring that faded in, the booking sheet opening on Close, a total that lagged the keyboard, filters filling a 375 px screen, two contrast failures, and text running together or wrapping in the tables (5ffc8ed, cfa35ce, eebb96a).

### Reflection

- The concurrency test changed how I think about "working" code. The first booking logic looked fine and passed the simple tests, but when 10 requests hit 5 seats at once it sold all 10. Without writing that test first, I would have shipped that bug. I have seen the same kind of problem in production at my job, so this one stayed with me.
- AI made me much faster at writing code, but it was also confidently wrong a few times: a race test that never actually raced, missing React dependencies, and UI bugs that every test passed but that were obvious once I opened the browser. Red-green TDD and checking the real app are what caught these, not the AI itself. Now I treat AI output like a pull request from a fast junior dev: useful, but I review everything.
- The biggest change for me was writing the test before the code. At first it felt slow, but it forced me to decide exactly what each rule means (for example, what should happen if two people cancel the same booking at the same time) before thinking about how to build it. I want to keep working this way.
