# DevTrack – Enterprise Project Operations & Workforce Productivity Platform

DevTrack is a full-stack MERN platform for engineering organizations to manage projects, tasks, issues, employees, departments, teams, weekly timesheets & live timers, project milestones, risks & blockers, access-controlled project documents, role-based dashboards, in-app notifications, and audit trails.

---

## Implemented Features (Phase 1 & Phase 2)

- **Role-Based Access Control (`MANAGER` / `EMPLOYEE`)**: Backend middleware (`authenticate`, `requireManager`) and object-level checks across every endpoint.
- **Secure Authentication & Onboarding**: Public signup forces `EMPLOYEE`, `bcrypt` (`10` rounds) password hashing, JWT Bearer auth, one-time manager bootstrap, legacy role migration, and SHA-256 token-based employee activation (`7d` expiry; manual activation link sharing).
- **Employee Directory, Departments & Teams**: Searchable directory (`EMP-*`), department/team/status filtering, workload metrics, manager-controlled invites, org assignments, role/status management, and department/team CRUD.
- **Projects, Kanban Tasks & Issue Tracking**: Project lifecycle management with cascading deletion cleanup, 4-column task board, task & issue comments, member task creation (self-assigned or unassigned only), and severity-triaged issue tracking.
- **Module A – Timesheets & Time Tracking**:
  - Live start/stop task timers and manual time entries (`TimeEntry`) grouped into UTC Monday–Sunday `Timesheet` records.
  - Backend-calculated totals, daily 24h capacity checks, time-range overlap rejection (`409`), draft/rejected editing, and manager approval/rejection workflows preventing self-approval and post-approval tampering.
- **Module B – Project Milestones**:
  - Milestone lifecycle (`upcoming`, `in-progress`, `completed`, `overdue`) with cross-project task validation, automatic completion percentage calculation from linked tasks, overdue detection, and deduplicated approaching/overdue notifications.
- **Module C – Project Risks & Blockers**:
  - Risk & blocker register (`ProjectRisk`) with server-computed severity matrix (`probability` × `impact`), overdue blocker detection, owner assignment (`MANAGER`), mitigation progress tracking, chronological update comments (`RiskComment`), critical risk/blocker escalation alerts, and audit logging.
- **Module D – Project Documents & Pluggable Storage**:
  - Secure multipart document library (`ProjectDocument`) with `multer` upload handling, strict extension allowlist + dangerous-extension blocklist + file magic-byte signature verification, safe UUID storage keys (preventing path traversal), local filesystem adapter (`STORAGE_PROVIDER=local`) and S3-compatible adapter (`STORAGE_PROVIDER=s3` with short-lived signed URLs or authenticated streaming), preview support, task/issue attachment linking, and uploader/manager deletion cleanup.
- **Role-Specific Dashboards, Notifications & Audit Trail**:
  - Manager Dashboard: workforce counts, pending timesheet approvals, total approved hours, team working hours summary, upcoming & overdue milestones, critical risks, unresolved blockers, project health, department workload, and audit activity.
  - Employee Dashboard: today's & weekly logged hours, timesheet submission status, assigned tasks & deadlines, assigned milestones, personal open blockers, active projects, and personal activity.
  - Grouped dark charcoal-green sidebar (`Workspace`, `Workforce`, `Project Operations`, `Management`) with global search and notification bell popover.

---

## Technology Stack

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router v6, Axios, Lucide React
- **Backend**: Node.js, Express.js, JavaScript, Mongoose, MongoDB Atlas, `jsonwebtoken`, `bcrypt`, `zod`, `multer`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `helmet`, `cors`, `morgan`
- **Testing**: Jest, Supertest, `mongodb-memory-server`, Vitest, React Testing Library

---

## System Architecture & Folder Structure

```text
React SPA (Vite + Tailwind + AuthContext)
   │  HTTPS + JWT Bearer Token (Axios interceptors, Blob download/preview)
   ▼
Express REST API (/api/*)
   ├── Middleware: helmet, cors, morgan, json, authenticate, requireManager, validate (Zod), multer upload, errorHandler
   ├── Controllers & Services: RBAC guards, timesheet/milestone/risk engines, storage abstraction (Local / S3), MongoDB aggregations
   └── Mongoose Models: User, Department, Team, Project, Task, TaskComment, Issue, IssueComment,
                        TimeEntry, Timesheet, Milestone, ProjectRisk, RiskComment, ProjectDocument, Notification, Activity
```

