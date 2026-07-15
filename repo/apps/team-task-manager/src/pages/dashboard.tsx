import { useGetDashboardStats, useGetRecentActivity, useGetTaskBreakdown } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  FolderKanban,
  CheckSquare,
  Clock,
  AlertTriangle,
  TrendingUp,
  Activity,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { formatDistanceToNow } from "date-fns";

const COLORS = ["hsl(220, 9%, 46%)", "hsl(221, 83%, 65%)", "hsl(142, 71%, 45%)"];

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  loading,
}: {
  title: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  loading: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground font-medium">{title}</p>
            {loading ? (
              <Skeleton className="h-8 w-16 mt-1" />
            ) : (
              <p className="text-3xl font-bold mt-1">{value}</p>
            )}
          </div>
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function activityBadgeVariant(type: string): "default" | "secondary" | "destructive" | "outline" {
  if (type === "task_completed") return "default";
  if (type === "task_created") return "secondary";
  return "outline";
}

function activityLabel(type: string) {
  return type.replace(/_/g, " ");
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity();
  const { data: breakdown, isLoading: breakdownLoading } = useGetTaskBreakdown();

  const pieData = stats
    ? [
        { name: "Todo", value: stats.pendingTasks },
        { name: "In Progress", value: stats.inProgressTasks },
        { name: "Completed", value: stats.completedTasks },
      ].filter((d) => d.value > 0)
    : [];

  const barData = breakdown?.map((b) => ({
    name: b.projectTitle.length > 14 ? b.projectTitle.slice(0, 14) + "…" : b.projectTitle,
    Todo: b.todo,
    "In Progress": b.in_progress,
    Completed: b.completed,
  })) ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Your workspace at a glance</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard title="Projects" value={stats?.totalProjects ?? 0} icon={FolderKanban} color="bg-primary/10 text-primary" loading={statsLoading} />
        <StatCard title="Total Tasks" value={stats?.totalTasks ?? 0} icon={CheckSquare} color="bg-blue-500/10 text-blue-500" loading={statsLoading} />
        <StatCard title="Completed" value={stats?.completedTasks ?? 0} icon={CheckSquare} color="bg-green-500/10 text-green-500" loading={statsLoading} />
        <StatCard title="Pending" value={stats?.pendingTasks ?? 0} icon={Clock} color="bg-orange-500/10 text-orange-500" loading={statsLoading} />
        <StatCard title="Overdue" value={stats?.overdueTasks ?? 0} icon={AlertTriangle} color="bg-red-500/10 text-red-500" loading={statsLoading} />
        <StatCard title="Completion" value={`${stats?.completionRate ?? 0}%`} icon={TrendingUp} color="bg-purple-500/10 text-purple-500" loading={statsLoading} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Task Breakdown by Project</CardTitle>
          </CardHeader>
          <CardContent>
            {breakdownLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : barData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">No project data</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Todo" fill={COLORS[0]} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="In Progress" fill={COLORS[1]} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Completed" fill={COLORS[2]} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : pieData.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">No tasks yet</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Activity className="w-4 h-4" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !activity || activity.length === 0 ? (
            <p className="text-muted-foreground text-sm py-4 text-center">No activity yet</p>
          ) : (
            <div className="space-y-0 divide-y divide-border">
              {activity.slice(0, 10).map((item) => (
                <div key={item.id} data-testid={`activity-${item.id}`} className="flex items-center gap-3 py-3">
                  <Badge variant={activityBadgeVariant(item.type)} className="text-xs capitalize flex-shrink-0">
                    {activityLabel(item.type)}
                  </Badge>
                  <p className="text-sm flex-1 min-w-0 truncate">{item.description}</p>
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
