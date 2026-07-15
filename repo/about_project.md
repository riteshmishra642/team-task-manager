# Team Task Manager

A full-stack collaborative task management app with Kanban boards, dashboards, project management, and role-based access control.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/team-task-manager run dev` — run the frontend (port from env)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Wouter routing + shadcn/ui + Tailwind CSS + Recharts + @dnd-kit
- API: Express 5 + JWT auth (jsonwebtoken + bcryptjs)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for API contract
- `lib/db/src/schema/index.ts` — DB schema (users, projects, project_members, tasks, activity)
- `lib/api-client-react/src/generated/` — generated hooks and Zod schemas (do not edit manually)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/middlewares/auth.ts` — JWT middleware, requireAuth, requireAdmin
- `artifacts/team-task-manager/src/` — React frontend
  - `pages/` — login, signup, dashboard, projects, project-detail, tasks, profile
  - `components/layout/app-layout.tsx` — sidebar navigation layout
  - `lib/auth.tsx` — AuthProvider, useAuth hook (JWT token storage + setAuthTokenGetter)
  - `index.css` — Tailwind theme (indigo primary, dark/light modes)

## Architecture decisions

- JWT tokens stored in localStorage, injected via `setAuthTokenGetter` from api-client-react
- All API routes under `/api` prefix, routed from the shared proxy
- Role-based access: admin can create projects/tasks/manage members; members can view and update task status
- Kanban board uses @dnd-kit/core + @dnd-kit/sortable; drag to column updates task status via PATCH
- Dashboard stats and activity feed are separate API endpoints for granular caching

## Product

- **Auth**: JWT-based signup/login with admin and member roles
- **Dashboard**: Live stats (projects, tasks, completion rate, overdue), bar/pie charts, activity feed
- **Projects**: Create, browse, and delete projects with progress tracking; drag-and-drop Kanban board per project
- **Tasks**: Filterable task list across all projects (by project, status, priority, assignee); inline status update
- **Profile**: View your account details

## User preferences

- Dark theme default (storageKey: `ttm-theme`)
- Demo credentials: alice@demo.com / password123 (admin), bob@demo.com / password123 (member)

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `openapi.yaml`
- JWT_SECRET defaults to `"changeme-dev-secret"` in dev — set `SESSION_SECRET` env var for production
- `tsc --noEmit` must pass before considering type work done; use `pnpm --filter @workspace/team-task-manager run typecheck`
- `useGetMe` requires `queryKey` in its options (Orval-generated strict typing)
- @dnd-kit drag events: use `closestCenter` collision strategy, `PointerSensor` with `distance: 8` activation constraint

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