```text
DevTrack/
├── package.json
├── README.md
├── client/
│   ├── vercel.json
│   └── src/
│       ├── components/                # AppShell, RoleRoute, ProtectedRoute, dashboard/project/task/issue/milestone/risk forms
│       ├── context/                 # AuthContext
│       ├── hooks/                   # useAuth
│       ├── pages/                     # Dashboard, Projects, Tasks, Issues, Employees, TeamsDepartments,
│       │                              # Timesheets, Milestones, MilestoneDetails, Risks, RiskDetails, Documents, Notifications, AuditLogs
│       ├── services/                  # Domain API clients including timesheetService, milestoneService, riskService, documentService
│       └── test/                      # Vitest + RTL specs
└── server/
    ├── .env.example
    └── src/
        ├── models/                    # 16 Mongoose schemas (incl. TimeEntry, Timesheet, Milestone, ProjectRisk, RiskComment, ProjectDocument)
        ├── validators/                # Zod request validators per domain
        ├── services/                  # Business logic, storage.service.js (Local & S3), dashboard aggregations
        ├── controllers/               # Route controllers
        ├── routes/                    # /api/* routers
        ├── middleware/                # auth.middleware, validate, upload.middleware, errorHandler
        ├── scripts/                   # migrateRoles.js, bootstrapManager.js
        └── tests/                     # Jest + Supertest + mongodb-memory-server suites
```

---

## Database Models & Relationships

- **`TimeEntry` & `Timesheet`**: `TimeEntry` links `employee` (`User`), `project` (`Project`), optional `task` (`Task`), and parent `timesheet` (`Timesheet`). `Timesheet` enforces unique `{ employee, weekStartDate }` and tracks weekly `entries`, `totalMinutes`, `status`, `reviewedBy`, and `reviewComment`.
- **`Milestone`**: Links `project` (`Project`), `owner` (`User`), and `linkedTasks` (`[Task]`, same-project validated) with derived progress percentages and overdue detection.
- **`ProjectRisk` & `RiskComment`**: `ProjectRisk` links `project` (`Project`), `reportedBy` (`User`), optional `owner` (`User`), server-computed `severity`, `type` (`risk | blocker`), `status`, and `mitigationPlan`; `RiskComment` links `risk` and `author`.
- **`ProjectDocument`**: Links `project` (`Project`), `uploadedBy` (`User`), optional `relatedTask` (`Task`), optional `relatedIssue` (`Issue`), storing `storageKey`, `storageProvider` (`local | s3`), `mimeType`, `size`, and `category` (binary payloads are stored outside MongoDB).
- **Phase 1 Models**: `User`, `Department`, `Team`, `Project`, `Task`, `TaskComment`, `Issue`, `IssueComment`, `Notification` (with optional `dedupeKey`), and `Activity` (expanded `entityType` enum covering `timesheet`, `milestone`, `risk`, `document`).

---

## Role Permission Matrix

| Capability | `MANAGER` | `EMPLOYEE` |
| --- | :---: | :---: |
| Projects CRUD & Member Management | Yes | View accessible projects only |
| Tasks Create / Assign / Delete | Full access | Create (unassigned/self only), update own, comment |
| Issues Report, Update & Resolve | Full access (including assign & resolve/close) | Report, comment, update open/in-progress on own |
| Employees, Departments & Teams Admin | Yes | View directory & org; edit own contact/skills |
| Timesheets & Live Timers | Log time, filter & approve/reject others' sheets (no self-approval) | Log time, edit/delete draft/rejected entries, submit weekly sheet |
| Project Milestones | Create, edit, link tasks, delete | View accessible milestones & progress |
| Risks & Blockers | Report, assign owners, edit priority, resolve/close, delete | Report, comment, update mitigation progress if owner |
| Project Documents | Upload, preview/download (project member), delete | Upload, preview/download (project member), delete own uploads only |
| Manager Dashboard & Audit Logs | Yes | No (`403 FORBIDDEN`) |
| Employee Dashboard & Notifications | Yes | Yes |

---

## Core Workflows

### Timesheet Workflow
1. Employees log hours manually (`durationMinutes` or `startTime` + `endTime` validated against overlaps and 24h daily cap) or run a live timer (`mode: 'timer'`).
2. Stopping a timer (`PATCH /api/timesheets/entries/:id` with `{ stopTimer: true }`) records elapsed minutes and keeps the entry in `draft`.
3. Submitting the week (`POST /api/timesheets/submit`) locks the weekly sheet as `submitted` and notifies the reporting manager or workspace managers.
4. Managers filter submissions at `GET /api/timesheets/manager` and approve (`PATCH /api/timesheets/:id/approve`) or reject with a required reason (`PATCH /api/timesheets/:id/reject`). Rejected sheets reopen for edits and resubmission; approved sheets are permanently locked.

### Milestone & Risk Workflows
- **Milestones**: Managers create milestones and attach tasks from the same project. Progress (`completed / total`) and statuses (`upcoming`, `in-progress`, `completed`, `overdue`) update dynamically, triggering deduplicated approaching (`<= 3d`) and overdue notifications.
- **Risks & Blockers**: Members log `risk` or `blocker` items; the backend computes `severity` from `probability` × `impact`. Critical risks and high/critical blockers notify project owners immediately. Managers assign owners, adjust priority, and mark items `resolved` or `closed`.

