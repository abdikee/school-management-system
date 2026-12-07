import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, CalendarCheck, ClipboardList, FileText, Users, UserCheck } from "lucide-react";
import { reportsApi, attendanceApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";

export function VicePrincipalDashboard() {
  const firstName = useAuthStore((s) => s.user?.firstName);

  const principal = useQuery({
    queryKey: ["vice-principal-overview"],
    queryFn: () => reportsApi.getPrincipalDashboard(),
    staleTime: 60_000,
  });

  const corrections = useQuery({
    queryKey: ["vice-principal-corrections"],
    queryFn: () => attendanceApi.getCorrections({ skip: 0, take: 10, status: "PENDING" }),
    staleTime: 60_000,
  });

  if (principal.isLoading) return <LoadingState message="Loading vice principal dashboard…" />;
  if (principal.error || !principal.data)
    return <ErrorState message="Could not load the school dashboard." onRetry={() => { void principal.refetch(); void corrections.refetch(); }} />;

  const data = principal.data;
  const correctionList: any[] = corrections.data?.data ?? [];
  const pendingCorrections = corrections.data?.meta?.total ?? correctionList.length;
  const studentTotal = data.attendance.student.total;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const pendingItems = [
    { label: "Admission reviews", count: data.pendingApprovals.admissions },
    { label: "Transfer requests", count: data.pendingApprovals.transfers },
    { label: "Withdrawal requests", count: data.pendingApprovals.withdrawals },
    { label: "Leave requests", count: data.pendingApprovals.leaveRequests },
    { label: "Attendance corrections", count: data.pendingApprovals.attendanceCorrections },
  ].filter((i) => i.count > 0);

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting={`${greeting},`}
        name={firstName ?? "Vice Principal"}
        subtitle={`${data.school.name} · ${data.academicYear?.name ?? "No academic year"}`}
        accentColor="from-slate-600"
        onRefresh={() => { void principal.refetch(); void corrections.refetch(); }}
        isRefreshing={principal.isFetching}
        icon={<UserCheck className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Active students" value={data.counts.activeStudents.toLocaleString()} icon={<Users className="h-5 w-5" />} color="emerald" />
        <MetricCard
          title="Student attendance today"
          value={studentTotal ? `${data.attendance.student.present} / ${studentTotal}` : "No records"}
          subtitle={studentTotal ? `${Math.round((data.attendance.student.present / studentTotal) * 100)}% present` : ""}
          icon={<CalendarCheck className="h-5 w-5" />}
          color="sky"
        />
        <MetricCard title="Pending approvals" value={data.pendingApprovals.total} icon={<ClipboardList className="h-5 w-5" />} color={data.pendingApprovals.total > 0 ? "amber" : "emerald"} />
        <MetricCard title="Correction requests" value={pendingCorrections} subtitle="Attendance corrections" icon={<AlertTriangle className="h-5 w-5" />} color={pendingCorrections > 0 ? "rose" : "emerald"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Attendance breakdown */}
        <SectionCard title="Student attendance today">
          {studentTotal === 0 ? (
            <EmptyList message="No attendance records yet." />
          ) : (
            <div className="space-y-3">
              {[
                { label: "Present", value: data.attendance.student.present, color: "emerald" as const },
                { label: "Absent", value: data.attendance.student.absent, color: "rose" as const },
                { label: "Late", value: data.attendance.student.late, color: "amber" as const },
                { label: "Excused", value: data.attendance.student.excused, color: "sky" as const },
              ].map((row) => (
                <ProgressBar key={row.label} value={row.value} max={studentTotal} label={`${row.label} · ${row.value}`} color={row.color} showPercent={false} />
              ))}
              <p className="text-xs text-slate-400">{studentTotal} total attendance records</p>
            </div>
          )}
        </SectionCard>

        {/* Pending approvals */}
        <SectionCard title="Pending approvals" action={<Link to="/vice-principal/approvals" className="text-sm font-medium text-slate-600 hover:underline dark:text-slate-400">View all</Link>}>
          {pendingItems.length === 0 ? (
            <EmptyList message="No pending approvals." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingItems.map((item) => (
                <li key={item.label} className="flex items-center justify-between py-3">
                  <span className="text-sm text-slate-700 dark:text-slate-200">{item.label}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                    {item.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Attendance corrections */}
        <SectionCard title="Attendance corrections" action={<Link to="/vice-principal/attendance" className="text-sm font-medium text-slate-600 hover:underline dark:text-slate-400">Review</Link>}>
          {correctionList.length === 0 ? (
            <EmptyList message="No pending corrections." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {correctionList.slice(0, 6).map((c: any) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {c.student?.user?.firstName} {c.student?.user?.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Requested: {c.requestedStatus?.replace(/_/g, " ")}
                      {c.reason ? ` · "${c.reason}"` : ""}
                    </p>
                  </div>
                  <StatusBadge status="pending" label="Pending" />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Academic snapshot */}
        <SectionCard title="Academic snapshot">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/60">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {data.academic.semesterPerformance.averageScore === null ? "—" : `${data.academic.semesterPerformance.averageScore.toFixed(1)}%`}
              </p>
              <p className="text-xs text-slate-500">Semester average</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4 text-center dark:bg-amber-900/20">
              <p className="text-2xl font-bold text-amber-800 dark:text-amber-200">{data.academic.studentsRequiringSupport}</p>
              <p className="text-xs text-amber-700 dark:text-amber-400">Need support</p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="flex justify-between py-2 text-sm"><span className="text-slate-500">Total staff</span><span className="font-medium">{data.counts.activeEmployees}</span></div>
            <div className="flex justify-between py-2 text-sm"><span className="text-slate-500">Admissions awaiting review</span><span className="font-medium">{data.admissions.awaitingReview}</span></div>
            <div className="flex justify-between py-2 text-sm"><span className="text-slate-500">Classes</span><span className="font-medium">{data.counts.classes}</span></div>
          </div>
        </SectionCard>
      </div>

      {/* Recent activity */}
      <SectionCard title="Recent activity">
        {data.recentActivity.length === 0 ? (
          <EmptyList message="No recent activity." />
        ) : (
          <ul className="space-y-3">
            {data.recentActivity.slice(0, 5).map((item) => (
              <li key={item.id} className="flex gap-3">
                <Activity className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-sm text-slate-700 dark:text-slate-200">
                    <span className="font-medium">{item.actor?.name ?? "System"}</span>
                    {" · "}{item.action.toLowerCase().replace(/_/g, " ")} · {item.entity}
                  </p>
                  <time className="text-xs text-slate-400" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <QuickActionGrid
        actions={[
          { label: "Discipline", description: "Manage cases", href: "/vice-principal/discipline", icon: <AlertTriangle className="h-5 w-5" />, color: "rose" },
          { label: "Attendance", description: "Monitor school", href: "/vice-principal/attendance", icon: <CalendarCheck className="h-5 w-5" />, color: "sky" },
          { label: "Approvals", description: "Delegated requests", href: "/vice-principal/approvals", icon: <FileText className="h-5 w-5" />, color: "amber" },
          { label: "Students", description: "Student monitoring", href: "/principal/students", icon: <Users className="h-5 w-5" />, color: "emerald" },
        ]}
      />
    </div>
  );
}
