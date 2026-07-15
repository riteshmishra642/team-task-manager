import { useState } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProject,
  useListUsers,
  useCreateTask,
  useUpdateTask,
  useDeleteTask,
  useAddProjectMember,
  useRemoveProjectMember,
  getGetProjectQueryKey,
  type TaskInput,
  type TaskUpdate,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft, Plus, UserPlus, Trash2, AlertTriangle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const taskSchema = z.object({
  title: z.string().min(1, "Title required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["todo", "in_progress", "completed"]).default("todo"),
  assignedToId: z.string().optional(),
  dueDate: z.string().optional(),
});

type TaskFormData = z.infer<typeof taskSchema>;

const priorityColors: Record<string, string> = {
  low: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  medium: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20",
  high: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

type Task = {
  id: number;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  dueDate?: string | null;
  isOverdue: boolean;
  assignedTo?: { id: number; name: string } | null;
};

function TaskCard({ task, onDelete, isAdmin }: { task: Task; onDelete: (id: number) => void; isAdmin: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-testid={`card-task-${task.id}`}
      className={`bg-card border rounded-lg p-3 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow ${
        task.isOverdue ? "border-red-500/40 bg-red-500/5" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm font-medium leading-tight flex-1">{task.title}</p>
        {isAdmin && (
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-5 w-5 flex-shrink-0 text-muted-foreground hover:text-destructive -mt-0.5">
                  <Trash2 className="w-3 h-3" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete task?</AlertDialogTitle>
                  <AlertDialogDescription>"{task.title}" will be permanently removed.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDelete(task.id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {task.description && (
        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{task.description}</p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <Badge className={`text-xs capitalize border ${priorityColors[task.priority] ?? ""}`}>
          {task.priority}
        </Badge>
        {task.isOverdue && (
          <Badge variant="destructive" className="text-xs gap-1">
            <AlertTriangle className="w-3 h-3" />
            Overdue
          </Badge>
        )}
        {task.assignedTo && (
          <Avatar className="w-5 h-5 ml-auto">
            <AvatarFallback className="text-[9px] font-semibold bg-primary/20 text-primary">
              {initials(task.assignedTo.name)}
            </AvatarFallback>
          </Avatar>
        )}
      </div>
    </div>
  );
}

const COLUMNS = [
  { id: "todo", label: "Todo", color: "bg-muted/50 border-border" },
  { id: "in_progress", label: "In Progress", color: "bg-blue-500/5 border-blue-500/20" },
  { id: "completed", label: "Completed", color: "bg-green-500/5 border-green-500/20" },
];

function KanbanColumn({
  id,
  label,
  color,
  count,
  children,
}: {
  id: string;
  label: string;
  color: string;
  count: number;
  children: React.ReactNode;
}) {
  // Registers the whole column as a dnd-kit droppable target — without this,
  // dropping a card onto a column that already contains other cards resolves
  // `over` to that card's id (a task id) rather than the column, so the
  // status update below never matches a column and silently no-ops.
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl border p-3 min-h-[400px] transition-colors ${color} ${
        isOver ? "ring-2 ring-primary/40" : ""
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">{label}</h3>
        <Badge variant="secondary" className="text-xs">{count}</Badge>
      </div>
      {children}
    </div>
  );
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = parseInt(params.id ?? "0", 10);
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [memberDialogOpen, setMemberDialogOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);

  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const { data: allUsers } = useListUsers();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const addMember = useAddProjectMember();
  const removeMember = useRemoveProjectMember();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const taskForm = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: "", description: "", priority: "medium", status: "todo", assignedToId: "", dueDate: "" },
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });

  const onCreateTask = (data: TaskFormData) => {
    const payload: TaskInput = { title: data.title, projectId };
    if (data.description) payload.description = data.description;
    if (data.priority) payload.priority = data.priority;
    if (data.status) payload.status = data.status;
    if (data.assignedToId) payload.assignedToId = parseInt(data.assignedToId, 10);
    if (data.dueDate) payload.dueDate = new Date(data.dueDate).toISOString();

    createTask.mutate(
      { data: payload },
      {
        onSuccess: () => { invalidate(); toast({ title: "Task created" }); setTaskDialogOpen(false); taskForm.reset(); },
        onError: () => toast({ title: "Failed to create task", variant: "destructive" }),
      }
    );
  };

  const handleDeleteTask = (id: number) => {
    deleteTask.mutate(
      { id },
      {
        onSuccess: () => { invalidate(); toast({ title: "Task deleted" }); },
        onError: () => toast({ title: "Failed to delete task", variant: "destructive" }),
      }
    );
  };

  const handleAddMember = (userId: number) => {
    addMember.mutate(
      { id: projectId, data: { userId } },
      {
        onSuccess: () => { invalidate(); toast({ title: "Member added" }); setMemberDialogOpen(false); },
        onError: () => toast({ title: "Failed to add member", variant: "destructive" }),
      }
    );
  };

  const handleRemoveMember = (userId: number) => {
    removeMember.mutate(
      { id: projectId, userId },
      {
        onSuccess: () => { invalidate(); toast({ title: "Member removed" }); },
        onError: () => toast({ title: "Failed to remove member", variant: "destructive" }),
      }
    );
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as number);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id as number;
    const overId = over.id;

    // `over.id` is the column id when dropped on empty column space, or
    // another task's id when dropped on top of an existing card — in the
    // latter case, resolve to the column that task currently belongs to.
    let newStatus = COLUMNS.find((c) => c.id === overId)?.id;
    if (!newStatus) {
      const overTask = project?.tasks.find((t) => t.id === overId);
      newStatus = overTask?.status;
    }
    if (!newStatus) return;

    const task = project?.tasks.find((t) => t.id === taskId);
    if (!task || task.status === newStatus) return;

    const updateData: TaskUpdate = { status: newStatus as "todo" | "in_progress" | "completed" };
    updateTask.mutate(
      { id: taskId, data: updateData },
      { onSuccess: () => invalidate() }
    );
  };

  const activeTask = project?.tasks.find((t) => t.id === activeId);
  const isAdmin = user?.role === "admin";
  const memberIds = project?.members.map((m) => m.id) ?? [];
  const nonMembers = (allUsers ?? []).filter((u) => !memberIds.includes(u.id));

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 mt-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64" />)}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-6 flex items-center justify-center py-24">
        <p className="text-muted-foreground">Project not found.</p>
      </div>
    );
  }

  const tasksByStatus = COLUMNS.reduce<Record<string, Task[]>>((acc, col) => {
    acc[col.id] = (project.tasks as Task[]).filter((t) => t.status === col.id);
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/projects")} className="h-8 w-8 flex-shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold truncate">{project.title}</h1>
          {project.description && (
            <p className="text-muted-foreground text-sm mt-0.5 truncate">{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isAdmin && (
            <>
              <Dialog open={memberDialogOpen} onOpenChange={setMemberDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <UserPlus className="w-4 h-4" />
                    Add Member
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add Team Member</DialogTitle></DialogHeader>
                  <div className="space-y-3 mt-2">
                    <p className="text-sm text-muted-foreground">Current members:</p>
                    <div className="space-y-2">
                      {project.members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                          <div className="flex items-center gap-2">
                            <Avatar className="w-7 h-7">
                              <AvatarFallback className="text-xs bg-primary/20 text-primary">{initials(m.name)}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium">{m.name}</span>
                            <Badge variant="outline" className="text-xs capitalize">{m.role}</Badge>
                          </div>
                          {m.id !== user?.id && (
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleRemoveMember(m.id)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                    {nonMembers.length > 0 && (
                      <>
                        <p className="text-sm text-muted-foreground mt-4">Add members:</p>
                        <div className="space-y-2">
                          {nonMembers.map((u) => (
                            <div key={u.id} className="flex items-center justify-between p-2 rounded-lg border border-border">
                              <div className="flex items-center gap-2">
                                <Avatar className="w-7 h-7">
                                  <AvatarFallback className="text-xs">{initials(u.name)}</AvatarFallback>
                                </Avatar>
                                <span className="text-sm">{u.name}</span>
                              </div>
                              <Button size="sm" variant="outline" onClick={() => handleAddMember(u.id)} className="h-7 text-xs">
                                Add
                              </Button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-2" data-testid="button-create-task">
                    <Plus className="w-4 h-4" />
                    New Task
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Create Task</DialogTitle></DialogHeader>
                  <Form {...taskForm}>
                    <form onSubmit={taskForm.handleSubmit(onCreateTask)} className="space-y-4 mt-2">
                      <FormField control={taskForm.control} name="title" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl><Input data-testid="input-task-title" placeholder="What needs to be done?" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={taskForm.control} name="description" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl><Textarea placeholder="Details..." rows={2} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField control={taskForm.control} name="priority" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                        <FormField control={taskForm.control} name="status" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                              <SelectContent>
                                <SelectItem value="todo">Todo</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                      </div>
                      <FormField control={taskForm.control} name="assignedToId" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assign to</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger></FormControl>
                            <SelectContent>
                              {project.members.map((m) => (
                                <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                      <FormField control={taskForm.control} name="dueDate" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Due date</FormLabel>
                          <FormControl><Input type="date" {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setTaskDialogOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={createTask.isPending}>
                          {createTask.isPending ? "Creating..." : "Create"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </>
          )}
        </div>
      </div>

      <div className="mb-6 flex items-center gap-3 flex-wrap">
        {project.members.map((m) => (
          <div key={m.id} className="flex items-center gap-2" data-testid={`member-${m.id}`}>
            <Avatar className="w-7 h-7">
              <AvatarFallback className="text-xs bg-primary/20 text-primary font-semibold">{initials(m.name)}</AvatarFallback>
            </Avatar>
            <span className="text-sm">{m.name}</span>
          </div>
        ))}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              label={col.label}
              color={col.color}
              count={tasksByStatus[col.id]?.length ?? 0}
            >
              <SortableContext
                id={col.id}
                items={tasksByStatus[col.id]?.map((t) => t.id) ?? []}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2 min-h-[100px]">
                  {(tasksByStatus[col.id] ?? []).map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onDelete={handleDeleteTask}
                      isAdmin={isAdmin}
                    />
                  ))}
                  {(tasksByStatus[col.id] ?? []).length === 0 && (
                    <div className="flex items-center justify-center h-20 text-xs text-muted-foreground border-2 border-dashed border-border/50 rounded-lg">
                      Drop tasks here
                    </div>
                  )}
                </div>
              </SortableContext>
            </KanbanColumn>
          ))}
        </div>
        <DragOverlay>
          {activeTask && (
            <div className="bg-card border border-primary/40 rounded-lg p-3 shadow-xl rotate-1 opacity-90">
              <p className="text-sm font-medium">{activeTask.title}</p>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
