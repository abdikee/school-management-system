import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  Clock3,
  DollarSign,
  GraduationCap,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import type { PrincipalDashboard as PrincipalDashboardData } from "@/types/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps, BarChartComponent } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";

const numberFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const amountFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const approvalLabels: Array<[keyof PrincipalDashboardData["pendingApprovals"], string]> = [
  ["admissions", "Admissions"],
  ["semesterResults", "Semester results"],
  ["annualResults", "Annual results"],
  ["promotions", "Promotions"],
  ["transfers", "Transfers"],
  ["withdrawals", "Withdrawals"],
  ["refunds", "Refunds"],
  ["attendanceCorrections", "Attendance corrections"],
  ["leaveRequests", "Leave requests"],
  ["teacherAssignments", "Teacher assignments"],
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
        {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function AttendanceSummary({
  title,
  present,
  absent,
  late,
  excused,
  denominator,
}: {
  title: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  denominator: number;
}) {
  const rows = [
    { label: "Present", value: present, color: "bg-green-600" },
    { label: "Absent", value: absent, color: "bg-red-500" },
    { label: "Late", value: late, color: "bg-amber-500" },
    { label: "Excused", value: excused, color: "bg-sky-500" },
  ];

  return (
    <div>
      <h3 className="font-medium text-gray-900 dark:text-white">{title}</h3>
      {denominator === 0 ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">No attendance records for today.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-300">{row.label}</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {numberFormatter.format(row.value)}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
                role="img"
                aria-label={`${row.label}: ${row.value}`}
              >
                <div
                  className={`h-full ${row.color}`}
                  style={{ width: `${Math.min((row.value / denominator) * 100, 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PerformanceSummary({
  title,
  averageScore,
  resultCount,
}: {
  title: string;
  averageScore: number | null;
  resultCount: number;
}) {
  return (
    <div className="rounded-md bg-gray-50 p-4 dark:bg-gray-800/70">
      <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900 dark:text-white">
        {averageScore === null ? "-" : `${averageScore.toFixed(1)}%`}
      </p>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {resultCount === 0
          ? "No approved or published results"
          : `${numberFormatter.format(resultCount)} approved or published results`}
      </p>
    </div>
  );
}

export function PrincipalDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["principal-dashboard"],
    queryFn: reportsApi.getPrincipalDashboard,
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading principal dashboard..." />;
  if (error || !data) {
    return (
      <ErrorState
        message="Could not load the school dashboard."
        onRetry={() => void refetch()}
      />
    );
  }

  const today = new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date());
  const studentAttendanceTotal = data.attendance.student.total;
  const staffAttendanceTotal = data.counts.activeEmployees;
  const stats: StatCardProps[] = [
    {
      title: "Active students",
      value: numberFormatter.format(data.counts.activeStudents),
      icon: <GraduationCap className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Active teachers",
      value: numberFormatter.format(data.counts.activeTeachers),
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Student attendance today",
      value: studentAttendanceTotal
        ? `${numberFormatter.format(data.attendance.student.present)} / ${numberFormatter.format(studentAttendanceTotal)}`
        : "No records",
      icon: <CalendarCheck className="h-6 w-6" />,
      color: "violet",
    },
    {
      title: "Pending approvals",
      value: numberFormatter.format(data.pendingApprovals.total),
      icon: <ClipboardCheck className="h-6 w-6" />,
      color: data.pendingApprovals.total > 0 ? "amber" : "green",
    },
  ];

  const gradeChartData = data.studentsByGrade.map((grade) => ({
    name: grade.gradeLevelName,
    students: grade.count,
  }));
  const admissionStatuses = data.admissions.byStatus.filter((item) => item.count > 0);
  const pendingCategories = approvalLabels
    .map(([key, label]) => ({ label, count: data.pendingApprovals[key] }))
    .filter((item) => item.count > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title="Principal Dashboard"
          description={`${data.school.name} | ${data.academicYear?.name ?? "No active academic year"} | ${today}`}
        />
        <Button
          variant="outline"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Refresh dashboard"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <StatCard key={stat.title} {...stat} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section
          title="Student distribution by grade"
          description={`${numberFormatter.format(data.counts.activeStudents)} active students across ${numberFormatter.format(data.counts.classes)} classes`}
        >
          {gradeChartData.length === 0 ? (
            <EmptyState
              title="No grade enrollment data"
              description="Active student grade counts will appear here."
              illustration="users"
            />
          ) : (
            <BarChartComponent
              data={gradeChartData}
              xKey="name"
              yKeys={["students"]}
              labels={["Students"]}
              height={Math.max(220, gradeChartData.length * 52)}
              showLegend={false}
            />
          )}
        </Section>

        <Section title="Attendance today" description="Recorded student and staff attendance for today.">
          <div className="grid gap-6 md:grid-cols-2">
            <AttendanceSummary
              title="Students"
              present={data.attendance.student.present}
              absent={data.attendance.student.absent}
              late={data.attendance.student.late}
              excused={data.attendance.student.excused}
              denominator={studentAttendanceTotal}
            />
            <div>
              <AttendanceSummary
                title="Staff"
                present={data.attendance.staff.present}
                absent={data.attendance.staff.absent}
                late={data.attendance.staff.late}
                excused={data.attendance.staff.excused}
                denominator={Math.max(data.attendance.staff.recorded, staffAttendanceTotal)}
              />
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                {numberFormatter.format(data.attendance.staff.recorded)} attendance records for{" "}
                {numberFormatter.format(staffAttendanceTotal)} active employees.
              </p>
            </div>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Section
          title="Academic performance"
          description={data.semester
            ? `${data.semester.name} and annual results · ${data.semester.status.toLowerCase()}`
            : "Approved and published results in the current academic year."}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <PerformanceSummary
              title="Semester average"
              averageScore={data.academic.semesterPerformance.averageScore}
              resultCount={data.academic.semesterPerformance.resultCount}
            />
            <PerformanceSummary
              title="Annual average"
              averageScore={data.academic.annualPerformance.averageScore}
              resultCount={data.academic.annualPerformance.resultCount}
            />
          </div>
          <div className="mt-4 flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-900 dark:bg-amber-950/30">
            <div className="flex items-center gap-3">
              <BookOpen className="h-5 w-5 text-amber-700 dark:text-amber-300" />
              <span className="text-sm text-gray-700 dark:text-gray-200">
                Students requiring academic support
              </span>
            </div>
            <span className="text-lg font-semibold text-gray-900 dark:text-white">
              {numberFormatter.format(data.academic.studentsRequiringSupport)}
            </span>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Support count uses the pass/fail outcome from approved or published results and the configured grading policy.
          </p>
        </Section>

        <Section title="Admissions" description="Applications for this academic year, or all years if none is active.">
          <div className="mb-4 flex items-center justify-between rounded-md bg-green-50 px-4 py-3 dark:bg-green-950/30">
            <div className="flex items-center gap-3">
              <UserPlus className="h-5 w-5 text-green-700 dark:text-green-300" />
              <span className="text-sm text-gray-700 dark:text-gray-200">Awaiting review</span>
            </div>
            <span className="text-lg font-semibold text-gray-900 dark:text-white">
              {numberFormatter.format(data.admissions.awaitingReview)}
            </span>
          </div>
          {admissionStatuses.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No admission applications found.</p>
          ) : (
            <ul className="space-y-2">
              {admissionStatuses.map((item) => (
                <li key={item.status} className="flex items-center justify-between text-sm">
                  <span className="capitalize text-gray-600 dark:text-gray-300">
                    {item.status.toLowerCase().replaceAll("_", " ")}
                  </span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {numberFormatter.format(item.count)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Financial summary" description="Amounts are based on recorded invoices and payments.">
          <dl className="space-y-3">
            {[
              ["Total billed", data.finance.totalBilled],
              ["Payments recorded", data.finance.collected],
              ["Outstanding balance", data.finance.outstanding],
              ["Overdue balance", data.finance.overdue],
            ].map(([label, amount]) => (
              <div key={label} className="flex items-center justify-between gap-4">
                <dt className="text-sm text-gray-600 dark:text-gray-300">{label}</dt>
                <dd className="font-semibold tabular-nums text-gray-900 dark:text-white">
                  {amountFormatter.format(Number(amount))}
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Pending approvals" description="Items awaiting action across school workflows.">
          {pendingCategories.length === 0 ? (
            <EmptyState
              title="No pending approvals"
              description="New review items will appear here."
              illustration="inbox"
            />
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {pendingCategories.map((item) => (
                <li key={item.label} className="flex items-center justify-between py-2.5">
                  <span className="text-sm text-gray-700 dark:text-gray-200">{item.label}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-sm font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                    {numberFormatter.format(item.count)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Recent school activity" description="Latest recorded audit events for this school.">
          {data.recentActivity.length === 0 ? (
            <EmptyState
              title="No recent activity"
              description="School activity will appear here when recorded."
              illustration="document"
            />
          ) : (
            <ul className="space-y-4">
              {data.recentActivity.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <Activity className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-gray-800 dark:text-gray-200">
                      <span className="font-medium">{item.actor?.name ?? "System"}</span>
                      {" · "}
                      {item.action.toLowerCase().replaceAll("_", " ")}
                      {" · "}
                      {item.entity}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleString()}
                      </time>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500 dark:text-gray-400">
        <span>
          {numberFormatter.format(data.counts.activeUsers)} active user accounts ·{" "}
          {numberFormatter.format(data.counts.activeEmployees)} active employees
        </span>
        <span className="flex items-center gap-1">
          <Activity className="h-4 w-4" aria-hidden="true" />
          {numberFormatter.format(data.unreadNotifications)} unread notifications
        </span>
      </div>
    </div>
  );
}
