# EventHub — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built from scratch following **Test-Driven Development (TDD Red-Green-Refactor)**, **SOLID principles**, and clean layered architecture. Users can register, authenticate via JWT, browse and search upcoming events, book tickets with atomic seat inventory protection, and cancel eligible bookings, while Administrators can create, update, delete events, and replenish seats.

---

## Table of Contents

- [Architecture & Design](#architecture--design)
- [Tech Stack](#tech-stack)
- [API Endpoints & Business Rules](#api-endpoints--business-rules)
- [Local Setup & Running the Project](#local-setup--running-the-project)
- [Running Tests & Coverage](#running-tests--coverage)
- [Application Screenshots](#application-screenshots)
- [My AI Usage](#my-ai-usage)

---

## Architecture & Design

The backend follows a clean **Controller → Service → Repository** layered architecture adhering to **SOLID** principles:

- **Single Responsibility (SRP)**: Request validation (`validators/schemas.ts`), HTTP translation (`controllers/`), business rules (`services/`), and SQLite persistence (`repositories/`) are strictly separated.
- **Dependency Inversion (DIP)**: Services depend on repository interfaces (`IUserRepository`, `IEventRepository`, `IBookingRepository`) in `backend/src/repositories/interfaces.ts` rather than concrete database drivers, making the domain logic easy to test and extend.
- **Atomic Transactions**: Booking creation and cancellation execute inside SQLite `BEGIN IMMEDIATE` transactions (`SqliteBookingRepository.runInImmediateTransaction`) so seat inventory cannot be oversold or double-refunded.

### Project Structure

```text
event-ticket-booking/
├── backend/
│   ├── src/
│   │   ├── config/          # File-backed SQLite setup, env config, and idempotent seeding
│   │   ├── controllers/     # Express HTTP controllers (Auth, Event, Booking)
│   │   ├── domain/          # Entities and typed HTTP/domain error hierarchy
│   │   ├── middleware/      # JWT authentication, admin role guard, central error handler
│   │   ├── repositories/    # Repository interfaces + SQLite implementations
│   │   ├── routes/          # Express routers (/api/auth, /api/events, /api/bookings)
│   │   ├── services/        # Business logic services
│   │   ├── validators/      # Zod request validation schemas
│   │   ├── app.ts           # Express app factory
│   │   └── server.ts        # Production/dev server entrypoint
│   └── tests/               # Supertest + Vitest integration tests (file-backed SQLite)
├── frontend/
│   └── src/
│       ├── api/             # Typed REST API client
│       ├── components/      # Navbar, EventCard, SearchFilters, Booking/Event/Seats Modals
│       ├── context/         # AuthContext with JWT persistence
│       ├── pages/           # AuthPage, DashboardPage, MyBookingsPage, AdminEventsPage
│       └── tests/           # React Testing Library + Vitest UI tests
├── docs/screenshots/        # Live application screenshots
├── prompts/                 # Unedited AI session transcript(s)
├── TEST_REPORT.md           # Full backend + frontend test and coverage report
└── README.md
```

---

## Tech Stack

- **Backend**: Node.js (v24), TypeScript, Express, Zod, `bcryptjs`, `jsonwebtoken`
- **Database**: File-backed SQLite via `node:sqlite` (`DatabaseSync`) with WAL mode & foreign keys enabled
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Testing**: Vitest, Supertest, React Testing Library, `@vitest/coverage-v8`

---

## API Endpoints & Business Rules

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new standard user (`role: 'user'`) and receive JWT |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive JWT |

### Events (JWT Protected)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/events` | Authenticated | List all upcoming events ordered chronologically |
| `GET` | `/api/events/search` | Authenticated | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin only | Create a new event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin only | Update event details (enforces unique `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin only | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin only | Add seats to an event (`{ "seats": 50 }`) |

### Bookings (JWT Protected)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/:id/book` | Authenticated | Book whole-number tickets (`>= 1` and `<= seatsAvailable`) for upcoming events |
| `GET` | `/api/bookings/me` | Authenticated | Retrieve the logged-in user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel a confirmed booking before event start and restore seats |

### Enforced Business Rules
- **Unique Event Code**: Case-insensitive uniqueness enforced at both service and SQLite schema levels (`409 Conflict` on duplicate).
- **Ticket Count Safety**: Rejects `0`, negative, fractional, or non-numeric ticket counts (`400`) and requests exceeding `seatsAvailable` (`409`) without altering seat counts.
- **No Past Events**: Events whose `dateTime` has already passed cannot be booked (`400`).
- **Price Snapshot**: Each booking stores `totalPrice = ticketPrice * tickets` at booking time, unaffected by subsequent event price edits.
- **Strict Cancellation**: Only the user who created the booking may cancel it (`403` for any other user, including admins), only before the event starts (`400`), and never twice (`409`).

---

## Local Setup & Running the Project

### Prerequisites
- **Node.js v22.5+ or v24+** (uses built-in `node:sqlite`)
- **npm v10+**

### 1. Install Dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Backend Environment (Optional)
Default values work out of the box, or copy `backend/.env.example` to `backend/.env`:
```env
PORT=4000
JWT_SECRET=super-secret-change-me-in-production
JWT_EXPIRES_IN=24h
DB_PATH=./data/eventhub.sqlite
ADMIN_NAME=System Admin
ADMIN_EMAIL=admin@eventhub.com
ADMIN_PASSWORD=Admin@123
```

### 3. Start Backend & Frontend Locally
Open two terminals from the repository root:

**Terminal 1 — Backend API (`http://localhost:4000`):**
```bash
npm run dev:backend
```
On startup, the backend initializes the SQLite schema in `backend/data/eventhub.sqlite` and idempotently seeds demo accounts and 6 upcoming events.

**Terminal 2 — Frontend SPA (`http://localhost:5173`):**
```bash
npm run dev:frontend
```
Vite automatically proxies `/api/*` requests to `http://localhost:4000`.

### Demo Accounts (Seeded Automatically)
- **Demo Attendee (`user`)**: `demo@eventhub.com` / `User@123`
- **System Admin (`admin`)**: `admin@eventhub.com` / `Admin@123`

*(One-click Quick Demo Access buttons are also available on the sign-in screen.)*

---

## Running Tests & Coverage

Run the full backend and frontend test suites from the repository root:

```bash
npm test
```

Run backend tests with V8 coverage report:
```bash
npm --prefix backend run test:coverage
```

Build both projects for production:
```bash
npm run build
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the complete observed test output and coverage metrics (**43/43 tests passing**, **93.06% backend line coverage**).

---

## Application Screenshots

### 1. Login & Registration View
![Login Page](./docs/screenshots/01-login-page.png)

### 2. Upcoming Events Dashboard & Search Filters
![Events Dashboard](./docs/screenshots/02-events-dashboard.png)

### 3. Interactive Ticket Booking Modal
![Booking Modal](./docs/screenshots/03-booking-modal.png)

### 4. My Bookings & Self-Serve Cancellation
![My Bookings](./docs/screenshots/04-my-bookings.png)

### 5. Admin Event & Seat Inventory Console
![Admin Console](./docs/screenshots/05-admin-console.png)

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)** — AI coding agent used inside the local workspace for architecture planning, TDD Red-Green-Refactor execution, backend/frontend implementation, test generation, and browser verification.

### How I Used AI
1. **Requirements Analysis & Architecture Design**: Reviewed the kata specification with Gemini to design a SOLID-compliant layered backend (`Controller -> Service -> Repository` with `IUserRepository`, `IEventRepository`, and `IBookingRepository` interfaces) and an isolated file-backed SQLite test harness.
2. **Test-Driven Development (Red-Green-Refactor)**: For each backend domain (`auth`, `events`, `bookings`), I first wrote failing Supertest + Vitest integration tests covering every business rule and edge case (committed as Red), then implemented the minimal clean code to pass all assertions (committed as Green), and finally refactored duplicated logic such as transaction management (`runInImmediateTransaction`) and event code uniqueness checks (`assertUniqueEventCode`) while keeping all tests passing.
3. **Frontend Implementation & UI Testing**: Used AI assistance to scaffold the React + Tailwind CSS SPA components (`AuthPage`, `DashboardPage`, `MyBookingsPage`, `AdminEventsPage`, and modals) and write React Testing Library unit/integration tests verifying disabled states, modal calculations, and role-based UI controls.
4. **End-to-End Verification**: Automated headless Chrome verification against the running local servers to test real user/admin flows and capture screenshots of every core view.

### Reflection on AI Impact
Using AI in a strict TDD loop accelerated boilerplate and test authoring significantly while keeping correctness anchored to concrete, pre-written assertions. Rather than accepting generated code blindly, every feature was validated against failing tests first, TypeScript strict checks (`tsc`), V8 coverage analysis, and live browser execution. One notable catch during development was resolving how Vite's module resolver inside Vitest handles Node 24's built-in `node:sqlite` module and Zod type inference for optional query filters — issues diagnosed and resolved cleanly through iterative test runs. Overall, pairing human architectural oversight and TDD discipline with AI tooling produced higher test coverage and cleaner modularity in a fraction of the usual time.
