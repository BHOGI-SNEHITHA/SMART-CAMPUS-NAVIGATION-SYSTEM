# AITAM Smart Campus System

Web application for **Aditya Institute of Technology and Management (AITAM)**, Tekkali, featuring database-backed role authentication, separate Student, Faculty, Visitor, and Admin portals, interactive QR-based campus blueprint navigation, and live faculty cabin availability.

## Core Scope

- **Landing Page (`/`)**: Modern AITAM-branded homepage with institutional info, `Student Login`, `Faculty Login`, and `Visitor Access` portals.
- **Student Login (`/student/login`)**: Database-backed authentication with `Student ID` and `Password`.
- **Faculty Login (`/faculty/login`)**: Database-backed authentication with `Faculty ID` and `Password`.
- **Visitor Access (`/visitor/access`)**: Self-registration, temporary pass lookup, and public campus portal.
- **Student Dashboard (`/student/dashboard`)**: Role-protected dashboard displaying:
  - College Navigation (`/student/navigation`)
  - Find Faculty (`/student/cabin-status`)
- **Faculty Dashboard (`/faculty/dashboard`)**: Role-protected dashboard displaying:
  - College Navigation (`/faculty/navigation`)
  - Faculty Cabin Activation (`/faculty/cabin-availability`)
- **Logout**: Revokes the session token in SQLite and clears the HTTP-only cookie.

## Development Test Accounts

These accounts are seeded idempotently into SQLite (`./data/aitam_campus.db`) with `scrypt` salted password hashes:

| Role | ID | Password | Name / Details |
| --- | --- | --- | --- |
| Student | `22A51A0501` | `Student@123` | Arjun Reddy (B.Tech CSE, Year 3, Sec A) |
| Student | `22A51A0412` | `Student@123` | Priya Lakshmi (B.Tech ECE, Year 3, Sec B) |
| Faculty | `FAC1001` | `Faculty@123` | Dr. Srinivasa Rao (Professor, CSE, Cabin B-204) |
| Faculty | `FAC1002` | `Faculty@123` | Prof. Anitha Devi (Associate Professor, ECE, Cabin C-108) |

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Seed SQLite database explicitly
npm run db:seed

