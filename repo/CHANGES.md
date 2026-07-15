# What was actually fixed in this pass

Audited the whole repo (frontend, API server, shared packages) file by file.
It's a pnpm monorepo generated on Replit — React 19 + Vite + Tailwind v4 +
shadcn/ui frontend, Express 5 + Drizzle + Postgres backend, JWT auth,
already fairly well-built. Real problems found and fixed:

## 1. Build-breaking bug (would fail on Vercel, Railway, or plain `npm run build`)
`apps/team-task-manager/vite.config.ts` and `apps/mockup-sandbox/vite.config.ts`
threw a hard error and aborted the build if the `PORT` and `BASE_PATH` env
vars weren't set. Those are Replit-only conveniences — no other host sets
them, so `vite build` failed everywhere else. Now they default sensibly
instead of throwing.

## 2. Kanban drag-and-drop was non-functional
`apps/team-task-manager/src/pages/project-detail.tsx` — the board columns
were never registered as dnd-kit droppable targets. Dropping a card onto a
column that already had cards in it resolved `over.id` to that *card's* id,
not the column, so `handleDragEnd` could never match a column and silently
did nothing. Dragging a task to change its status essentially never worked
except in an edge case. Fixed by wrapping each column in `useDroppable` and
resolving the destination column from either the column itself or the task
being dropped onto.

## 3. Duplicated code
The exact same `initials(name)` helper was copy-pasted in four files
(`app-layout.tsx`, `tasks.tsx`, `project-detail.tsx`, `profile.tsx`).
Consolidated into `src/lib/utils.ts` and imported everywhere.

## 4. Responsiveness / overflow fixes
- `tasks.tsx`: task rows packed a fixed-width select + avatar + delete
  button on one non-wrapping line — overflowed horizontally on narrow
  screens. Now stacks vertically below `sm`.
- `project-detail.tsx`: header row had no `min-w-0` on the title container,
  so a long project title/description could push the row wider than the
  viewport. Action buttons now wrap instead of forcing horizontal scroll.
  Loading skeleton and Kanban grid now scale sm → lg instead of jumping
  straight from 1 to 3 columns.
- `dashboard.tsx`: stat-card grid jumped from 2 columns straight to 3 only
  at the `lg` breakpoint, leaving tablets cramped. Added a `md` step.

## 5. Production build hygiene
`runtimeErrorOverlay()` (a Replit dev-only overlay plugin) was loading
unconditionally, including in production builds. Now gated to dev only,
matching how the other Replit-only plugins were already handled.

## 6. Deployment wiring
- `apps/team-task-manager/src/main.tsx` now calls `setBaseUrl()` from the
  generated API client using a `VITE_API_URL` env var, so the frontend can
  be pointed at an API deployed on a different origin. Previously every API
  call was a relative `/api/...` fetch that only worked if frontend and
  backend shared one origin.
- Added `.env.example` documenting `VITE_API_URL`.
- Pinned `packageManager: "pnpm@10.11.0"` in the root `package.json` —
  the workspace uses a `minimumReleaseAge` setting that requires pnpm 10+,
  and without pinning it, CI/Vercel could resolve an incompatible pnpm
  version via corepack.
- Added a root `vercel.json` that builds only the frontend
  (`pnpm --filter @workspace/team-task-manager run build`), outputs to
  `apps/team-task-manager/dist/public`, and rewrites all routes to
  `index.html` for the client-side router.

# Why the backend isn't also going to Vercel

This is architecturally not a "put it on Vercel" app end-to-end, and
forcing it to be one would just trade a working deployment for a broken
one. The API (`apps/api-server`) is a persistent Express 5 server
(`app.listen(...)`) backed by Postgres via Drizzle — it's built to run as a
long-lived process, not as Vercel serverless functions, and the repo
already ships a `railway.toml` because it was designed for Railway.
Converting it to serverless functions is possible but is a real rewrite
(connection pooling, cold starts, handler wrapping) that I'm not going to
push into your repo unverified, since I have no way to run or test it here.

**The correct, working split:**
- Frontend → Vercel (now configured, see below).
- API + Postgres → Railway (already configured via `railway.toml`) or
  Render/Fly with a hosted Postgres (e.g. Neon, Supabase, Railway Postgres).
- Point the frontend at the API with one env var.

# Deploy steps (you'll need to run these — I have no network/credential access)

## 1. Push this fixed code to your GitHub repo
```bash
cd Team-Task-Manager2-main
git init   # only if you're not already tracking it
git add -A
git commit -m "Fix build config, Kanban DnD bug, responsiveness, duplicate code; add Vercel deploy config"
git remote add origin https://github.com/<you>/<your-repo>.git   # if not already set
git push origin main
```

## 2. Deploy the API + database on Railway
```bash
railway login
railway init
railway add   # add a Postgres plugin
railway variables set JWT_SECRET=$(openssl rand -hex 32)
railway up
```
`railway.toml` already points the start command at `apps/api-server`. Once
deployed, run the schema push once against that database:
```bash
DATABASE_URL=<railway-postgres-url> pnpm --filter @workspace/db run push
```
Note the API's public URL Railway gives you.

## 3. Deploy the frontend on Vercel
```bash
npm i -g vercel
vercel login
vercel --cwd .          # import the repo root — vercel.json handles the rest
```
In the Vercel project's environment variables, set:
```
VITE_API_URL=https://<your-railway-api-domain>
```
Redeploy after setting it (env vars only apply to builds after they're set).

## 4. Verify
- Visit the Vercel URL, sign in with a demo account (or sign up).
- Confirm dashboard stats/charts load (proves the API connection works).
- Open a project and drag a card between columns (proves the DnD fix).
- Resize the browser down to a phone width and check Tasks/Project pages
  don't scroll horizontally (proves the responsiveness fixes).

I can't execute steps 1–4 myself (no GitHub/Vercel/Railway credentials and
no outbound network from this environment), but everything above is
sitting configured and ready to run.
