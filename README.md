# Runlog — Incident & Runbook Tracker

A full-stack **MERN** (MongoDB, Express.js, React, Node.js) web application for small engineering teams to track production incidents, maintain response timelines, follow through on post-incident action items, catalog monitored services, and run repeatable response playbooks.

## Problem Statement

When a service degrades or goes down, small teams often scatter updates across chat threads, forget who owns follow-up fixes, and repeat the same troubleshooting steps during future outages. Runlog brings incidents, services, action items, and runbooks into one structured workspace backed by MongoDB.

## Core Features

- **Operations Overview**: Displays real-time counts derived directly from MongoDB (open incidents, Sev 1 count, mean time to resolve across resolved incidents, open and overdue action items, tracked services, and runbooks), alongside the prioritized active incident queue and upcoming follow-ups.
- **Incident Lifecycle Management**: Create, search, filter (by status, severity, and service), edit, and delete incidents with sequential keys (`INC-101`, `INC-102`, ...) generated atomically via a MongoDB counter collection.
- **Response Timelines**: Every incident keeps a chronological timeline stored as embedded subdocuments. Status and severity changes automatically append audit entries, and engineers can post manual investigation updates, mitigations, and notes.
- **Post-Incident Action Items**: Create follow-up tasks tied to specific incidents with owner, priority, status (`open`, `in_progress`, `done`), due date, and automatic overdue highlighting. Deleting an incident cascades to remove its linked action items.
- **Service Catalog**: Register applications and infrastructure components with unique slugs, owner teams, environments (`production`, `staging`, `shared`), criticality tiers (`tier-1`–`tier-3`), and validated repository links. Services still referenced by existing incidents cannot be deleted (`409 Conflict`) to preserve referential integrity.
- **Interactive Runbooks**: Write ordered troubleshooting checklists linked to a service (or marked general). While responding to an incident, jump straight to related runbooks and check off steps locally without mutating the saved template.

## Technologies Used

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express 4, TypeScript (`tsx` in development, native Node stripping in production)
- **Database**: MongoDB with Mongoose ODM (`mongodb-memory-server` used for automated tests and zero-config local fallback when `MONGODB_URI` is unset)
- **Validation & Security**: Zod request validation (params, query, body), Mongoose filter sanitization (`sanitizeFilter`), `helmet`, `cors`, `express-rate-limit`, centralized error handling
- **Testing**: Built-in Node.js test runner (`node:test`) and `node:assert/strict`

## Application Architecture

```text
.
├── server.ts                         # Express entry point (mounts Vite middleware in dev, dist/ in prod)
├── server/
│   ├── app.ts                        # Express app factory (exported separately for integration tests)
│   ├── config/
│   │   ├── db.ts                     # MongoDB connection (MONGODB_URI or embedded MongoMemoryServer)
│   │   └── env.ts                    # Environment variable parsing
│   ├── controllers/                  # Request handlers for overview, services, incidents, action items, runbooks
│   ├── middleware/
│   │   ├── asyncHandler.ts           # Forwards rejected promises to errorHandler
│   │   ├── errorHandler.ts           # Maps AppError, CastError, ValidationError, and duplicate key (11000) to JSON
│   │   └── validate.ts               # Zod validation middleware
│   ├── models/                       # Mongoose schemas (Counter, Service, Incident, ActionItem, Runbook)
│   ├── routes/                       # Modular Express routers mounted under /api
│   ├── schemas/validation.ts         # Shared Zod schemas, ObjectId checks, and http/https URL guard
│   ├── tests/api.test.ts             # End-to-end REST API integration tests
│   └── utils/
│       ├── errors.ts                 # AppError helper and escapeRegExp
│       └── seed.ts                   # Idempotent sample dataset loader
└── src/
    ├── App.tsx                       # Root state, debounced filtering, modals, and confirmation flows
    ├── components/                   # Reusable UI primitives and CRUD form modals
    ├── lib/
    │   ├── api.ts                    # Typed fetch client with structured field-error parsing
    │   └── format.ts                 # Date, duration, label, and safe external URL helpers
    ├── types/api.ts                  # Frontend TypeScript interfaces
    └── views/                        # Overview, Incidents, IncidentDetail, ActionItems, Services, Runbooks
```

### MongoDB Collections

| Collection | Purpose | Key Relationships & Indexes |
| --- | --- | --- |
| `services` | Catalog of monitored components | Unique `slug`; compound index on `(team, environment)` |
| `incidents` | Incident records + embedded `timeline[]` | Unique `key`; references `services._id`; indexes on `(status, severity, updatedAt)` and `createdAt` |
| `actionitems` | Post-incident follow-up tasks | References `incidents._id`; compound index on `(status, dueDate)` |
| `runbooks` | Ordered response checklists | Optional reference to `services._id`; index on `updatedAt` |
| `counters` | Atomic sequential numbering | `_id: "incident"` increments `seq` for `INC-101`, `INC-102`, ... |

