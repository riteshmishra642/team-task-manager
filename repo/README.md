Team Task Manager
A full-stack collaborative task management web app built with React, Express, and PostgreSQL — similar to Trello/Asana. Organize projects, assign tasks, and track progress with a drag-and-drop Kanban board.

Features
JWT Authentication — Secure signup and login with role-based access (Admin / Member)
Dashboard — Live stats (total projects, tasks, completion rate, overdue count), bar/pie charts, and an activity feed
Project Management — Create, browse, and delete projects with member management and progress tracking
Kanban Board — Drag-and-drop tasks across Todo / In Progress / Completed columns per project
Task List — Filterable task view across all projects (filter by project, status, priority, assignee)
Profile — View your account details
Dark / Light Mode — Theme toggle, persisted per browser
Role-Based Access — Admins can create projects/tasks and manage members; Members can view and update task status
Tech Stack
Layer	Technology
Frontend	React 19, Vite, Wouter (routing), Tailwind CSS, shadcn/ui
Charts	Recharts
Drag & Drop	@dnd-kit/core, @dnd-kit/sortable
Backend	Node.js 24, Express 5
Database	PostgreSQL + Drizzle ORM
Auth	JWT (jsonwebtoken + bcryptjs)
Validation	Zod v4, drizzle-zod
API Contract	OpenAPI 3.0 (Orval codegen → React Query hooks)
Monorepo	pnpm workspaces, TypeScript 5.9
Project Structure
├── artifacts/
│   ├── api-server/          # Express 5 REST API (port 8080)
│   │   └── src/
│   │       ├── routes/      # Auth, projects, tasks, dashboard, users
│   │       └── middlewares/ # JWT auth middleware
│   └── team-task-manager/   # React + Vite frontend
│       └── src/
│           ├── pages/       # login, signup, dashboard, projects, project-detail, tasks, profile
│           ├── components/  # Layout, shadcn/ui components
│           └── lib/         # Auth context, utilities
├── lib/
│   ├── api-spec/            # OpenAPI 3.0 spec (source of truth)
│   ├── api-client-react/    # Generated React Query hooks + Zod schemas
│   ├── api-zod/             # Generated Zod schemas
│   └── db/                  # Drizzle ORM schema + migrations
└── scripts/                 # Utility scripts

Getting Started
Prerequisites
Node.js 24+
pnpm 10+
PostgreSQL database
1. Clone the repository
git clone https://github.com/riteshmishra642/team-task-manager.git
cd Team-Task-Manager

2. Install dependencies
pnpm install

3. Set environment variables
Create a .env file in the root or set these in your environment:

DATABASE_URL=postgresql://user:password@localhost:5432/team_task_manager
SESSION_SECRET=your-super-secret-jwt-key

4. Push database schema
pnpm --filter @workspace/db run push

5. Start the development servers
API Server (port 8080):

pnpm --filter @workspace/api-server run dev

Frontend (port 5173):

pnpm --filter @workspace/team-task-manager run dev

API Endpoints
Method	Endpoint	Description	Auth
POST	/api/auth/signup	Register a new user	—
POST	/api/auth/login	Login and get JWT token	—
GET	/api/auth/me	Get current user	Required
GET	/api/projects	List all projects	Required
POST	/api/projects	Create a project	Admin
GET	/api/projects/:id	Get project with tasks & members	Required
PATCH	/api/projects/:id	Update project	Admin
DELETE	/api/projects/:id	Delete project	Admin
POST	/api/projects/:id/members	Add member to project	Admin
DELETE	/api/projects/:id/members/:userId	Remove member	Admin
GET	/api/tasks	List tasks (with filters)	Required
POST	/api/tasks	Create a task	Admin
PATCH	/api/tasks/:id	Update task (status, priority, etc.)	Required
DELETE	/api/tasks/:id	Delete task	Admin
GET	/api/users	List all users	Required
GET	/api/dashboard/stats	Dashboard statistics	Required
GET	/api/dashboard/activity	Recent activity feed	Required
GET	/api/dashboard/task-breakdown	Task breakdown by project	Required
Demo Credentials
Role	Email	Password
Admin	alice@demo.com	password123
Member	bob@demo.com	password123
Development Commands
# Type-check all packages
pnpm run typecheck
# Build all packages
pnpm run build
# Regenerate API hooks from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen
# Push DB schema changes (dev only)
pnpm --filter @workspace/db run push
# Type-check frontend only
pnpm --filter @workspace/team-task-manager run typecheck

Screenshots
Login Page
Split-screen layout with app branding on the left and sign-in form on the right. Includes demo credential hints.

Dashboard
Live stat cards + bar chart (tasks by project) + donut chart (status distribution) + recent activity feed.

Kanban Board
Drag-and-drop cards across Todo / In Progress / Completed columns. Priority badges and assignee avatars shown on each card.

Tasks List
Filter by project, status, priority, and assignee. Inline status dropdown for quick updates.
