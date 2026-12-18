# DevTrack – Enterprise Project Operations & Workforce Productivity Platform

DevTrack is a full-stack MERN platform for engineering organizations to manage projects, tasks, issues, employees, departments, teams, weekly timesheets & live timers, project milestones, risks & blockers, access-controlled project documents, role-based dashboards, in-app notifications, and audit trails.

---

## Implemented Features (Phases 1, 2 & 3)

- **Role-Based Access Control (`MANAGER` / `EMPLOYEE`)**: Backend middleware (`authenticate`, `requireManager`) and object-level checks across every endpoint, paired with role-aware navigation and cross-tab token synchronization in `AuthContext`.
- **Secure Authentication & Onboarding**: Public signup forces `EMPLOYEE`, `bcrypt` (`10` rounds) password hashing, JWT Bearer auth, one-time manager bootstrap, legacy role migration, and SHA-256 token-based employee activation (`7d` expiry; manual activation link sharing).
- **Enterprise Application Shell & Visual Identity**:
  - Redesigned **Slate & Precision Blue** design system (`#263442` Deep Slate sidebar, `#2563EB` Primary Blue, `#0F766E` Secondary Teal, `#F3F5F7` light canvas, `#E1E6EB` borders) with centralized CSS variables (`client/src/index.css` + `tailwind.config.js`) and purposeful **Deep Graphite Dark Mode** (`#0F1419` / `#161D24`).
  - Collapsible Deep Slate sidebar (`Workspace`, `Workforce`, `Project Operations`, `Management`) with left blue active-route indicators, bottom user summary + sign out, smooth mobile drawer, and clickable breadcrumb navigation.
  - **Debounced Cross-Entity Global Search (`⌘K` / `Ctrl+K`)**: Authorization-aware search across Projects, Tasks, Issues, Employees, Milestones, Risks & Blockers, and Documents using existing backend endpoints.
  - **Account Menu, Theme Toggle & Split AuthLayout**: Header theme switcher, `/settings` appearance preferences (`localStorage['devtrack_theme']`), profile dropdown (`My Profile`, `Settings`, theme toggle, `Sign out`), global `ToastProvider`, and split enterprise authentication screens (`Login`, `Register`, `Activate`).
- **Role-Specific Dashboards & Analytics**:
  - **Manager Dashboard**: Executive header with current date, compact 5-column KPI row (`KpiCard` with non-truncated labels), balanced 2-column analytics (Task Distribution, Project Portfolio Status SVG donut, Employee Workload & Department Workload), filterable **Project Health & Operations** `DataTable`, Risk & Delivery summary (Critical Risks, Unresolved Blockers, Upcoming & Overdue Milestones), Team Working Hours chart, Pending Approvals, and scrollable Recent Activity.
  - **Employee Dashboard**: Personalized greeting, project & completion KPIs, Today & Weekly logged hours, live ticking **Running Timer** widget (synced from `/api/timesheets/my`), My Assigned Tasks, Assigned Milestones, Personal Open Blockers, Deadlines, and Recent Activity.
- **Redesigned Project Workspace (`/projects/:id`)**:
  - Command header with status badge, owner avatar, member avatar stack, schedule dates, and live task completion progress bar.
  - Tabbed workspace (`Overview`, `Tasks`, `Issues`, `Milestones`, `Risks`, `Documents`, `Timesheets` [Manager], `Activity`) preserving deep links to dedicated module views.
- **Reusable UI Primitives & Enterprise Data Tables**:
  - Shared `client/src/components/ui/` library (`PageHeader`, `KpiCard`, `Button`, `Input`, `Select`, `DatePicker`, `Badge`, `Avatar`, `ProgressBar`, `Modal`, `ConfirmDialog`, `Dropdown`, `Tabs`, `Tooltip`, `Skeleton`, `EmptyState`, `ErrorState`, `ChartContainer`, `DataTable`).
  - Sortable, responsive `DataTable` views across Projects, Tasks (`Board | Table`), Issues (`List | Table`), Milestones (`Cards | Table`), Risks (`List | Table`), Documents, Employees (`Table | Cards`), and Audit Logs.
- **Employee Directory & Enhanced Profiles**:
  - Searchable, filterable directory (`EMP-*`, department, team, employment status, role) with `Table | Cards` view.
  - Employee Profile page displaying avatar, badges, workload & assigned projects, working-hour summary & timesheet history (for Managers and self), recent actor activity, and role/status management.
- **Notification Center (`/notifications`) & Audit Trail (`/audit-logs`)**:
  - Header notification popover with unread counter and one-click mark-read/mark-all-read; Notification Center grouped by date (`Today`, `Yesterday`, `Earlier`) with unread filtering.
  - Manager-only Audit Logs table filterable by entity (`project`, `task`, `issue`, `milestone`, `risk`, `document`, `timesheet`, `employee`, `department`, `team`).
- **Timesheets, Milestones, Risks & Pluggable Document Storage**:
  - Live start/stop timers, manual time entries with overlap/24h checks, and manager approval/rejection workflows.
  - Task-backed milestone progress & approaching/overdue alerts; server-scored risk/blocker matrix & comments; multipart document uploads with magic-byte verification and Local / S3-compatible storage adapters.

---

## Technology Stack

- **Frontend**: React 18, Vite (route-level `React.lazy` + `Suspense` code splitting), JavaScript, Tailwind CSS (`darkMode: 'class'`), React Router v6, Axios, Lucide React
- **Backend**: Node.js, Express.js, JavaScript, Mongoose, MongoDB Atlas, `jsonwebtoken`, `bcrypt`, `zod`, `multer`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `helmet`, `cors`, `morgan`
- **Testing**: Jest, Supertest, `mongodb-memory-server`, Vitest, React Testing Library