# 3. Run API server (:3001) + Vite frontend (:5173) together
npm run dev
```

For production/single-server preview:

```bash
npm run build
npm start
```

The Express server serves both `/api/*` and the built frontend on `http://localhost:3001`.

## Architecture Overview

- `server/`: Express 5 API with built-in Node SQLite (`node:sqlite` — requires Node >= 22.5, zero native compilation).
  - `server/db/schema.js`: `users`, `student_profiles`, `faculty_profiles`, `sessions`, and `auth_audit_logs`.
  - `server/utils/security.js`: `scrypt` salted password hashing, `timingSafeEqual` verification, and SHA-256 session token hashing.
  - `server/middleware/auth.js`: Database session verification and strict `requireRole()` access guards.
  - `server/routes/`: Modular `/api/auth`, `/api/student`, `/api/faculty`, and `/api/health` endpoints ready for Phase 2/3 expansion.
- `src/`: React 19 + React Router 7 + Vite frontend with an institutional blue-and-white CSS design system (`src/index.css`).

## College Navigation & Blueprint (Active)

- **Student College Navigation (`/student/navigation`)**, **Standalone Blueprint (`/blueprint.html`)**, and **Direct QR Landing (`/navigate?loc=<CODE>` & `/navigate/<CODE>`)**
  - Real SQLite campus location directory (`campus_locations`) and weighted walkable pathway graph (`campus_edges`) with 17 AITAM locations (Main Gate, Academic Blocks A–E, Central Library, Campus Canteen, Administrative Office, Laboratories, Parking Area, Auditorium, Health Centre, Central Plaza, Sports Complex).
  - Real Dijkstra shortest-path routing (`GET /api/navigation/route?from=CODE&to=CODE`) with animated route highlighting, distance badges, and turn-by-turn walking directions.
  - QR-based location identification (no GPS): supports phone camera QR links, in-app live camera scanning (`jsqr`), uploading a QR code image, and manual Location ID entry.
- **Faculty College Navigation (`/faculty/navigation`)**: Upgraded to the same interactive campus map.
- **Admin Locations & QR Manager (`/admin/login` → `/admin/navigation`)**:
  - Add, edit, and delete campus locations with an interactive **click-on-map coordinate picker**.
  - Manage walkable campus pathways (edges) and distances.
  - Generate unique scannable QR codes (`qrcode` SVG/PNG) containing each location's unique ID.
  - Print-ready signage sheet at `/admin/navigation/print-qr`.
  - Development Admin Account: **`ADMIN001` / `Admin@123`**.

## Phase 3: Faculty Cabin Activation System (Active)

- **Faculty Cabin Activation (`/faculty/cabin-availability`)**:
  - Displays Faculty Name, ID, Department, Cabin Number, Building/Floor, Current Status, Last Updated time, and optional Expected Return Time & Status Note.
  - One-click status buttons: **Available (Green)**, **Not Available (Red)**, **In Class (Yellow)**, **Temporarily Away (Orange)**.
  - Saved immediately to SQLite (`faculty_profiles`) and pushed in real time via Server-Sent Events (`/api/faculty-status/stream`).
  - Faculty can only update their own status (`req.user.id` strictly enforced from session cookie).
  - Auto-switches faculty status to **Not Available** upon logout when institution rule `faculty_logout_set_offline` is enabled (configurable by Admin via `PUT /api/faculty-status/settings/logout-offline`).
- **Student "Find Faculty" (`/student/cabin-status`)**:
  - Search by Faculty Name / Faculty ID, filter by Department or Status.
  - Real-time SSE live status badges + **Navigate to Cabin** button linked directly to Phase 2 College Navigation (`/student/navigation?to=<CABIN_LOCATION_CODE>`).

## Admin Panel & Integration (Active)

Separate protected Admin Console at `/admin/login` → `/admin/dashboard`:
1. **Reports & Analytics** (`/admin/dashboard`) — Real-database KPIs & faculty cabin availability statistics.
2. **Student Management** (`/admin/students`) — CRUD, duplicate prevention, password reset, and **Excel/CSV bulk import**.
3. **Faculty Management** (`/admin/faculty`) — CRUD, cabin assignment, assigned subjects, live status.
4. **Department & Academic Management** (`/admin/academics`) — Departments, Academic Years, Semesters, Sections, Subjects, Classrooms, Faculty-Subject Assignments.
5. **Campus Location & QR Code Management** (`/admin/navigation`) — Full integration + **PNG / SVG / PDF** QR downloads & printable signage sheet (`/admin/navigation/print-qr`). Includes Main Gate, Academic Blocks, CSE/ECE/MECH, Library, Canteen, Admin Office, Labs, Examination Section (`AITAM-EXAM-01`), Faculty Cabins (`AITAM-CAB-CSE`), Parking, and more.
6. **Faculty Cabin Monitoring** (`/admin/cabin-monitoring`) — Real-time SSE monitor with audited administrative status override.
7. **Visitor Management** (`/admin/visitors`) — Review visitor registrations, approve/reject requests, verify passes, and track check-in/out.
8. **System Settings** (`/admin/settings`) — Auto Not Available on Faculty Logout toggle, institution name, and active academic year.

## Live Website & QR Codes

- **Live Website:** https://campus-navigation-b1797.web.app
- **GitHub Repository:** https://github.com/BHOGI-SNEHITHA/SMART-CAMPUS-NAVIGATION-SYSTEM

| Live Website QR | GitHub Repository QR |
| :---: | :---: |
| ![Live Website QR](public/images/website-qr.png) | ![GitHub Repository QR](public/images/github-qr.png) |
