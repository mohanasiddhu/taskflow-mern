# TaskFlow — Smart Task & Project Management Platform

A production-grade full-stack MERN task and project management platform designed for focused engineering teams. TaskFlow combines a structured MVC Express REST API, Mongoose schemas with compound indexes, bcrypt + JWT security, live database-driven analytics, multi-facet server filtering, and a drag-and-drop Kanban board.

---

## 1. Project Overview

TaskFlow helps individual developers and software teams plan initiatives, manage daily engineering tasks, monitor deadlines, visualize completion velocity, and organize work across projects.

## 2. Problem Statement

Developers often juggle tasks across scattered spreadsheets, sticky notes, and basic to-do demos that lack project grouping, real analytics, deadline alerts, or proper multi-user data isolation. TaskFlow addresses this by providing a clean, single-workspace SaaS platform backed by authenticated REST APIs and persistent storage.

## 3. Key Features

- **Secure Authentication & User Isolation**: Account registration, duplicate email protection, bcrypt password hashing (12 salt rounds), JWT Bearer authentication, auth rate limiting, and strict per-user resource ownership checks.
- **Live Executive Dashboard**: Real-time KPI summary (Total, Completed, In Progress, Pending, Overdue, Completion Rate), 7-day productivity bar chart, priority distribution breakdown, upcoming deadline list, and recent activity feed calculated directly from database records.
- **Complete Task Management (CRUD)**: Create, inspect, edit, complete, and delete tasks with confirmation dialogs, React Hook Form validation, and both high-density List and Grid views.
- **Backend-Powered Search, Filtering & Sorting**: Search by title/description/category, filter by status, priority, category, and project, sort by creation date, due date, or priority, with server-side pagination.
- **Drag-and-Drop Kanban Board**: Move tasks across **To Do**, **In Progress**, and **Completed** columns via native drag-and-drop or keyboard-accessible quick-move controls, persisted immediately via REST APIs.
- **Project Workspaces**: Organize tasks into color-coded projects with live completion percentages.
- **Profile & Security Settings**: Update name, role title, bio, avatar style, switch between Light and Dark themes, and change passwords securely.

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router, Axios, React Hook Form, Recharts, Lucide React |
| **Backend** | Node.js, Express.js, Helmet, CORS, Express Rate Limit |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| **Database** | MongoDB Atlas + Mongoose ODM (with automatic local JSON fallback when `MONGODB_URI` is unset) |
| **Testing** | Vitest, Supertest |

## 5. Application Architecture

```
Client (React SPA + Vite)
   │  Axios (Authorization: Bearer <JWT> in memory)
   ▼
Express REST API (/api/*)
   ├── Security Layer (Helmet, CORS allowlist, Rate Limiter, JWT Auth Guard)
   ├── Routes (auth, tasks, projects, dashboard, users)
   ├── Controllers (input validation, ownership verification, live aggregation)
   ├── Repository Layer (Mongoose Models when MONGODB_URI is set)
   └── Centralized Error Middleware (consistent JSON error contract)
   ▼
MongoDB Atlas (Users, Projects, Tasks collections with compound indexes)
```

## 6. Folder Structure

```text
taskflow-mern/
├── server.ts                          # Express + Vite unified server entry point (port 3000)
├── server/
│   ├── app.ts                         # Express application factory
│   ├── config/db.ts                   # MongoDB Atlas connection manager
│   ├── controllers/                   # auth, task, project, dashboard, user controllers
│   ├── middleware/                    # authMiddleware, errorMiddleware, rateLimitMiddleware
│   ├── models/                        # Mongoose schemas: User, Project, Task
│   ├── repositories/dataStore.ts      # Unified Mongoose + local fallback persistence layer
│   ├── routes/                        # REST API route definitions
│   ├── utils/                         # JWT utilities & strict input validators
│   └── tests/api.test.ts              # Vitest + Supertest API integration suite
├── src/
│   ├── App.tsx                        # Router & protected route definitions
│   ├── index.css                      # Tailwind v4 & typography tokens
│   ├── context/                       # AuthContext, ThemeContext, ToastContext
│   ├── services/api.ts                # Axios client & typed API endpoints
│   ├── types/index.ts                 # Shared domain types
│   ├── components/                    # Layout shell, TaskModal, TaskDetailDrawer, ConfirmDialog
│   └── pages/                         # Auth, Dashboard, Tasks, Kanban, Projects, Profile
├── docs/CODE0_DEV_LOG.md              # Code0 VS Code extension activity log template
├── .env.example                       # Environment variable template (no secrets)
└── package.json
```

## 7. Database Schema Overview

### User (`server/models/User.ts`)
- `name` (String, required, 2–80 chars)
- `email` (String, required, unique, lowercase, indexed)
- `password` (String, bcrypt hashed, `select: false`)
- `roleTitle`, `bio`, `avatarPreference`
- `createdAt`, `updatedAt`

### Project (`server/models/Project.ts`)
- `name`, `description`, `color`
- `user` (ObjectId ref `User`, indexed)
- Compound index: `{ user: 1, name: 1 }`

### Task (`server/models/Task.ts`)
- `title`, `description`
- `status`: `'Pending' | 'In Progress' | 'Completed'`
- `priority`: `'Low' | 'Medium' | 'High'`
- `category` (String, indexed)
- `dueDate` (Date | null, indexed), `completedAt` (Date | null)
- `project` (ObjectId ref `Project`, nullable)
- `user` (ObjectId ref `User`, required, indexed)
- Compound indexes: `{ user: 1, status: 1 }`, `{ user: 1, dueDate: 1 }`, `{ user: 1, priority: 1 }`, `{ user: 1, createdAt: -1 }`

