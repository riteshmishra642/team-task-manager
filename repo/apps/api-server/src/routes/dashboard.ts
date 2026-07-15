import { Router, type IRouter } from "express";
import { db, usersTable, projectsTable, tasksTable, activityTable, projectMembersTable } from "@workspace/db";
import { eq, sql, lt, ne, and, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router: IRouter = Router();

router.get("/dashboard/stats", requireAuth, async (req, res): Promise<void> => {
  const userId = req.auth!.userId;
  const role = req.auth!.role;

  const now = new Date();

  let projectIds: number[] = [];
  if (role === "admin") {
    const projects = await db.select({ id: projectsTable.id }).from(projectsTable);
    projectIds = projects.map((p) => p.id);
  } else {
    const memberOf = await db.select({ projectId: projectMembersTable.projectId })
      .from(projectMembersTable)
      .where(eq(projectMembersTable.userId, userId));
    projectIds = memberOf.map((m) => m.projectId);
  }

  const totalProjects = projectIds.length;

  if (totalProjects === 0) {
    res.json({
      totalProjects: 0,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      inProgressTasks: 0,
      completionRate: 0,
    });
    return;
  }

  const tasks = await db.select({
    status: tasksTable.status,
    dueDate: tasksTable.dueDate,
  }).from(tasksTable).where(inArray(tasksTable.projectId, projectIds));

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress").length;
  const pendingTasks = tasks.filter((t) => t.status === "todo").length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "completed" && t.dueDate != null && new Date(t.dueDate) < now,
  ).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  res.json({
    totalProjects,
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    inProgressTasks,
    completionRate,
  });
});

router.get("/dashboard/activity", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select({
    id: activityTable.id,
    type: activityTable.type,
    description: activityTable.description,
    userId: activityTable.userId,
    userName: usersTable.name,
    projectId: activityTable.projectId,
    projectTitle: projectsTable.title,
    createdAt: activityTable.createdAt,
  })
    .from(activityTable)
    .innerJoin(usersTable, eq(activityTable.userId, usersTable.id))
    .leftJoin(projectsTable, eq(activityTable.projectId, projectsTable.id))
    .orderBy(sql`${activityTable.createdAt} desc`)
    .limit(30);

  res.json(rows);
});

router.get("/dashboard/task-breakdown", requireAuth, async (req, res): Promise<void> => {
  const userId = req.auth!.userId;
  const role = req.auth!.role;

  let projectList: { id: number; title: string }[] = [];

  if (role === "admin") {
    projectList = await db.select({ id: projectsTable.id, title: projectsTable.title }).from(projectsTable);
  } else {
    const memberOf = await db.select({ projectId: projectMembersTable.projectId })
      .from(projectMembersTable)
      .where(eq(projectMembersTable.userId, userId));

    if (memberOf.length > 0) {
      projectList = await db.select({ id: projectsTable.id, title: projectsTable.title })
        .from(projectsTable)
        .where(inArray(projectsTable.id, memberOf.map((m) => m.projectId)));
    }
  }

  const breakdown = await Promise.all(
    projectList.map(async (p) => {
      const tasks = await db.select({ status: tasksTable.status }).from(tasksTable).where(eq(tasksTable.projectId, p.id));
      return {
        projectId: p.id,
        projectTitle: p.title,
        todo: tasks.filter((t) => t.status === "todo").length,
        in_progress: tasks.filter((t) => t.status === "in_progress").length,
        completed: tasks.filter((t) => t.status === "completed").length,
      };
    }),
  );

  res.json(breakdown);
});

export default router;
