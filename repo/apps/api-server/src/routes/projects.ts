import { Router, type IRouter } from "express";
import { db, usersTable, projectsTable, projectMembersTable, tasksTable, activityTable } from "@workspace/db";
import { eq, sql, and, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth.js";
import {
  CreateProjectBody,
  UpdateProjectBody,
  UpdateProjectParams,
  DeleteProjectParams,
  GetProjectParams,
  AddProjectMemberBody,
  AddProjectMemberParams,
  RemoveProjectMemberParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function safeId(raw: unknown): number | null {
  const id = parseInt(String(Array.isArray(raw) ? raw[0] : raw), 10);
  return Number.isNaN(id) ? null : id;
}

async function enrichProject(project: typeof projectsTable.$inferSelect) {
  const memberCount = await db.select({ count: sql<number>`count(*)::int` })
    .from(projectMembersTable)
    .where(eq(projectMembersTable.projectId, project.id));

  const taskCounts = await db.select({
    total: sql<number>`count(*)::int`,
    completed: sql<number>`count(*) filter (where status = 'completed')::int`,
  }).from(tasksTable).where(eq(tasksTable.projectId, project.id));

  return {
    ...project,
    memberCount: memberCount[0]?.count ?? 0,
    taskCount: taskCounts[0]?.total ?? 0,
    completedTaskCount: taskCounts[0]?.completed ?? 0,
  };
}

router.get("/projects", requireAuth, async (req, res): Promise<void> => {
  const userId = req.auth!.userId;
  const role = req.auth!.role;

  let projects: (typeof projectsTable.$inferSelect)[];

  if (role === "admin") {
    projects = await db.select().from(projectsTable).orderBy(projectsTable.createdAt);
  } else {
    const memberOf = await db.select({ projectId: projectMembersTable.projectId })
      .from(projectMembersTable)
      .where(eq(projectMembersTable.userId, userId));

    if (memberOf.length === 0) {
      res.json([]);
      return;
    }
    projects = await db.select().from(projectsTable)
      .where(inArray(projectsTable.id, memberOf.map((m) => m.projectId)))
      .orderBy(projectsTable.createdAt);
  }

  const enriched = await Promise.all(projects.map(enrichProject));
  res.json(enriched);
});

router.post("/projects", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db.insert(projectsTable).values({
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    status: (parsed.data.status as "active" | "completed" | "archived") ?? "active",
    createdById: req.auth!.userId,
  }).returning();

  await db.insert(projectMembersTable).values({
    projectId: project.id,
    userId: req.auth!.userId,
  });

  await db.insert(activityTable).values({
    type: "project_created",
    description: `Created project "${project.title}"`,
    userId: req.auth!.userId,
    projectId: project.id,
  });

  res.status(201).json(await enrichProject(project));
});

router.get("/projects/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project id" });
    return;
  }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const memberRows = await db.select({
    id: usersTable.id,
    name: usersTable.name,
    email: usersTable.email,
    role: usersTable.role,
    createdAt: usersTable.createdAt,
  }).from(projectMembersTable)
    .innerJoin(usersTable, eq(projectMembersTable.userId, usersTable.id))
    .where(eq(projectMembersTable.projectId, project.id));

  const taskRows = await db.select().from(tasksTable).where(eq(tasksTable.projectId, project.id));

  const userIds = [...new Set(taskRows.map((t) => t.assignedToId).filter(Boolean) as number[])];
  let assignedUsers: { id: number; name: string; email: string; role: "admin" | "member"; createdAt: Date }[] = [];
  if (userIds.length > 0) {
    assignedUsers = await db.select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
    }).from(usersTable).where(inArray(usersTable.id, userIds));
  }

  const now = new Date();
  const tasks = taskRows.map((t) => ({
    ...t,
    assignedTo: assignedUsers.find((u) => u.id === t.assignedToId) ?? null,
    isOverdue: t.status !== "completed" && t.dueDate != null && new Date(t.dueDate) < now,
  }));

  res.json({ ...project, members: memberRows, tasks });
});

router.put("/projects/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const id = safeId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "Invalid project id" });
    return;
  }

  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [project] = await db.update(projectsTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(projectsTable.id, id))
    .returning();

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(await enrichProject(project));
});

router.delete("/projects/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project id" });
    return;
  }

  const [project] = await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id)).returning();
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/projects/:id/members", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const params = AddProjectMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid project id" });
    return;
  }

  const body = AddProjectMemberBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const existing = await db.select().from(projectMembersTable)
    .where(and(eq(projectMembersTable.projectId, params.data.id), eq(projectMembersTable.userId, body.data.userId)));

  if (existing.length === 0) {
    await db.insert(projectMembersTable).values({
      projectId: params.data.id,
      userId: body.data.userId,
    });

    const [addedUser] = await db.select().from(usersTable).where(eq(usersTable.id, body.data.userId));
    await db.insert(activityTable).values({
      type: "member_added",
      description: `Added ${addedUser?.name ?? "a member"} to project "${project.title}"`,
      userId: req.auth!.userId,
      projectId: params.data.id,
    });
  }

  const memberRows = await db.select({
    id: usersTable.id,
    name: usersTable.name,
    email: usersTable.email,
    role: usersTable.role,
    createdAt: usersTable.createdAt,
  }).from(projectMembersTable)
    .innerJoin(usersTable, eq(projectMembersTable.userId, usersTable.id))
    .where(eq(projectMembersTable.projectId, params.data.id));

  const taskRows = await db.select().from(tasksTable).where(eq(tasksTable.projectId, params.data.id));
  const now = new Date();
  const tasks = taskRows.map((t) => ({
    ...t,
    assignedTo: null,
    isOverdue: t.status !== "completed" && t.dueDate != null && new Date(t.dueDate) < now,
  }));

  res.json({ ...project, members: memberRows, tasks });
});

router.delete("/projects/:id/members/:userId", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const params = RemoveProjectMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid params" });
    return;
  }

  await db.delete(projectMembersTable).where(
    and(
      eq(projectMembersTable.projectId, params.data.id),
      eq(projectMembersTable.userId, params.data.userId),
    ),
  );

  res.sendStatus(204);
});

export default router;