---

## System Architecture & Folder Structure

```text
React SPA (Vite + Tailwind + AuthContext + ThemeContext + ToastContext)
   │  HTTPS + JWT Bearer Token (Axios interceptors, cross-tab token sync)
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
│   ├── tailwind.config.js             # Semantic RGB tokens + darkMode: 'class'
│   └── src/
│       ├── index.css                  # Light & Dark CSS design tokens
│       ├── App.jsx                    # ThemeProvider, ToastProvider, AuthProvider, lazy routes
│       ├── components/
│       │   ├── ui/                    # Reusable enterprise UI primitives & DataTable
│       │   ├── AppShell.jsx           # Collapsible sidebar, global search, theme toggle, notifications, profile menu
│       │   └── ...                    # Domain forms, charts, Kanban board, meta badges
│       ├── context/                   # AuthContext (cross-tab sync), ThemeContext, ToastContext
│       ├── hooks/                     # useAuth, useTheme, useToast
│       ├── pages/                     # Workspace, Dashboard, Projects, ProjectDetails (tabbed workspace),
│       │                              # Tasks, Issues, Employees, EmployeeProfile, TeamsDepartments,
│       │                              # Timesheets, Milestones, Risks, Documents, Notifications, AuditLogs, Settings
│       ├── services/                  # Domain API clients + searchService.js
│       └── test/                      # Vitest + RTL test suites (incl. phase3.test.jsx)
└── server/
    ├── .env.example
    └── src/
        ├── models/                    # 16 Mongoose schemas
        ├── validators/                # Zod request validators per domain
        ├── services/                  # Business logic, storage.service.js (Local & S3), dashboard aggregations
        ├── controllers/               # Route controllers
        ├── routes/                    # /api/* routers
        ├── middleware/                # auth.middleware, validate, upload.middleware, errorHandler
        ├── scripts/                   # migrateRoles.js, bootstrapManager.js
        └── tests/                     # Jest + Supertest + mongodb-memory-server suites
```

---

## Database Models & Role Permission Matrix

- **`TimeEntry` & `Timesheet`**: `TimeEntry` links `employee`, `project`, optional `task`, and parent `timesheet`. `Timesheet` enforces unique `{ employee, weekStartDate }` and tracks weekly `entries`, `totalMinutes`, `status`, `reviewedBy`, and `reviewComment`.
- **`Milestone`**: Links `project`, `owner`, and `linkedTasks` (`[Task]`, same-project validated) with derived progress percentages and overdue detection.
- **`ProjectRisk` & `RiskComment`**: `ProjectRisk` links `project`, `reportedBy`, optional `owner`, server-computed `severity`, `type` (`risk | blocker`), `status`, and `mitigationPlan`; `RiskComment` links `risk` and `author`.
- **`ProjectDocument`**: Links `project`, `uploadedBy`, optional `relatedTask`, optional `relatedIssue`, storing `storageKey`, `storageProvider` (`local | s3`), `mimeType`, `size`, and `category`.
- **Core Models**: `User`, `Department`, `Team`, `Project`, `Task`, `TaskComment`, `Issue`, `IssueComment`, `Notification`, and `Activity`.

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
| Employee Dashboard, Notifications & Settings | Yes | Yes |

---

## Navigation Structure

- **Workspace**: Overview (`/`), Dashboard (`/dashboard`), Projects (`/projects`), Tasks (`/tasks`), Issues (`/issues`)
- **Workforce**: Employees (`/employees`), Teams & Departments (`/teams`), Timesheets (`/timesheets`)
- **Project Operations**: Milestones (`/milestones`), Risks & Blockers (`/risks`), Documents (`/documents`)
- **Management**: Notifications (`/notifications`), Audit Logs (`/audit-logs`, Manager-only), Settings (`/settings`)

---

## Environment Variables & Setup

Backend (`server/.env`):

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

### Local Setup & Testing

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

Tests & Production Build:

```bash
npm run test:server
npm run test:client
npm run build
```

---

## Screenshots

- *Add verified UI screenshots of the Manager Dashboard (Light & Dark), Employee Dashboard, Project Workspace Tabs, Kanban Board, Global Search, and Employee Directory here after capturing from your running environment.*

---

## Current Limitations & Future Roadmap

**Implemented Now (Phases 1, 2 & 3)**: RBAC, cross-tab auth sync, invite activation, employees/departments/teams, projects, Kanban + table tasks, issues + comments, timesheets & live timers with approvals, milestones, risks & blockers, document storage (Local + S3), Manager & Employee dashboards with SVG analytics, Project Workspace tabs, debounced cross-entity global search, light/dark themes, reusable UI primitives, and route-level lazy loading.

**Current Limitations**:
- Notifications are persistent in MongoDB and refresh on navigation/actions; real-time WebSocket/SSE push delivery is not implemented.
- Employee invitation tokens are returned to the manager for manual sharing; outbound SMTP email delivery is not configured.
- Settings (`/settings`) stores UI appearance preferences client-side and surfaces workspace governance policy without modifying backend workspace configuration schemas.

**Future Roadmap**:
- Outbound SMTP email delivery & scheduled background reminder worker.
- Real-time notification streaming over WebSockets / Server-Sent Events.
- Sprint cycles, story points, and velocity burn-down analytics.
