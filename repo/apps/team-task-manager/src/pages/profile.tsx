import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { User, Mail, Shield, Calendar } from "lucide-react";
import { format } from "date-fns";
import { initials } from "@/lib/utils";

export default function ProfilePage() {
  const { data: user, isLoading } = useGetMe();

  if (isLoading) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Skeleton className="h-8 w-32 mb-6" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Your account information</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-5 mb-6 pb-6 border-b border-border">
            <Avatar className="w-16 h-16">
              <AvatarFallback className="bg-primary/20 text-primary text-xl font-bold">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-xl font-bold" data-testid="text-username">{user.name}</h2>
              <Badge
                className={`mt-1 capitalize ${
                  user.role === "admin"
                    ? "bg-primary/10 text-primary border-primary/20"
                    : "bg-muted text-muted-foreground border-border"
                } border text-xs`}
                data-testid="text-role"
              >
                {user.role}
              </Badge>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3 py-3 border-b border-border/50">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Full name</p>
                <p className="text-sm font-medium mt-0.5">{user.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-3 border-b border-border/50">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <Mail className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email address</p>
                <p className="text-sm font-medium mt-0.5" data-testid="text-email">{user.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-3 border-b border-border/50">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <Shield className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Role</p>
                <p className="text-sm font-medium mt-0.5 capitalize">{user.role}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-3">
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <Calendar className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Member since</p>
                <p className="text-sm font-medium mt-0.5">{format(new Date(user.createdAt), "MMMM d, yyyy")}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
