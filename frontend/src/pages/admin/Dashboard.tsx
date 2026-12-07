import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BookOpen,
  CircleDollarSign,
  GraduationCap,
  Settings2,
  Users,
  ArrowRight,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero,
  MetricCard,
  SectionCard,
  StatRow,
  ProgressBar,
  EmptyList,
  QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent } from "@/components/charts/Charts";

export function AdminDashboard() {
  const firstName = useAuthStore((s) => s.user?.firstName);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 2 * 60_000,
  });

  if (isLoading) return <LoadingState message="Loading dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load school metrics." onRetry={() => void refetch()} />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const currency = data.finance?.currency ?? "ETB";
  const fmt = (n: number) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  const attendanceRecords = data.attendance?.records ?? 0;
  const attendanceRate = attendanceRecords > 0 ? (data.attendance?.rate ?? 0) : null;

  const enrollments: any[] = data.recentEnrollments ?? [];
  const chartData = enrollments.slice(0, 5).map((e) => ({
    name: `${e.user?.firstName ?? ""} ${e.user?.lastName ?? ""}`.trim() || "Student",
    enrolled: 1,
  }));

  const financeBar = [
    { name: "Collected", value: data.finance?.collectedAmount ?? 0 },
    { name: "Outstanding", value: data.finance?.pendingAmount ?? 0 },
    { name: "Overdue", value: data.finance?.overdueAmount ?? 0 },
  ];

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting={greeting}
        name={firstName ?? "Admin"}
        subtitle="School administration overview"
        meta={new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        accentColor="from-emerald-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<GraduationCap className="h-6 w-6 text-white" />}
      />

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Active students" value={(data.counts?.students ?? 0).toLocaleString()} subtitle="Enrolled this year" icon={<GraduationCap className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Teachers" value={(data.counts?.teachers ?? 0).toLocaleString()} subtitle="Teacher profiles" icon={<Users className="h-5 w-5" />} color="sky" />
        <MetricCard title="Classes" value={(data.counts?.classes ?? 0).toLocaleString()} subtitle="Configured sections" icon={<BookOpen className="h-5 w-5" />} color="violet" />
        <MetricCard
          title="Collected this month"
          value={fmt(data.finance?.monthCollectedAmount ?? 0)}
          subtitle="Recorded payments"
          icon={<CircleDollarSign className="h-5 w-5" />}
          color="amber"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Finance chart */}
        <SectionCard title="Financial overview" description="Outstanding vs collected vs overdue" className="xl:col-span-3">
          {financeBar.every((f) => f.value === 0) ? (
            <EmptyList message="No financial data yet." />
          ) : (
            <BarChartComponent
              data={financeBar}
              xKey="name"
              yKeys={["value"]}
              labels={["Amount"]}
              height={180}
              showLegend={false}
              colors={["#16a34a", "#f59e0b", "#ef4444"]}
            />
          )}
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            {[
              { label: "Collected", value: fmt(data.finance?.collectedAmount ?? 0), color: "text-emerald-700" },
              { label: "Outstanding", value: fmt(data.finance?.pendingAmount ?? 0), color: "text-amber-700" },
              { label: "Overdue", value: fmt(data.finance?.overdueAmount ?? 0), color: "text-rose-700" },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <p className={`text-base font-bold ${item.color}`}>{item.value}</p>
                <p className="text-xs text-slate-500">{item.label}</p>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* School pulse */}
        <SectionCard title="School pulse" description="30-day activity snapshot" className="xl:col-span-2">
          <div className="space-y-4">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Attendance rate</span>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {attendanceRate === null ? "No data" : `${attendanceRate.toFixed(1)}%`}
                </span>
              </div>
              <ProgressBar value={attendanceRate ?? 0} color="emerald" showPercent={false} />
              <p className="mt-1.5 text-xs text-slate-400">{attendanceRecords.toLocaleString()} records</p>
            </div>

            <div className="space-y-1 divide-y divide-slate-100 dark:divide-slate-800">
              <StatRow label="Total revenue" value={fmt(data.finance?.totalRevenue ?? 0)} />
              <StatRow label="Month collected" value={fmt(data.finance?.monthCollectedAmount ?? 0)} accent />
              <StatRow label="Pending amount" value={fmt(data.finance?.pendingAmount ?? 0)} />
              <StatRow label="Overdue amount" value={fmt(data.finance?.overdueAmount ?? 0)} />
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Recent enrollments */}
      <SectionCard
        title="Recent enrollments"
        description="Students enrolled in the past 7 days"
        action={
          <Link to="/admin/users" className="flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        }
        noPadding
      >
        {enrollments.length === 0 ? (
          <div className="p-5">
            <EmptyList message="No enrollments in the past 7 days." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Class</th>
                  <th className="px-5 py-3">Enrolled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {enrollments.slice(0, 6).map((e: any) => (
                  <tr key={e.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold dark:bg-emerald-900/40 dark:text-emerald-300">
                          {e.user?.firstName?.[0]}{e.user?.lastName?.[0]}
                        </div>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {e.user?.firstName} {e.user?.lastName}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{e.class?.name ?? "Not assigned"}</td>
                    <td className="px-5 py-3.5 text-slate-500">
                      <time dateTime={e.enrollmentDate}>
                        {new Date(e.enrollmentDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-500 uppercase tracking-wider dark:text-slate-400">Quick actions</h2>
        <QuickActionGrid
          actions={[
            { label: "Manage users", description: "Accounts & roles", href: "/admin/users", icon: <Users className="h-5 w-5" />, color: "emerald" },
            { label: "Academic years", description: "Configure school years", href: "/admin/academic-years", icon: <BookOpen className="h-5 w-5" />, color: "violet" },
            { label: "Finance", description: "Fees & payments", href: "/admin/finance", icon: <CircleDollarSign className="h-5 w-5" />, color: "amber" },
            { label: "Settings", description: "School preferences", href: "/admin/settings", icon: <Settings2 className="h-5 w-5" />, color: "sky" },
          ]}
        />
      </div>
    </div>
  );
}
