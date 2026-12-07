import { useQuery } from "@tanstack/react-query";
import {
  Activity, BookOpen, CalendarCheck, ClipboardCheck,
  Clock3, DollarSign, GraduationCap, UserPlus, Users,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, StatRow, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent, PieChartComponent } from "@/components/charts/Charts";
import type { PrincipalDashboard as TPrincipal } from "@/types/api";

const nf = new Intl.NumberFormat();
const af = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const approvalLabels: Array<[keyof TPrincipal["pendingApprovals"], string]> = [
  ["admissions", "Admissions"], ["semesterResults", "Semester results"],
  ["annualResults", "Annual results"], ["promotions", "Promotions"],
  ["transfers", "Transfers"], ["withdrawals", "Withdrawals"],
  ["refunds", "Refunds"], ["attendanceCorrections", "Attendance corrections"],
  ["leaveRequests", "Leave requests"], ["teacherAssignments", "Teacher assignments"],
];

export function PrincipalDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["principal-dashboard"],
    queryFn: reportsApi.getPrincipalDashboard,
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading principal dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load the school dashboard." onRetry={() => void refetch()} />;

  const today = new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date());
  const gradeChartData = data.studentsByGrade.map((g) => ({ name: g.gradeLevelName, Students: g.count }));
  const admissionPie = data.admissions.byStatus
    .filter((i) => i.count > 0)
    .map((i) => ({ name: i.status.toLowerCase().replace(/_/g, " "), value: i.count }));
  const pendingItems = approvalLabels
    .map(([k, l]) => ({ label: l, count: data.pendingApprovals[k] }))
    .filter((i) => i.count > 0);
  const studentTotal = data.attendance.student.total;
  const staffTotal = Math.max(data.attendance.staff.recorded, data.counts.activeEmployees);

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Principal Dashboard"
        name={data.school.name}
        subtitle={data.academicYear?.name ?? "No active academic year"}
        meta={today}
        accentColor="from-slate-700"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<GraduationCap className="h-6 w-6 text-white" />}
      />

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Active students" value={nf.format(data.counts.activeStudents)} subtitle={`${nf.format(data.counts.classes)} classes`} icon={<GraduationCap className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Active teachers" value={nf.format(data.counts.activeTeachers)} subtitle={`${nf.format(data.counts.activeEmployees)} total employees`} icon={<Users className="h-5 w-5" />} color="sky" />
        <MetricCard
          title="Student attendance today"
          value={studentTotal ? `${nf.format(data.attendance.student.present)} / ${nf.format(studentTotal)}` : "No records"}
          subtitle={studentTotal ? `${Math.round((data.attendance.student.present / studentTotal) * 100)}% present` : ""}
          icon={<CalendarCheck className="h-5 w-5" />}
          color="violet"
        />
        <MetricCard
          title="Pending approvals"
          value={nf.format(data.pendingApprovals.total)}
          subtitle="Across all workflows"
          icon={<ClipboardCheck className="h-5 w-5" />}
          color={data.pendingApprovals.total > 0 ? "amber" : "emerald"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Student distribution bar chart */}
        <SectionCard
          title="Students by grade"
          description={`${nf.format(data.counts.activeStudents)} active across ${nf.format(data.counts.classes)} classes`}
          className="xl:col-span-3"
        >
          {gradeChartData.length === 0 ? (
            <EmptyList message="No grade enrollment data." />
          ) : (
            <BarChartComponent
              data={gradeChartData}
              xKey="name"
              yKeys={["Students"]}
              height={Math.max(220, gradeChartData.length * 48)}
              showLegend={false}
              colors={["#16a34a"]}
            />
          )}
        </SectionCard>

        {/* Attendance today */}
        <SectionCard title="Attendance today" description="Student and staff records" className="xl:col-span-2">
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Students</p>
              <div className="space-y-2">
                {[
                  { label: "Present", value: data.attendance.student.present, color: "emerald" as const },
                  { label: "Absent", value: data.attendance.student.absent, color: "rose" as const },
                  { label: "Late", value: data.attendance.student.late, color: "amber" as const },
                ].map((row) => (
                  <ProgressBar key={row.label} value={row.value} max={studentTotal || 1} label={`${row.label} · ${row.value}`} color={row.color} showPercent={false} />
                ))}
                {studentTotal === 0 && <p className="text-xs text-slate-400">No records yet.</p>}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Staff</p>
              <div className="space-y-2">
                {[
                  { label: "Present", value: data.attendance.staff.present, color: "emerald" as const },
                  { label: "Absent", value: data.attendance.staff.absent, color: "rose" as const },
                  { label: "Late", value: data.attendance.staff.late, color: "amber" as const },
                ].map((row) => (
                  <ProgressBar key={row.label} value={row.value} max={staffTotal || 1} label={`${row.label} · ${row.value}`} color={row.color} showPercent={false} />
                ))}
                {staffTotal === 0 && <p className="text-xs text-slate-400">No records yet.</p>}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Academic performance */}
        <SectionCard title="Academic performance" description="Approved and published results">
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">Semester average</p>
              <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
                {data.academic.semesterPerformance.averageScore === null ? "—" : `${data.academic.semesterPerformance.averageScore.toFixed(1)}%`}
              </p>
              <p className="text-xs text-slate-400">{nf.format(data.academic.semesterPerformance.resultCount)} results</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">Annual average</p>
              <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-slate-100">
                {data.academic.annualPerformance.averageScore === null ? "—" : `${data.academic.annualPerformance.averageScore.toFixed(1)}%`}
              </p>
              <p className="text-xs text-slate-400">{nf.format(data.academic.annualPerformance.resultCount)} results</p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/20">
              <span className="flex items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
                <BookOpen className="h-4 w-4" /> Need support
              </span>
              <span className="text-lg font-bold text-amber-900 dark:text-amber-200">{nf.format(data.academic.studentsRequiringSupport)}</span>
            </div>
          </div>
        </SectionCard>

        {/* Admissions pie */}
        <SectionCard title="Admissions" description={`${nf.format(data.admissions.awaitingReview)} awaiting review`}>
          {admissionPie.length === 0 ? (
            <EmptyList message="No admissions found." />
          ) : (
            <PieChartComponent data={admissionPie} height={200} innerRadius={40} outerRadius={80} />
          )}
        </SectionCard>

        {/* Finance */}
        <SectionCard title="Financial summary">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <StatRow label="Total billed" value={af.format(data.finance.totalBilled)} />
            <StatRow label="Collected" value={af.format(data.finance.collected)} accent />
            <StatRow label="Outstanding" value={af.format(data.finance.outstanding)} />
            <StatRow label="Overdue" value={af.format(data.finance.overdue)} />
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Pending approvals */}
        <SectionCard title="Pending approvals" description="Items awaiting action across workflows">
          {pendingItems.length === 0 ? (
            <EmptyList message="No pending approvals." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingItems.map((item) => (
                <li key={item.label} className="flex items-center justify-between py-2.5">
                  <span className="text-sm text-slate-700 dark:text-slate-200">{item.label}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                    {nf.format(item.count)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recent activity */}
        <SectionCard title="Recent activity" description="Latest recorded events">
          {data.recentActivity.length === 0 ? (
            <EmptyList message="No recent activity." />
          ) : (
            <ul className="space-y-3">
              {data.recentActivity.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <Activity className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-sm text-slate-700 dark:text-slate-200">
                      <span className="font-medium">{item.actor?.name ?? "System"}</span>
                      {" · "}{item.action.toLowerCase().replace(/_/g, " ")} · {item.entity}
                    </p>
                    <time className="flex items-center gap-1 text-xs text-slate-400 mt-0.5" dateTime={item.createdAt}>
                      <Clock3 className="h-3 w-3" />
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
