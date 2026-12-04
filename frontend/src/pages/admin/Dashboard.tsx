import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  ChevronRight,
  CircleDollarSign,
  GraduationCap,
  RefreshCw,
  Settings2,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { useAuthStore } from "@/context/AuthContext";
import { reportsApi } from "@/services/api";

export function AdminDashboard() {
  const firstName = useAuthStore((state) => state.user?.firstName);
  const { data: overview, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading dashboard..." />;
  if (error || !overview) return <ErrorState message="Could not load school metrics." onRetry={() => void refetch()} />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const currency = overview.finance?.currency ?? "ETB";
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  const formatNumber = (value: number) => new Intl.NumberFormat().format(value);
  const attendanceRecords = overview.attendance?.records ?? 0;
  const attendanceRate = attendanceRecords > 0 ? overview.attendance?.rate ?? 0 : null;
  const attendanceProgress = Math.min(100, Math.max(0, attendanceRate ?? 0));

  const stats = [
    {
      label: "Active students",
      value: formatNumber(overview.counts?.students ?? 0),
      detail: "Active student records",
      icon: GraduationCap,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Teachers",
      value: formatNumber(overview.counts?.teachers ?? 0),
      detail: "Teacher profiles",
      icon: Users,
      iconClass: "bg-sky-50 text-sky-700",
    },
    {
      label: "Classes",
      value: formatNumber(overview.counts?.classes ?? 0),
      detail: "Across academic years",
      icon: BookOpen,
      iconClass: "bg-violet-50 text-violet-700",
    },
    {
      label: "Collected this month",
      value: formatCurrency(overview.finance?.monthCollectedAmount ?? 0),
      detail: "Recorded payments",
      icon: CircleDollarSign,
      iconClass: "bg-amber-50 text-amber-700",
    },
  ];

  const shortcuts = [
    {
      label: "Manage users",
      description: "Maintain school accounts",
      href: "/admin/users",
      icon: Users,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Academic years",
      description: "Configure school years",
      href: "/admin/academic-years",
      icon: BookOpen,
      iconClass: "bg-violet-50 text-violet-700",
    },
    {
      label: "Finance",
      description: "Review fees and payments",
      href: "/admin/finance",
      icon: CircleDollarSign,
      iconClass: "bg-amber-50 text-amber-700",
    },
    {
      label: "School settings",
      description: "Update school preferences",
      href: "/admin/settings",
      icon: Settings2,
      iconClass: "bg-sky-50 text-sky-700",
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Administration / Overview
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {greeting}, {firstName || "Admin"}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Here&apos;s the latest overview of your school&apos;s operations.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Refresh dashboard data"
          className="gap-2 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
          {isFetching ? "Refreshing..." : "Refresh"}
        </Button>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-emerald-50/80 to-white p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-100">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-semibold text-emerald-950">Administration workspace</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-emerald-900/70">
              Manage school records, follow enrollment and collections, and keep key settings up to date.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0 border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50">
          <Link to="/admin/users" className="gap-2">
            Manage users
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </section>

      <section aria-label="School metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="border-slate-200/80 bg-white shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.iconClass}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="mt-1 h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                </div>
                <p className="mt-5 text-sm font-medium text-slate-500">{stat.label}</p>
                <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-900" title={stat.value}>
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{stat.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
        <Card className="border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <CardTitle className="text-base text-slate-900">Recent enrollment activity</CardTitle>
              <CardDescription className="mt-1">
                Active students enrolled in the past seven days.
              </CardDescription>
            </div>
            <Link
              to="/admin/users"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              View users
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {overview.recentEnrollments?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th scope="col" className="px-6 py-3">Student</th>
                      <th scope="col" className="px-6 py-3">Class</th>
                      <th scope="col" className="px-6 py-3">Enrolled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.recentEnrollments.slice(0, 5).map((enrollment) => (
                      <tr key={enrollment.id} className="text-slate-600 transition-colors hover:bg-slate-50/70">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                              <GraduationCap className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="font-medium text-slate-800">
                              {enrollment.user?.firstName} {enrollment.user?.lastName}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">{enrollment.class?.name || "Not assigned"}</td>
                        <td className="px-6 py-4 text-slate-500">
                          <time dateTime={enrollment.enrollmentDate}>
                            {new Date(enrollment.enrollmentDate).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No recent enrollments"
                description="New active student enrollments from the past seven days will appear here."
                illustration="users"
                className="py-10"
              />
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 bg-white shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 px-5 pb-4 pt-5">
            <div>
              <CardTitle className="text-base text-slate-900">School pulse</CardTitle>
              <CardDescription className="mt-1">Verified activity from the last 30 days.</CardDescription>
            </div>
            <Activity className="mt-1 h-5 w-5 text-emerald-700" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-5 px-5 pb-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-700">Attendance recorded</p>
                <p className="text-sm font-semibold text-slate-900">
                  {attendanceRate === null ? "No data" : `${attendanceRate.toFixed(1)}%`}
                </p>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Attendance rate over the last 30 days"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(attendanceProgress)}
                aria-valuetext={attendanceRate === null ? "No attendance records" : `${attendanceRate.toFixed(1)} percent`}
              >
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${attendanceProgress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {formatNumber(attendanceRecords)} attendance records
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <CircleDollarSign className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Finance follow-up
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Outstanding</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                    {formatCurrency(overview.finance?.pendingAmount ?? 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Overdue</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                    {formatCurrency(overview.finance?.overdueAmount ?? 0)}
                  </p>
                </div>
              </div>
            </div>
            <Link
              to="/admin/finance"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Review finance
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="admin-shortcuts-title" className="space-y-4">
        <div>
          <h2 id="admin-shortcuts-title" className="text-base font-semibold text-slate-900">Quick administration</h2>
          <p className="mt-1 text-sm text-slate-500">Shortcuts to frequently used school controls.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {shortcuts.map((shortcut) => {
            const Icon = shortcut.icon;
            return (
              <Link
                key={shortcut.label}
                to={shortcut.href}
                className="group flex min-h-24 items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${shortcut.iconClass}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-800">{shortcut.label}</span>
                    <span className="mt-1 block truncate text-xs text-slate-500">{shortcut.description}</span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-700" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