### Document Storage Architecture
- Uploaded files are buffered in memory via `multer` (`MAX_UPLOAD_SIZE_MB` limit, default `10 MB`), verified against an explicit extension allowlist, MIME match, and binary/text magic-byte signatures, then stored under `<projectId>/<uuid>.<ext>`.
- **Development (`STORAGE_PROVIDER=local`)**: Stores objects inside `LOCAL_UPLOAD_DIR` (gitignored) with path-traversal protection (`resolveSafeLocalPath`).
- **Production (`STORAGE_PROVIDER=s3`)**: Streams objects to/from an S3-compatible bucket (AWS S3, Cloudflare R2, MinIO, etc.) and supports short-lived signed download URLs (`?mode=signed-url`). Never stores binary contents in MongoDB and never assumes ephemeral hosting disks (such as Render) are persistent.

---

## New & Updated API Endpoints

All routes require `Authorization: Bearer <token>` except `/api/health`, `/api/auth/register`, `/api/auth/login`, and `/api/auth/activate`.

- **Timesheets (`/api/timesheets`)**:
  - `GET /api/timesheets/my` (`?weekStart=YYYY-MM-DD`)
  - `POST /api/timesheets/entries` (manual entry or start timer)
  - `PATCH /api/timesheets/entries/:id` (edit entry or stop timer)
  - `DELETE /api/timesheets/entries/:id`
  - `POST /api/timesheets/submit`
  - `GET /api/timesheets/manager` (`MANAGER`: `status`, `employee`, `department`, `project`, `startDate`, `endDate`)
  - `PATCH /api/timesheets/:id/approve`, `PATCH /api/timesheets/:id/reject` (`MANAGER`)
- **Milestones (`/api/milestones` & `/api/projects/:projectId/milestones`)**:
  - `GET /api/milestones`, `GET /api/projects/:projectId/milestones`
  - `POST /api/projects/:projectId/milestones` (`MANAGER`)
  - `GET /api/milestones/:id`, `PATCH /api/milestones/:id` (`MANAGER`), `PATCH /api/milestones/:id/tasks` (`MANAGER`), `DELETE /api/milestones/:id` (`MANAGER`)
- **Risks & Blockers (`/api/risks` & `/api/projects/:projectId/risks`)**:
  - `GET /api/risks`, `GET /api/projects/:projectId/risks`, `POST /api/projects/:projectId/risks`
  - `GET /api/risks/:id`, `PATCH /api/risks/:id`, `PATCH /api/risks/:id/status`, `PATCH /api/risks/:id/assign` (`MANAGER`), `DELETE /api/risks/:id` (`MANAGER`)
  - `GET /api/risks/:id/comments`, `POST /api/risks/:id/comments`
- **Project Documents (`/api/documents` & `/api/projects/:projectId/documents`)**:
  - `GET /api/documents`, `GET /api/projects/:projectId/documents`, `POST /api/projects/:projectId/documents`
  - `GET /api/documents/:id`, `GET /api/documents/:id/download` (`?inline=true`, `?mode=signed-url` for S3), `DELETE /api/documents/:id`

---

## Environment Variables (`server/.env`)

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/devtrack?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
PORT=5000
CLIENT_URL=http://localhost:5173
BOOTSTRAP_MANAGER_EMAIL=

# Document Storage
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

---

## Local Setup, Scripts & Testing

```bash
npm install
npm run install:all
npm run dev
```

Migration & First-Manager Bootstrap:
```bash
npm --prefix server run migrate:roles
npm --prefix server run bootstrap:manager
```
*(Set `BOOTSTRAP_MANAGER_EMAIL`, optional `BOOTSTRAP_MANAGER_NAME`, and `BOOTSTRAP_MANAGER_PASSWORD` in `server/.env` first.)*

Testing & Production Build:
```bash
npm run test:server
npm run test:client
npm run build
```

---

## Deployment Instructions (Render & Vercel)

- **Backend (Render)**: Root directory `server`, Build `npm install`, Start `npm start`, Health `/api/health`. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `STORAGE_PROVIDER=s3` with `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` (if non-AWS S3), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (Render disk is ephemeral).
- **Frontend (Vercel)**: Root directory `client`, Vite preset, Build `npm run build`, Output `dist` (`client/vercel.json` handles SPA routing). Set `VITE_API_URL=https://<your-render-backend>.onrender.com/api`.

---

## Implemented vs. Future Roadmap

**Implemented Now (Phases 1 & 2)**: RBAC, auth & invite activation, employees/departments/teams, projects, Kanban tasks + comments, issues + comments, timesheets & live timers with approvals, project milestones with task progress, risks & blockers register with comments, project document storage (Local + S3 adapter), role-aware dashboards, notifications, and manager audit logs.

**Future Roadmap (Phase 3+)**:
- **Outbound Email & Reminder Scheduler**: SMTP/transactional email delivery for employee invitations and scheduled background digest jobs.
- **Persistent Workspace Settings**: Workspace-wide configuration API/UI (default billable rates, milestone alert thresholds, retention policies).
- **Sprint Planning & Velocity Reporting**: Sprint cycles, story points, and velocity burn-down charts.
