import { Router, type IRouter } from "express";
import { db, usersTable, tasksTable, activityTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { requireAuth, requireAdmin } from "../middlewares/auth.js";
import {
  CreateTaskBody,
  UpdateTaskBody,
  UpdateTaskParams,
  DeleteTaskParams,
  GetTaskParams,
  ListTasksQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function enrichTask(task: typeof tasksTable.$inferSelect) {
  const now = new Date();
  let assignedTo = null;
  if (task.assignedToId) {
    const [user] = await db.select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      role: usersTable.role,
      createdAt: usersTable.createdAt,
    }).from(usersTable).where(eq(usersTable.id, task.assignedToId));
    assignedTo = user ?? null;
  }
  return {
    ...task,
    assignedTo,
    isOverdue: task.status !== "completed" && task.dueDate != null && new Date(task.dueDate) < now,
  };
}

router.get("/tasks", requireAuth, async (req, res): Promise<void> => {
  const q = ListTasksQueryParams.safeParse(req.query);
  const filters = q.success ? q.data : {};

  let query = db.select().from(tasksTable).$dynamic();

  const conditions = [];
  if (filters.projectId) conditions.push(eq(tasksTable.projectId, filters.projectId));
  if (filters.status) conditions.push(eq(tasksTable.status, filters.status as "todo" | "in_progress" | "completed"));
  if (filters.priority) conditions.push(eq(tasksTable.priority, filters.priority as "low" | "medium" | "high"));
  if (filters.assignedTo) conditions.push(eq(tasksTable.assignedToId, filters.assignedTo));

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const tasks = await query.orderBy(tasksTable.createdAt);
  const enriched = await Promise.all(tasks.map(enrichTask));
  res.json(enriched);
});

router.post("/tasks", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [task] = await db.insert(tasksTable).values({
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    priority: (parsed.data.priority as "low" | "medium" | "high") ?? "medium",
    status: (parsed.data.status as "todo" | "in_progress" | "completed") ?? "todo",
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    projectId: parsed.data.projectId,
    assignedToId: parsed.data.assignedToId ?? null,
    createdById: req.auth!.userId,
  }).returning();

  await db.insert(activityTable).values({
    type: "task_created",
    description: `Created task "${task.title}"`,
    userId: req.auth!.userId,
    projectId: task.projectId,
  });

  res.status(201).json(await enrichTask(task));
});

router.get("/tasks/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid task id" });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(await enrichTask(task));
});

router.put("/tasks/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid task id" });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const role = req.auth!.role;
  const userId = req.auth!.userId;
  if (role !== "admin" && existing.assignedToId !== userId) {
    res.status(403).json({ error: "You can only update tasks assigned to you" });
    return;
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
  if (parsed.data.description !== undefined) updateData.description = parsed.data.description;
  if (parsed.data.priority !== undefined) updateData.priority = parsed.data.priority;
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;
  if ("dueDate" in parsed.data) updateData.dueDate = parsed.data.dueDate ? new Date(parsed.data.dueDate as any) : null;
  if ("assignedToId" in parsed.data) updateData.assignedToId = parsed.data.assignedToId ?? null;

  const [task] = await db.update(tasksTable).set(updateData).where(eq(tasksTable.id, params.data.id)).returning();

  if (parsed.data.status === "completed" && existing.status !== "completed") {
    await db.insert(activityTable).values({
      type: "task_completed",
      description: `Completed task "${task.title}"`,
      userId: req.auth!.userId,
      projectId: task.projectId,
    });
  } else if (parsed.data.status && parsed.data.status !== existing.status) {
    await db.insert(activityTable).values({
      type: "task_updated",
      description: `Updated task "${task.title}" status to ${parsed.data.status}`,
      userId: req.auth!.userId,
      projectId: task.projectId,
    });
  }

  res.json(await enrichTask(task));
});

router.delete("/tasks/:id", requireAuth, requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid task id" });
    return;
  }

  const [task] = await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id)).returning();
  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
