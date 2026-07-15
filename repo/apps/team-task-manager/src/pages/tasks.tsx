import { useState } from "react";
import { useListTasks, useListProjects, useListUsers, useUpdateTask, useDeleteTask, getListTasksQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
import { CheckSquare, Trash2, AlertTriangle, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { ListTasksParams } from "@workspace/api-client-react";

const priorityColors: Record<string, string> = {
  low: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  medium: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20",
  high: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

const statusColors: Record<string, string> = {
  todo: "bg-muted text-muted-foreground border-border",
  in_progress: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  completed: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
};

export default function TasksPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<ListTasksParams>({});

  const { data: tasks, isLoading } = useListTasks(filters, {
    query: { queryKey: getListTasksQueryKey(filters) },
  });
  const { data: projects } = useListProjects();
  const { data: users } = useListUsers();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListTasksQueryKey(filters) });

  const handleStatusChange = (taskId: number, status: string) => {
    updateTask.mutate(
      { id: taskId, data: { status: status as "todo" | "in_progress" | "completed" } },
      {
        onSuccess: () => invalidate(),
        onError: () => toast({ title: "Failed to update task", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number, title: string) => {
    deleteTask.mutate(
      { id },
      {
        onSuccess: () => { invalidate(); toast({ title: `"${title}" deleted` }); },
        onError: () => toast({ title: "Failed to delete task", variant: "destructive" }),
      }
    );
  };

  const setFilter = (key: keyof ListTasksParams, value: string | undefined) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (value === undefined || value === "all") {
        delete next[key];
      } else if (key === "projectId" || key === "assignedTo") {
        (next as Record<string, unknown>)[key] = parseInt(value, 10);
      } else {
        (next as Record<string, unknown>)[key] = value;
      }
      return next;
    });
  };

  const hasFilters = Object.keys(filters).length > 0;
  const isAdmin = user?.role === "admin";

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground text-sm mt-0.5">All tasks across projects</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <Select onValueChange={(v) => setFilter("projectId", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-44 h-9 text-sm" data-testid="filter-project">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects?.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select onValueChange={(v) => setFilter("status", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-36 h-9 text-sm" data-testid="filter-status">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="todo">Todo</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>

        <Select onValueChange={(v) => setFilter("priority", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-36 h-9 text-sm" data-testid="filter-priority">
            <SelectValue placeholder="All Priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priorities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>

        <Select onValueChange={(v) => setFilter("assignedTo", v === "all" ? undefined : v)}>
          <SelectTrigger className="w-40 h-9 text-sm" data-testid="filter-assignee">
            <SelectValue placeholder="All Assignees" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Assignees</SelectItem>
            {users?.map((u) => <SelectItem key={u.id} value={String(u.id)}>{u.name}</SelectItem>)}
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={() => setFilters({})} className="gap-1.5 text-muted-foreground h-9">
            <X className="w-3.5 h-3.5" />
            Clear filters
          </Button>
        )}

        {!isLoading && (
          <span className="text-sm text-muted-foreground ml-auto">
            {tasks?.length ?? 0} task{tasks?.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : !tasks || tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <CheckSquare className="w-12 h-12 text-muted-foreground/30 mb-4" />
          <p className="font-medium text-muted-foreground">No tasks found</p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            {hasFilters ? "Try adjusting your filters." : "Tasks will appear here once created."}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <div
              key={task.id}
              data-testid={`row-task-${task.id}`}
              className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 rounded-xl border bg-card hover:shadow-sm transition-all ${
                task.isOverdue ? "border-red-500/30 bg-red-500/5" : "border-border"
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <p className="font-medium text-sm">{task.title}</p>
                  {task.isOverdue && (
                    <Badge variant="destructive" className="text-xs gap-1 flex-shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      Overdue
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {task.dueDate && (
                    <span className="text-xs text-muted-foreground">
                      Due {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                    </span>
                  )}
                  <Badge className={`text-xs capitalize border ${priorityColors[task.priority]}`}>
                    {task.priority}
                  </Badge>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap sm:flex-shrink-0">
                {task.assignedTo ? (
                  <div className="flex items-center gap-2">
                    <Avatar className="w-6 h-6">
                      <AvatarFallback className="text-[10px] font-semibold bg-primary/20 text-primary">
                        {initials(task.assignedTo.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs text-muted-foreground hidden sm:block">{task.assignedTo.name}</span>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">Unassigned</span>
                )}

                <Select
                  defaultValue={task.status}
                  onValueChange={(v) => handleStatusChange(task.id, v)}
                >
                  <SelectTrigger className={`w-32 h-7 text-xs border ${statusColors[task.status]}`} data-testid={`select-status-${task.id}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">Todo</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>

                {isAdmin && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" data-testid={`button-delete-task-${task.id}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete task?</AlertDialogTitle>
                        <AlertDialogDescription>"{task.title}" will be permanently removed.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(task.id, task.title)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
