# Event Ticket Booking System

A full-stack event ticket booking app, built test-first for the Incubyte TDD kata.

- **backend/**: REST API with Node.js, TypeScript, Express 5, Prisma 7 and PostgreSQL 16, tested with Vitest and Supertest against a real Postgres test database.
- **frontend/**: single-page app with React 19, TypeScript, Vite and Tailwind CSS 4.

> Work in progress. This README is filled in as the project grows.

## Run it locally

Prerequisites: Node.js 20+ and Docker.

```bash
npm install                       # installs backend and frontend (npm workspaces)
npm run db:up                     # starts dev Postgres (port 5442) and test Postgres (port 5443)
cp .env.example backend/.env      # local settings; the defaults match docker-compose.yml
npm run db:generate -w backend    # generates the Prisma client
npm run db:migrate -w backend     # applies migrations to the dev database
npm run dev:backend               # API on http://localhost:4000
npm run dev:frontend              # SPA on http://localhost:5173
```

## Tests

```bash
npm run db:up
npm test -w backend
```

The suite runs against the separate test database. Test files run one at a time, and every table is truncated before each test.

## My AI Usage

_To be written by the author._
