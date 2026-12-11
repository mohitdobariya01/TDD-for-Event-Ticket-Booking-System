# Test Suite Report — EventHub Event Ticket Booking System

**Date:** December 11, 2026  
**Test Runners:** Vitest v2.1.9 (Node + Supertest for Backend, jsdom + React Testing Library for Frontend)  
**Database Mode in Backend Tests:** Isolated per-suite temporary file-backed SQLite databases (`node:sqlite`, not in-memory)

---

## Summary

| Suite | Test Files | Tests Passed | Tests Failed | Statement / Line Coverage |
| --- | --- | --- | --- | --- |
| **Backend API (`backend`)** | 4 / 4 | **38 / 38** | 0 | **93.06%** (98.87% functions) |
| **Frontend SPA (`frontend`)** | 1 / 1 | **5 / 5** | 0 | — |
| **Total** | **5 / 5** | **43 / 43** | **0** | — |

---

## Backend Test & Coverage Output (`npm --prefix backend run test:coverage`)

```text
> event-ticket-booking-backend@1.0.0 test:coverage
> vitest run --coverage


 RUN  v2.1.9 C:/Users/MOHIT/Downloads/event-ticket-booking/backend
      Coverage enabled with v8

 ✓ tests/seed.test.ts (2 tests) 314ms
 ✓ tests/auth.test.ts (11 tests) 973ms
 ✓ tests/events.test.ts (13 tests) 1390ms
 ✓ tests/bookings.test.ts (12 tests) 2190ms

 Test Files  4 passed (4)
      Tests  38 passed (38)
   Start at  20:55:24
   Duration  3.75s (transform 220ms, setup 0ms, collect 3.46s, tests 4.87s, environment 1ms, prepare 860ms)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   93.06 |    84.86 |   98.87 |   93.06 |                   
 src               |     100 |      100 |     100 |     100 |                   
  app.ts           |     100 |      100 |     100 |     100 |                   
 src/config        |   90.51 |    88.88 |      80 |   90.51 |                   
  database.ts      |     100 |      100 |     100 |     100 |                   
  env.ts           |       0 |        0 |       0 |       0 | 1-25              
  seed.ts          |     100 |      100 |     100 |     100 |                   
 src/controllers   |   95.08 |    90.62 |     100 |   95.08 |                   
  ...Controller.ts |     100 |      100 |     100 |     100 |                   
  ...Controller.ts |      90 |       80 |     100 |      90 | 13-14,42-43       
  ...Controller.ts |   96.66 |    92.85 |     100 |   96.66 | 24-25             
 src/domain        |     100 |      100 |     100 |     100 |                   
  entities.ts      |       0 |        0 |       0 |       0 |                   
  errors.ts        |     100 |      100 |     100 |     100 |                   
 src/middleware    |   78.57 |    78.57 |     100 |   78.57 |                   
  ...Middleware.ts |   83.33 |    83.33 |     100 |   83.33 | 23-25,45-47       
  errorHandler.ts  |      70 |       50 |     100 |      70 | 21-26             
 src/repositories  |   93.01 |    82.89 |     100 |   93.01 |                   
  interfaces.ts    |       0 |        0 |       0 |       0 |                   
  ...Repository.ts |   95.06 |    89.47 |     100 |   95.06 | ...97-198,222-223 
  ...Repository.ts |   90.13 |       75 |     100 |   90.13 | ...86-187,206-207 
  ...Repository.ts |   95.45 |    77.77 |     100 |   95.45 | 62-63             
 src/routes        |     100 |      100 |     100 |     100 |                   
  authRoutes.ts    |     100 |      100 |     100 |     100 |                   
  bookingRoutes.ts |     100 |      100 |     100 |     100 |                   
  eventRoutes.ts   |     100 |      100 |     100 |     100 |                   
 src/services      |   95.37 |    87.75 |     100 |   95.37 |                   
  authService.ts   |   97.29 |    94.73 |     100 |   97.29 | 92-93             
  ...ingService.ts |     100 |      100 |     100 |     100 |                   
  eventService.ts  |    92.3 |    80.76 |     100 |    92.3 | ...,85-86,107-108 
 src/validators    |   91.89 |       72 |     100 |   91.89 |                   
  schemas.ts       |   91.89 |       72 |     100 |   91.89 | ...82,110-111,127 
-------------------|---------|----------|---------|---------|-------------------
```

---

## Frontend Test Output (`npm --prefix frontend test`)

```text
> event-ticket-booking-frontend@1.0.0 test
> vitest run


 RUN  v2.1.9 C:/Users/MOHIT/Downloads/event-ticket-booking/frontend

 ✓ src/tests/App.test.tsx (5 tests) 1646ms
   ✓ EventHub Frontend SPA > renders auth form and signs in a standard user without showing Admin Console 719ms
   ✓ EventHub Frontend SPA > disables Book button for sold-out or past events and allows booking available events 347ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  20:55:30
   Duration  4.23s (transform 157ms, setup 248ms, collect 590ms, tests 1.65s, environment 1.22s, prepare 201ms)
```

---

## Covered Business & Edge Cases

- **Authentication (`tests/auth.test.ts`)**: Registration with normalized email & bcrypt password hashing, duplicate email conflict (`409`), privilege-escalation prevention on registration (`role` forced to `user`), login credential verification, JWT route protection (`401` on missing/invalid bearer token, `200` with valid token).
- **Events (`tests/events.test.ts`)**: Admin-only enforcement (`403` for non-admin users), unique `eventCode` enforcement (case-insensitive `409` on create and conflicting update while allowing self-updates), upcoming-only chronological event listing, multi-criteria search (`name`, `venue`, `category`, date range, price range, inverted price range rejection), seat replenishment (`add-seats`).
- **Bookings & Cancellations (`tests/bookings.test.ts`)**: Atomic seat decrement on booking, historical `totalPrice` snapshot preservation across subsequent event price updates, rejection of invalid ticket counts (`0`, negative, float, non-numeric) and insufficient seats without mutating `seatsAvailable`, past-event booking rejection, isolated per-user `GET /api/bookings/me`, owner-only cancellation enforcement (`403` even for admin if not the booking owner), double-cancellation rejection (`409` without double-returning seats), post-start cancellation rejection.
- **Database Seeding & Health (`tests/seed.test.ts`)**: `/api/health` readiness and idempotent seeding of default admin, demo attendee, and initial upcoming events.
- **Frontend UI (`frontend/src/tests/App.test.tsx`)**: Sign-in flow, role-based navigation visibility, disabled `Book` controls on sold-out and started events, booking modal quantity/total calculation, `My Bookings` conditional `Cancel` button, search filter query dispatch, and Admin seat replenishment.