### REST API Summary

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check and database connection status |
| `POST` | `/api/seed` | Loads sample records only if the database is currently empty |
| `GET` | `/api/overview` | Aggregated metrics, active incidents, upcoming action items, service summary |
| `GET / POST` | `/api/services` | List services (with derived incident/runbook counts) or create a service |
| `PATCH / DELETE` | `/api/services/:id` | Update or delete a service (returns `409` if incidents reference it) |
| `GET / POST` | `/api/incidents` | Filter/search incidents or report a new incident |
| `GET / PATCH / DELETE` | `/api/incidents/:id` | Fetch full detail (with action items & related runbooks), update, or delete |
| `POST` | `/api/incidents/:id/timeline` | Append a manual entry to an incident's timeline |
| `GET / POST` | `/api/action-items` | List/filter action items or create a follow-up task |
| `PATCH / DELETE` | `/api/action-items/:id` | Update or delete an action item |
| `GET / POST` | `/api/runbooks` | List/search runbooks or create a runbook |
| `PATCH / DELETE` | `/api/runbooks/:id` | Update or delete a runbook |

All API errors return a consistent JSON shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request payload failed validation.",
    "details": [{ "field": "title", "message": "Title must be at least 4 characters." }]
  }
}
```

## Setup & Installation

### Prerequisites

- Node.js 20.18+ (tested on Node.js 22)
- npm (or bun)
- Optional: local MongoDB (`mongod`) or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd runlog
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

- `MONGODB_URI`: Point to your local MongoDB (for example `mongodb://127.0.0.1:27017/runlog`) or MongoDB Atlas connection string for persistent storage. If left blank, the server starts a local in-memory MongoDB instance via `mongodb-memory-server` so you can explore the app immediately.
- `PORT`: Defaults to `3000`.
- `CORS_ORIGIN`: Optional comma-separated list of allowed external browser origins if hosting the frontend separately.

## Running the Application

### Development mode (Express API + Vite middleware on port 3000)

```bash
npm run dev
```

Open `http://localhost:3000`. When the database is empty, sample services, incidents, action items, and runbooks are automatically seeded on startup.

### Production build & start

```bash
npm run build
NODE_ENV=production npm start
```

### Type-checking & automated tests

```bash
npm run lint
npm test
```

## Screenshots / Demo

> **[TODO before submission]** Add 2–4 screenshots (Overview, Incidents list, Incident detail timeline, Runbooks checklist) or a short demo video link here.

## AI Development Experience (Code0)

> **[TODO before submission]** Complete 3–5 real tasks using the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) and replace the placeholders below with your genuine notes, what you checked independently, and the outcome. Do not submit fabricated entries.

Suggested activities to run and verify in VS Code with Code0:
1. Review `server/controllers/incidentController.ts` and `server/models/Counter.ts` for race conditions or edge cases during incident creation.
2. Add a new feature or refinement (for example, CSV export on the Incidents table or sorting columns by severity/updated time) and test it end-to-end.
3. Ask Code0 to inspect `server/schemas/validation.ts` for edge cases with partial `PATCH` payloads and add corresponding cases in `server/tests/api.test.ts`.
4. Use Code0 to review React accessibility (keyboard focus management, labels, and contrast) across `src/components/` and `src/views/`.
5. Debug any issue encountered while connecting `MONGODB_URI` to MongoDB Atlas or local `mongod`.

### Activity 1: [Task title]
- **How Code0 helped**: `[Describe the prompt/request and what Code0 suggested]`
- **What I independently verified**: `[Explain how you checked the suggestion, tests run, or edits you made]`
- **Outcome**: `[Final result and commit/file updated]`

### Activity 2: [Task title]
- **How Code0 helped**: `[...]`
- **What I independently verified**: `[...]`
- **Outcome**: `[...]`

### Activity 3: [Task title]
- **How Code0 helped**: `[...]`
- **What I independently verified**: `[...]`
- **Outcome**: `[...]`

## Known Limitations & Next Steps

- **Authentication & RBAC**: Runlog is intentionally scoped as a single-team workspace without user login so evaluators can exercise workflows immediately. Before deploying to a shared or public environment, add authentication (such as OAuth/SSO or hashed password login with JWT/session middleware) and role-based access control on write endpoints.
- **Pagination**: List endpoints currently return all matching records for a single team's scale. Adding cursor- or page-based pagination (`page`, `limit`) would keep responses fast at thousands of incidents.
- **Ephemeral Fallback Storage**: When `MONGODB_URI` is left blank, records persist across browser refreshes while the Node server is running, but reset on server restart. Always configure `MONGODB_URI` for durable storage.
- **Real-Time Collaboration**: Updates from another browser tab appear after refreshing or performing an action; WebSockets or Server-Sent Events could broadcast live timeline updates during major incidents.