## 8. API Documentation

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user, hash password, issue JWT |
| `POST` | `/api/auth/login` | Public | Verify credentials and issue JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user |
| `GET` | `/api/tasks` | Bearer JWT | List tasks (`search`, `status`, `priority`, `category`, `projectId`, `sortBy`, `sortOrder`, `page`, `limit`) |
| `POST` | `/api/tasks` | Bearer JWT | Create a new task |
| `GET` | `/api/tasks/:id` | Bearer JWT | Fetch single task (user-scoped) |
| `PUT` | `/api/tasks/:id` | Bearer JWT | Update task fields or Kanban status |
| `DELETE` | `/api/tasks/:id` | Bearer JWT | Delete task (user-scoped) |
| `GET` | `/api/projects` | Bearer JWT | List user projects with live task completion counts |
| `POST` | `/api/projects` | Bearer JWT | Create a new project |
| `DELETE` | `/api/projects/:id` | Bearer JWT | Delete project and unlink associated tasks |
| `GET` | `/api/dashboard/stats` | Bearer JWT | Live KPI summary, weekly chart, priority distribution, deadlines, alerts |
| `GET` | `/api/users/profile` | Bearer JWT | Fetch user profile |
| `PUT` | `/api/users/profile` | Bearer JWT | Update name, role title, bio, avatar style |
| `PUT` | `/api/users/password` | Bearer JWT | Verify current password and update bcrypt hash |

## 9. Installation & Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/taskflow-mern.git
cd taskflow-mern

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
```

## 10. Environment Variables

Configure `.env` (never commit `.env` to Git):

| Variable | Required | Description |
| :--- | :--- | :--- |
| `MONGODB_URI` | Production | MongoDB Atlas connection string (`mongodb+srv://...`) |
| `JWT_SECRET` | Production | High-entropy signing secret (32+ characters) |
| `JWT_EXPIRES_IN` | Optional | Token lifetime (default: `7d`) |
| `PORT` | Optional | Server port (default: `3000`) |
| `APP_URL` | Production | Public frontend origin for CORS allowlist |
| `VITE_API_BASE_URL` | Split Deploy | Backend base URL when deploying frontend separately on Vercel |

## 11. Running the Application

```bash
# Run unified full-stack development server (Express API + Vite frontend on port 3000)
npm run dev

# Type-check codebase
npm run lint

# Build production frontend bundle
npm run build
```

## 12. Testing Instructions & Results

Run the automated backend integration test suite (Vitest + Supertest):

```bash
npm test
```

Verified workflows covered in `server/tests/api.test.ts`:
1. User registration and password omission from responses
2. Duplicate email registration prevention (`409 Conflict`)
3. Successful login with valid credentials
4. Invalid login rejection (`401 Unauthorized`)
5. Protected route enforcement without valid JWT
6. Task creation and field validation
7. Task retrieval (single & paginated list)
8. Task updating & Kanban status transitions
9. Task deletion
10. Backend search, status/priority/category filtering, and due-date sorting
11. Cross-user unauthorized access prevention
12. Live dashboard statistics aggregation, profile updates, and password rotation

## 13. Deployment Guide

### Database (MongoDB Atlas)
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user with read/write permissions.
3. Whitelist your backend host IP (or configure VPC peering / allow access as appropriate) and copy the `mongodb+srv://` URI into `MONGODB_URI`.

### Backend (Render)
1. Create a new **Web Service** linked to `taskflow-mern`.
2. Build command: `npm install && npm run build`
3. Start command: `npm start`
4. Set environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `APP_URL`.

### Frontend (Vercel — Optional Split Deployment)
1. Import `taskflow-mern` into Vercel with Vite framework preset.
2. Set `VITE_API_BASE_URL` to your Render backend URL (e.g., `https://taskflow-api.onrender.com`).
3. Add your Vercel domain to `APP_URL` on Render so CORS accepts requests cleanly.

## 14. Screenshots

> Capture and commit screenshots of your running local/deployed views into `docs/screenshots/` before final submission:
> - `docs/screenshots/dashboard.png` — Executive Overview & Analytics
> - `docs/screenshots/tasks.png` — Task List & Multi-Facet Filters
> - `docs/screenshots/kanban.png` — Drag-and-Drop Kanban Board
> - `docs/screenshots/auth.png` — Split-Screen Authentication

## 15. Code0 AI Development Experience

Document your actual VS Code Code0 extension sessions in [`docs/CODE0_DEV_LOG.md`](docs/CODE0_DEV_LOG.md). Keep only verified interactions you personally ran in VS Code.

## 16. Known Limitations

- In-memory JWT storage clears the active session on full browser tab reload by design to protect against XSS token theft; adding an `HttpOnly` refresh token endpoint is the planned next step for persistent sessions across reloads.
- Email verification and password-reset emails require an SMTP/transactional email provider.

## 17. Future Improvements

- `HttpOnly` refresh token rotation for silent session persistence across page refreshes.
- Team workspaces with shared project invitations and role-based access control.
- Real-time collaborative Kanban updates over WebSockets.
- CSV/JSON sprint export and recurring task schedules.
