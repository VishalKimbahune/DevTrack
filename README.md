# DevTrack – Enterprise Project Operations & Workforce Productivity Platform

DevTrack is a full-stack MERN platform for engineering organizations to manage projects, tasks, issues, employees, departments, teams, weekly timesheets & live timers, project milestones, risks & blockers, access-controlled project documents, role-based dashboards, in-app notifications, and audit trails.

---

## Project Overview & Objectives

DevTrack provides a single, role-scoped operational workspace designed to:
- Centralize project delivery, Kanban task execution, bug reporting, and issue triage.
- Enforce strict backend **Manager / Employee** RBAC and project-membership boundaries on every API route.
- Give engineering teams transparent workforce directories, weekly time tracking with approvals, milestone progress tracking, and risk/blocker registers.
- Maintain verifiable automated test coverage (Jest + Supertest + `mongodb-memory-server` on the backend; Vitest + React Testing Library on the frontend).

---

## Implemented Features

- **JWT Authentication & Role-Based Access Control (`MANAGER` / `EMPLOYEE`)**:
  - Public signup forces `EMPLOYEE`; `bcrypt` (10 rounds) password hashing; JWT Bearer authentication; one-time manager bootstrap; legacy role migration; SHA-256 token-based employee invite activation (`7d` expiry; manual activation link sharing).
  - Cross-tab token synchronization in `AuthContext` and strict backend guards (`authenticate`, `requireManager`, object-level project access checks).
- **Project & Task Management**:
  - Project CRUD, owner/member management, cascade deletion, search/filtering/pagination.
  - Task Kanban board and sortable table view, status updates, priority levels, member-only assignment checks, task comments.
- **Issues & Comments**:
  - Bug, feature, and improvement reporting with severity/status workflows, assignment validation, chronological comments, and cascade cleanup.
- **Dashboard & Activity Tracking**:
  - **Manager Dashboard**: Executive KPI strip, Task Distribution, Project Portfolio Status SVG donut, Employee & Department Workload, Project Health table, Risk & Delivery summary, Working Hours chart, Pending Approvals, and scrollable Recent Activity.
  - **Employee Dashboard**: Personalized greeting, assigned tasks, deadlines, Today & Weekly logged hours, live Running Timer widget, milestones, blockers, and Recent Activity.
- **Timesheets & Approvals**:
  - Live start/stop timers, manual time entries with overlap/negative-duration checks, weekly submission, and manager approve/reject workflows (self-approval blocked).
- **Project Milestones**:
  - Manager-managed milestones with same-project linked tasks, backend-derived completion percentages, and approaching/overdue detection.
- **Risks & Blockers**:
  - Risk/blocker register with backend-computed severity, mitigation progress updates, comments, resolution/closure, and audit logging.
- **Project Documents & Attachments**:
  - Multipart uploads with extension allow/block lists, MIME matching, magic-byte validation, 10 MB default limit, UUID storage keys, path-traversal protection, and Local / S3-compatible storage adapters with short-lived signed download URLs.
