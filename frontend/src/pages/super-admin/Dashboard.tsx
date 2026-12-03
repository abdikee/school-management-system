import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Archive, HeartPulse, School as SchoolIcon, Settings, Shield, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { ErrorState, LoadingState, StatusBadge } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { academicApi, healthApi, usersApi } from "@/services/api";

export function SuperAdminDashboard() {
  const dashboard = useQuery({
    queryKey: ["super-admin-dashboard"],
    queryFn: async () => {
      const [users, activeUsers, schools, health, activity] = await Promise.all([
        usersApi.getAll({ skip: 0, take: 1 }),
        usersApi.getAll({ skip: 0, take: 1, status: "ACTIVE" }),
        academicApi.getSchools({ skip: 0, take: 1 }),
        healthApi.check(),
        usersApi.getActivity({ skip: 0, take: 8 }),
      ]);
      return { users, activeUsers, schools, health, activity };
    },
    staleTime: 30_000,
  });

  if (dashboard.isLoading) return <LoadingState message="Loading system overview..." />;
  if (dashboard.error || !dashboard.data) {
    return <ErrorState message="Could not load the system overview" onRetry={() => void dashboard.refetch()} />;
  }

  const { users, activeUsers, schools, health, activity } = dashboard.data;
  const stats: StatCardProps[] = [
    { title: "Total users", value: users.total.toLocaleString(), icon: <Users className="h-6 w-6" />, color: "blue" },
    { title: "Active users", value: activeUsers.total.toLocaleString(), icon: <Users className="h-6 w-6" />, color: "green" },
    { title: "Schools", value: schools.total.toLocaleString(), icon: <SchoolIcon className="h-6 w-6" />, color: "violet" },
    { title: "Database", value: health.database === "ok" ? "Healthy" : "Unavailable", icon: <HeartPulse className="h-6 w-6" />, color: health.database === "ok" ? "green" : "amber" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Super Admin Dashboard" description="System administration, audit activity, and service health" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.title} {...stat} />)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { to: "/super-admin/settings", label: "System Settings", detail: "School profile and academic defaults", icon: <Settings className="h-5 w-5" /> },
          { to: "/super-admin/backups", label: "Backups", detail: "Backup operations status", icon: <Archive className="h-5 w-5" /> },
          { to: "/super-admin/audit", label: "Audit Logs", detail: "Review recorded system activity", icon: <Shield className="h-5 w-5" /> },
          { to: "/super-admin/integrations", label: "Integrations", detail: "Provider setup status", icon: <HeartPulse className="h-5 w-5" /> },
        ].map((item) => (
          <Button key={item.to} variant="outline" asChild className="h-auto min-h-20 justify-start p-4">
            <Link to={item.to}>
              {item.icon}<span className="ml-3 text-left"><span className="block font-medium">{item.label}</span><span className="block text-xs text-muted-foreground">{item.detail}</span></span>
            </Link>
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card p-6">
          <h2 className="mb-4 text-lg font-semibold">Service health</h2>
          <div className="flex items-center justify-between rounded-md bg-muted/50 p-4">
            <span>API</span><StatusBadge status={health.status === "ok" ? "approved" : "error"} label={health.status === "ok" ? "Healthy" : "Degraded"} />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-md bg-muted/50 p-4">
            <span>Database</span><StatusBadge status={health.database === "ok" ? "approved" : "error"} label={health.database === "ok" ? "Healthy" : "Unavailable"} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Last checked {new Date(health.checkedAt).toLocaleString()}</p>
          <Button variant="link" asChild className="mt-2 h-auto p-0"><Link to="/super-admin/health">View service details</Link></Button>
        </section>

        <section className="rounded-lg border bg-card p-6">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Recent audit activity</h2><Button variant="link" asChild className="h-auto p-0"><Link to="/super-admin/audit">View all</Link></Button></div>
          {activity.data.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No audit activity recorded yet.</p> : (
            <ul className="divide-y">
              {activity.data.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div><p className="text-sm font-medium">{entry.action} · {entry.entity}</p><p className="text-xs text-muted-foreground">{entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : "System"}</p></div>
                  <time className="text-xs text-muted-foreground" dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
