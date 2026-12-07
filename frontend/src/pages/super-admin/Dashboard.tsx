import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  CircleHelp,
  Database,
  HeartPulse,
  ShieldCheck,
  Users,
  UserRoundCheck,
  GraduationCap,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  BookOpen,
  UserPlus,
  Library,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { healthApi, usersApi, reportsApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import type { DashboardOverview } from "@/types/api";
import { formatCurrency } from "@/lib/utils";

export function SuperAdminDashboard() {
  const firstName = useAuthStore((state) => state.user?.firstName);

  // Fetch comprehensive dashboard overview from reports API
  const dashboard = useQuery<DashboardOverview>({
    queryKey: ["super-admin-dashboard-overview"],
    queryFn: () => reportsApi.getDashboardOverview({}),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // Fetch system health
  const health = useQuery({
    queryKey: ["super-admin-health"],
    queryFn: () => healthApi.check(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // Fetch recent activity
  const activity = useQuery({
    queryKey: ["super-admin-activity"],
    queryFn: () => usersApi.getActivity({
      skip: 0,
      take: 5,
      dateFrom: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      dateTo: new Date().toISOString().slice(0, 10),
    }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // Fetch user counts and permissions
  const userCounts = useQuery({
    queryKey: ["super-admin-user-counts"],
    queryFn: async () => {
      const [allUsers, activeUsers, permissions] = await Promise.all([
        usersApi.getAll({ skip: 0, take: 1 }),
        usersApi.getAll({ skip: 0, take: 1, status: "ACTIVE" }),
        usersApi.getPermissions(),
      ]);
      const configuredRoles = new Set(
        permissions.flatMap((permission) => permission.rolePermissions.map((assignment) => assignment.role)),
      ).size;
      return { allUsers, activeUsers, configuredRoles };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (dashboard.isLoading || health.isLoading || activity.isLoading || userCounts.isLoading) {
    return <LoadingState message="Loading system overview..." />;
  }
  if (dashboard.error || !dashboard.data || health.error || activity.error || userCounts.error) {
    return <ErrorState message="Could not load the system overview" onRetry={() => { dashboard.refetch(); health.refetch(); activity.refetch(); userCounts.refetch(); }} />;
  }

  const { allUsers, activeUsers, configuredRoles } = userCounts.data;
  const activityData = activity.data;
  const healthData = health.data;
  const overview = dashboard.data;

  const metrics = [
    { label: "Total user accounts", value: allUsers.meta.total, detail: "Live count from the system", icon: Users, tone: "green" },
    { label: "Active accounts", value: activeUsers.meta.total, detail: "Enabled user accounts", icon: UserRoundCheck, tone: "green" },
    { label: "Roles with permissions", value: configuredRoles, detail: "Roles in the permission catalog", icon: ShieldCheck, tone: "violet" },
    { label: "Audit events (last 30 days)", value: activityData.total, detail: "Recorded platform activity", icon: Activity, tone: "amber" },
  ] as const;

  // Academic metrics from dashboard overview
  const academicMetrics = [
    { label: "Total students", value: overview.counts?.students ?? 0, detail: "Active enrolled students", icon: GraduationCap, tone: "blue" },
    { label: "Total teachers", value: overview.counts?.teachers ?? 0, detail: "Registered teacher profiles", icon: UserPlus, tone: "indigo" },
    { label: "Total classes", value: overview.counts?.classes ?? 0, detail: "Configured class sections", icon: BookOpen, tone: "emerald" },
    { label: "Subjects configured", value: overview.counts?.subjects ?? 0, detail: "Available curriculum subjects", icon: Library, tone: "amber" },
  ] as const;

  // Finance metrics from dashboard overview
  const financeMetrics = [
    { label: "Total revenue", value: overview.finance?.totalRevenue ?? 0, detail: "All-time collected revenue", icon: DollarSign, tone: "emerald", isCurrency: true },
    { label: "Collected this month", value: overview.finance?.monthCollectedAmount ?? 0, detail: "Current month collections", icon: TrendingUp, tone: "green", isCurrency: true },
    { label: "Pending invoices", value: overview.finance?.pendingAmount ?? 0, detail: "Outstanding payments", icon: AlertTriangle, tone: "amber", isCurrency: true },
    { label: "Overdue amount", value: overview.finance?.overdueAmount ?? 0, detail: "Past due invoices", icon: AlertTriangle, tone: "red", isCurrency: true },
  ] as const;

  const services = [
    { name: "API availability", status: healthData.status === "ok" ? "Healthy" : "Degraded", healthy: healthData.status === "ok", verified: true, icon: HeartPulse },
    { name: "Database connectivity", status: healthData.database === "ok" ? "Healthy" : "Unavailable", healthy: healthData.database === "ok", verified: true, icon: Database },
    { name: "File storage", status: "Not checked", healthy: false, verified: false, icon: CircleHelp },
    { name: "Notification provider", status: "Not checked", healthy: false, verified: false, icon: CircleHelp },
  ];

  const shortcuts = [
    { href: "/super-admin/users", title: "Manage users", detail: "Create and maintain accounts", action: "Open users", icon: Users },
    { href: "/super-admin/roles-permissions", title: "Access control", detail: "Review roles and permissions", action: "Configure access", icon: ShieldCheck },
    { href: "/super-admin/settings", title: "School profile", detail: "Update school information", action: "Edit profile", icon: Database },
    { href: "/super-admin/audit", title: "Audit history", detail: "Inspect recorded changes", action: "Review activity", icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Super Administrator dashboard"}
        description="Current status and recent activity from your school management platform."
      />

      <section className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-full bg-emerald-100 p-2 text-emerald-700"><CheckCircle2 className="h-5 w-5" /></span>
          <div>
            <h2 className="font-semibold text-emerald-950">Administration workspace</h2>
            <p className="mt-1 text-sm text-emerald-900/70">Manage access, school configuration, audit records and platform health from one place.</p>
          </div>
        </div>
        <Button variant="outline" asChild className="shrink-0 border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50">
          <Link to="/super-admin/audit">View audit history <ArrowUpRight className="ml-2 h-4 w-4" /></Link>
        </Button>
      </section>

      <section aria-label="Administration metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <article key={label} className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)]">
            <div className="flex items-center gap-3">
              <span className={`rounded-lg p-2.5 ${tone === "violet" ? "bg-violet-50 text-violet-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-slate-500">{label}</span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{value.toLocaleString()}</p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </article>
        ))}
      </section>

      <section aria-label="Academic metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {academicMetrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <article key={label} className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)]">
            <div className="flex items-center gap-3">
              <span className={`rounded-lg p-2.5 ${tone === "blue" ? "bg-blue-50 text-blue-700" : tone === "indigo" ? "bg-indigo-50 text-indigo-700" : tone === "emerald" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-slate-500">{label}</span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{value.toLocaleString()}</p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </article>
        ))}
      </section>

      <section aria-label="Finance metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {financeMetrics.map(({ label, value, detail, icon: Icon, tone, isCurrency }) => (
          <article key={label} className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)]">
            <div className="flex items-center gap-3">
              <span className={`rounded-lg p-2.5 ${tone === "emerald" ? "bg-emerald-50 text-emerald-700" : tone === "green" ? "bg-green-50 text-green-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-slate-500">{label}</span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">
              {isCurrency ? formatCurrency(value, overview.finance?.currency ?? "ETB") : value.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.95fr)]">
        <div className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Recent administrative activity</h2>
              <p className="mt-1 text-sm text-slate-500">Read-only audit history from the platform</p>
            </div>
            <Link to="/super-admin/audit" className="text-sm font-semibold text-emerald-700 hover:text-emerald-800">View all <span aria-hidden="true">→</span></Link>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {activityData.data.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No audit activity recorded yet.</p>
            ) : activityData.data.map((entry) => (
              <div key={entry.id} className="grid gap-1 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(120px,0.7fr)_auto] sm:items-center sm:gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{entry.action} · {entry.entity}</p>
                  <p className="mt-1 text-xs text-slate-500">{entry.user ? `${entry.user.firstName} ${entry.user.lastName}` : "System"}</p>
                </div>
                <time className="text-xs text-slate-500" dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString(undefined, { timeZone: "Africa/Addis_Ababa" })}</time>
                <span className="w-fit rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Recorded</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)] sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">Service health</h2>
              <p className="mt-1 text-sm text-slate-500">Only verified checks are reported as live</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => { dashboard.refetch(); health.refetch(); activity.refetch(); userCounts.refetch(); }} disabled={dashboard.isFetching || health.isFetching || activity.isFetching || userCounts.isFetching}>
              {dashboard.isFetching || health.isFetching || activity.isFetching || userCounts.isFetching ? "Checking..." : "Refresh"}
            </Button>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {services.map(({ name, status, healthy, verified, icon: Icon }) => (
              <div key={name} className="flex items-center justify-between gap-3 py-4">
                <div className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${verified ? healthy ? "text-emerald-600" : "text-red-600" : "text-slate-400"}`} aria-hidden="true" />
                  <span className="text-sm font-medium text-slate-700">{name}</span>
                </div>
                <span className={`text-xs font-medium ${verified ? healthy ? "text-emerald-700" : "text-red-700" : "text-slate-500"}`}>{status}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">API and database checked {new Date(healthData.checkedAt).toLocaleString(undefined, { timeZone: "Africa/Addis_Ababa" })}.</p>
          <Button variant="link" asChild className="mt-2 h-auto px-0 text-emerald-700">
            <Link to="/super-admin/health">View service details</Link>
          </Button>
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="font-semibold text-slate-900">Quick administration</h2>
          <p className="mt-1 text-sm text-slate-500">Shortcuts to frequently used controls</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map(({ href, title, detail, action, icon: Icon }) => (
            <Link key={href} to={href} className="group rounded-xl border border-[#e7eee9] bg-white p-4 shadow-[0_4px_18px_rgba(24,59,46,0.04)] transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md">
              <span className="inline-flex rounded-lg bg-emerald-50 p-2.5 text-emerald-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
              <p className="mt-4 text-xs font-semibold text-emerald-700">{action} <span aria-hidden="true">→</span></p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