- **Employees, Teams, Departments & Notifications**:
  - Searchable Employee Directory (`Table | Cards`), Employee Profile pages, Department & Team management, persistent in-app Notification Center (grouped by date with read/mark-all-read), Manager-only Audit Logs, and debounced cross-entity global search (`⌘K` / `Ctrl+K`).

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS (`darkMode: 'class'`), JavaScript, React Router v6, Axios, Lucide React
- **Backend**: Node.js, Express.js, JavaScript, MongoDB, Mongoose
- **Security & Validation**: JWT (`jsonwebtoken`), `bcrypt`, `zod`, `helmet`, `cors`, `multer`
- **Storage**: Local filesystem adapter (development) & AWS S3-compatible storage (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
- **Testing**: Jest, Supertest, `mongodb-memory-server`, Vitest, React Testing Library

---

## Architecture & Request / Data Flow

```text
React SPA (Vite + Tailwind + AuthContext + ThemeContext + ToastContext)
   │  HTTPS + JWT Bearer Token (Axios interceptors, cross-tab token sync)
   ▼
Express REST API (/api/*)
   ├── Global Middleware: trust proxy, helmet, cors (allowlist), morgan, express.json
   ├── Route Middleware: IP rate limiters (/api/auth/*), authenticate, requireManager,
   │                     validate (Zod), requireProjectAccess, multer upload
   ├── Controllers & Services: MVC + service layer, RBAC guards, timesheet/milestone/risk engines,
   │                           storage abstraction (Local / S3), MongoDB aggregation pipelines
   └── Mongoose Models (16): User, Department, Team, Project, Task, TaskComment, Issue, IssueComment,
                             TimeEntry, Timesheet, Milestone, ProjectRisk, RiskComment,
                             ProjectDocument, Notification, Activity
```

### Role Permission Matrix

| Capability | `MANAGER` | `EMPLOYEE` |
| --- | :---: | :---: |
| Projects CRUD & Member Management | Yes | View accessible projects only |
| Tasks Create / Assign / Delete | Full access | Create (unassigned/self), update own, comment |
| Issues Report, Update & Resolve | Full access | Report, comment, update open/in-progress on own |
| Employees, Departments & Teams Admin | Yes | View directory/org; edit own contact/skills |
| Timesheets & Live Timers | Log time, approve/reject others' sheets | Log time, edit draft/rejected, submit weekly |
| Project Milestones | Create, edit, link tasks, delete | View accessible milestones & progress |
| Risks & Blockers | Report, assign, prioritize, resolve, delete | Report, comment, update mitigation if owner |
| Project Documents | Upload, download (member), delete | Upload, download (member), delete own only |
| Manager Dashboard & Audit Logs | Yes | No (`403 FORBIDDEN`) |
| Employee Dashboard, Notifications & Settings | Yes | Yes |

---

## Project Directory Structure

```text
DevTrack/
├── package.json              # Root scripts (install:all, dev, test, build)
├── README.md
├── .gitignore
├── client/
│   ├── vercel.json           # SPA rewrite fallback for Vercel
│   ├── .env.example
│   ├── tailwind.config.js    # Semantic tokens + GS font family
│   ├── public/fonts/         # Self-hosted Google Sans (400, 500, 600, 700) WOFF2
│   └── src/
│       ├── index.css         # Light & Dark design tokens
│       ├── App.jsx           # Providers & lazy-loaded routes
│       ├── components/       # AppShell, AuthLayout, ui/ primitives, domain modules
│       ├── context/          # AuthContext, ThemeContext, ToastContext
│       ├── hooks/            # useAuth, useTheme, useToast
│       ├── pages/            # Route-level pages
│       ├── services/         # Axios API clients
│       ├── test/             # Vitest + React Testing Library suites
│       └── utils/            # Auth storage helpers
└── server/
    ├── .env.example
    └── src/
        ├── app.js            # Express app, Helmet, CORS, routes, error handler
        ├── config/           # env.js, database connection
        ├── controllers/      # Route controllers
        ├── middleware/       # auth, rateLimit, upload, validate, errorHandler, notFound
        ├── models/           # 16 Mongoose schemas
        ├── routes/           # /api/* routers
        ├── scripts/          # migrateRoles.js, bootstrapManager.js
        ├── services/         # Business logic, storage (Local/S3), dashboard aggregations
        ├── utils/            # AppError, apiResponse, asyncHandler, filename sanitizer
        ├── validators/       # Zod schemas per domain
        └── tests/            # Jest + Supertest + mongodb-memory-server suites
```

---

## Installation & Setup

```bash
git clone https://github.com/VishalKimbahune/DevTrack.git
cd DevTrack
npm install
npm run install:all
```

Create local environment files from the templates:
- Copy `server/.env.example` → `server/.env` and fill in your credentials.
- Copy `client/.env.example` → `client/.env`.

### Environment Variables

Backend (`server/.env`):

```env
# Required
MONGODB_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
PORT=5000
# Required in production (comma-separated allowed origins, no wildcard with credentials)
CLIENT_URL=

# Optional first-manager bootstrap (used once when no MANAGER exists)
BOOTSTRAP_MANAGER_EMAIL=

# Optional Phase A auth rate limiting & login lockout
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=20
LOGIN_MAX_FAILED_ATTEMPTS=5
LOGIN_LOCKOUT_MS=900000

# Document storage (local for dev, s3 for S3-compatible production storage)
STORAGE_PROVIDER=local
LOCAL_UPLOAD_DIR=uploads
MAX_UPLOAD_SIZE_MB=10
S3_BUCKET=
S3_REGION=us-east-1
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_SIGNED_URL_EXPIRES_SECONDS=300
```

Frontend (`client/.env`):

```env
VITE_API_URL=/api
```

### Manager Bootstrap & Role Migration

```bash
# Promote/create the initial MANAGER account (see BOOTSTRAP_MANAGER_EMAIL)
npm --prefix server run bootstrap:manager

# Migrate legacy user/admin roles to EMPLOYEE (if upgrading an older DB)
npm --prefix server run migrate:roles
```

---

## Running, Testing & Building

```bash
# Local development (runs both backend & frontend)
npm run dev

# Run individually
npm run dev:server
npm run dev:client

# Tests
npm run test:server    # Jest + Supertest + mongodb-memory-server
npm run test:client    # Vitest + React Testing Library
npm test               # Both suites

# Production build
npm run build          # Builds frontend into client/dist
```

---

## Deployment Configuration (Vercel + Render + MongoDB Atlas)

- **Database (MongoDB Atlas)**: Provision cluster, whitelist Render egress IPs, set `MONGODB_URI` with the `devtrack` database name.
- **Backend (Render)**:
  - Root directory: `server`
  - Build command: `npm install`
  - Start command: `npm start`
  - Required env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your exact Vercel URL — startup intentionally fails if missing in production).
  - Recommended for persistent uploads: configure `STORAGE_PROVIDER=s3` with S3-compatible bucket credentials.
- **Frontend (Vercel)**:
  - Root directory: `client`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Env var: `VITE_API_URL=https://<your-render-service>.onrender.com/api`
  - SPA routing fallback is already configured via `client/vercel.json`.

---

## Security Controls (Including Phase A Hardening)

- **Authentication Rate Limiting**: Zero-dependency fixed-window IP rate limiter on `/api/auth/login`, `/api/auth/register`, and `/api/auth/activate` returning HTTP `429 RATE_LIMITED` with `Retry-After` and `X-RateLimit-*` headers.
- **Account-Aware Login Lockout**: Tracks consecutive failed attempts per account (`failedLoginAttempts`, `lockUntil`, `select: false`); locks after `LOGIN_MAX_FAILED_ATTEMPTS` (default `5`) for `LOGIN_LOCKOUT_MS` (default `15m`) returning `429 ACCOUNT_LOCKED`, and resets on successful login.
- **Upload Authorization Before Multer**: `POST /api/projects/:projectId/documents` strictly enforces `authenticate` → `validate(projectIdParamSchema)` → `requireProjectAccess` → `Multer` → `validate(uploadDocumentSchema)` → file validation & storage. Unauthorized requests are rejected with `403` before buffering file bytes into memory.
- **Filename Sanitization**: Shared `sanitizeFilenameForHeader()` strips CRLF, null bytes, ASCII control chars, quotes, backslashes, and path components from `Content-Disposition` headers in both direct streaming and S3 signed URL downloads.
- **Production-Safe CORS**: Fails startup in `NODE_ENV=production` if neither `CLIENT_URL` nor `CLIENT_ORIGIN` is configured; strips wildcards (`*`) when credentials are enabled; allows `localhost:5173`/`5174` only in development; explicitly restricts allowed methods and headers; preserves non-browser requests without an `Origin` header.
- **Account-State Enumeration Protection**: Unactivated/invited accounts and inactive accounts with wrong passwords return generic `401 INVALID_CREDENTIALS` before disclosing account state.

---

## UI Design System

- **Visual Identity**: Obsidian Navy (`#0B0A1F` structural sidebar, `#030712` ink/primary CTAs), crisp Paper White (`#FFFFFF`) surfaces over soft Alabaster (`#F4F5F9`) canvas with `#E3E6F0` hairline borders, and restrained Electric Royal Indigo (`#3B4FD8`) accents.
- **Typography**: Self-hosted **Google Sans** (`"GS"`, weights `400`, `500`, `600`, `700`) served from `client/public/fonts/*.woff2` (zero external font CDN dependency).
- **Light & Dark Themes**: Centralized CSS variables in `client/src/index.css` powering both light mode and a deliberate obsidian-navy dark theme (`#050712` canvas, `#0E1124` surfaces, `#242848` borders) persisted in `localStorage`.

---

## Screenshots

### 1. Sign In (Authentication)
![DevTrack Login Page](docs/screenshots/01-login-page.jpg)

### 2. Authenticated Workspace Overview
![DevTrack Authenticated Workspace Overview](docs/screenshots/02-authenticated-overview.png)

### 3. Manager Dashboard — KPIs, Task Distribution & Workload
![DevTrack Manager Dashboard Overview](docs/screenshots/03-manager-dashboard-top.png)

### 4. Manager Dashboard — Progress, Issue Severity & Recent Activity
![DevTrack Manager Dashboard Progress and Activity](docs/screenshots/04-manager-dashboard-bottom.png)

### 5. Projects Directory
![DevTrack Projects Directory](docs/screenshots/05-projects.png)

### 6. Kanban Task Board
![DevTrack Kanban Task Board](docs/screenshots/06-task-board.png)

### 7. Issue Tracker
![DevTrack Issue Tracker](docs/screenshots/07-issue-tracker.png)

### 8. Employee Directory
![DevTrack Employee Directory](docs/screenshots/08-employee-directory.png)

### 9. Timesheets & Live Timer (Employee View)
![DevTrack Timesheets and Live Timer](docs/screenshots/09-timesheets.png)

### 10. Project Milestones
![DevTrack Project Milestones](docs/screenshots/10-milestones.png)

### 11. Project Documents & Upload Modal
![DevTrack Project Documents Upload Modal](docs/screenshots/11-documents-upload.png)

---

## AI Development Experience (Code0 Review Workflow)

During DevTrack development, **Code0** was used as an independent AI-powered code review and verification assistant alongside the primary development environment. It helped analyze source code, identify potential bugs, review architecture, investigate UI inconsistencies, audit security, and evaluate implementation quality before changes were accepted.

**Key areas where Code0 was used:**

1. **Architecture & Code Quality:** Reviewed MERN architecture, API structure, controllers, services, database models, and frontend-backend integration.
2. **UI/UX Review:** Investigated design inconsistencies, CSS issues, theme tokens, responsive layouts, and component styling.
3. **Security Audits:** Reviewed JWT authentication, RBAC, CORS configuration, API authorization, rate limiting, and account enumeration risks.
4. **File Security & IDOR:** Audited document uploads, MIME and magic-byte validation, Multer middleware ordering, filename sanitization, and download authorization.
5. **Backend & Database Review:** Examined API workflows, Mongoose models, data validation, business logic, and cascading operations.
6. **Testing & Debugging:** Analyzed Jest, Supertest, and Vitest results, investigated failures, and reviewed regression risks.
7. **GitHub Readiness:** Audited Git status, environment files, `.gitignore`, potential secret exposure, README accuracy, and submission readiness.

**Workflow:** Implement → Independent Code0 Review → Investigate Findings → Apply Relevant Fixes → Run Tests → Verify.

Code0 was primarily used in read-only mode. Its findings were checked against actual source code and test results before implementation, helping avoid unnecessary changes and improve DevTrack's code quality, security, and reliability.

## Known Limitations & Future Improvements

**Not yet implemented (planned / out of scope for current submission):**
- **Refresh-token rotation & server-side logout invalidation**: Access tokens currently remain stateless JWTs (`7d` default); logout clears client storage only.
- **Password reset flow** (`forgot-password` / `reset-password` with single-use hashed expiring tokens).
- **Outbound SMTP email delivery** (employee invitation tokens are returned to the manager for manual sharing).
- **Redis-backed / distributed rate limiting** (current IP rate limiter is in-memory per Node.js instance).
- **Real-time WebSocket/SSE push notifications** (notifications are persistent in MongoDB and refresh on navigation/actions).
- **Automated live Chrome screenshots** in CI/headless browser environments.
