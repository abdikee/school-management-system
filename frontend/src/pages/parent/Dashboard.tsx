import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  CreditCard,
  DollarSign,
  GraduationCap,
  MapPin,
  Receipt,
  Users,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero,
  MetricCard,
  SectionCard,
  ProgressBar,
  EmptyList,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { ParentDashboard as ParentDashboardData, StudentAssignmentRecord } from "@/types/api";

type ParentChild = NonNullable<ParentDashboardData["children"]>[number];

const ADDIS_TZ = "Africa/Addis_Ababa";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readSubjectResults(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.subjectName !== "string") return [];
    const score =
      typeof item.percentage === "number"
        ? item.percentage
        : typeof item.annualPercentage === "number"
          ? item.annualPercentage
          : null;
    const grade =
      typeof item.grade === "string"
        ? item.grade
        : typeof item.annualGrade === "string"
          ? item.annualGrade
          : null;
    return [
      {
        id: typeof item.subjectId === "string" ? item.subjectId : item.subjectName,
        name: item.subjectName,
        score,
        grade,
      },
    ];
  });
}

function hasPublishedResult(child: ParentChild): boolean {
  return Boolean(child.results.annual || child.results.semesters.length > 0);
}

function getPublishedScore(child: ParentChild): number | null {
  if (!hasPublishedResult(child)) return null;
  return child.results.annual?.overallScore ?? child.results.semesters[0]?.overallScore ?? null;
}

function getAssignmentBadge(assignment: StudentAssignmentRecord) {
  const submission = assignment.submissions?.[0];
  if (submission?.status === "GRADED") {
    return {
      label: submission.pointsAwarded != null ? `Graded · ${submission.pointsAwarded}/${assignment.maxPoints}` : "Graded",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    };
  }
  if (submission?.status === "RETURNED") {
    return {
      label: "Returned",
      cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    };
  }
  if (submission?.status === "SUBMITTED") {
    return {
      label: submission.isLate ? "Submitted late" : "Submitted",
      cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
    };
  }
  return new Date(assignment.dueAt).getTime() < Date.now()
    ? { label: "Overdue", cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" }
    : { label: "Pending", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" };
}

function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString()}`;
}

export function ParentDashboard() {
  const user = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["parent-dashboard"],
    queryFn: () => reportsApi.getParentDashboard(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const children = useMemo(() => data?.children ?? [], [data]);
  const requestedStudentId = searchParams.get("studentId");

  // Only allow filtering to a verified child linked to this parent account.
  const selectedChildId = useMemo(() => {
    if (children.length === 1) return children[0].student.id;
    if (requestedStudentId && children.some((c) => c.student.id === requestedStudentId)) {
      return requestedStudentId;
    }
    return "all";
  }, [children, requestedStudentId]);

  const selectChild = (childId: string) => {
    const next = new URLSearchParams(searchParams);
    if (childId === "all") {
      next.delete("studentId");
    } else {
      next.set("studentId", childId);
    }
    setSearchParams(next, { replace: true });
  };

  if (isLoading) return <LoadingState message="Loading family dashboard…" />;
  if (error || !data) {
    return <ErrorState message="Could not load your verified children." onRetry={() => void refetch()} />;
  }

  const childrenWithAttendance = children.filter((c) => c.attendance.total > 0);
  const avgAttendance = childrenWithAttendance.length
    ? Math.round(childrenWithAttendance.reduce((sum, c) => sum + c.attendance.rate, 0) / childrenWithAttendance.length)
    : null;

  const publishedScores = children
    .map((c) => getPublishedScore(c))
    .filter((score): score is number => score !== null);
  const avgResult = publishedScores.length
    ? Math.round(publishedScores.reduce((sum, score) => sum + score, 0) / publishedScores.length)
    : null;

  const totalInvoices = children.reduce((sum, c) => sum + (c.fees?.pendingInvoices ?? 0), 0);
  const outstanding = children.reduce((sum, c) => sum + (c.fees?.outstandingAmount ?? 0), 0);
  const currency = children.find((c) => c.fees?.currency)?.fees?.currency ?? "ETB";
  const academicYears = [...new Set(children.map((c) => c.academicYear?.name).filter((n): n is string => Boolean(n)))];

  const visibleChildren =
    selectedChildId === "all"
      ? children
      : children.filter((c) => c.student.id === selectedChildId);

  const focusedChild = visibleChildren.length === 1 ? visibleChildren[0] : null;
  const parentDisplayName = user?.firstName
    ? `${user.firstName}${user.lastName ? ` ${user.lastName}` : ""}`
    : "Family Overview";

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting={getGreeting()}
        name={parentDisplayName}
        subtitle="Attendance, published results, assignments, exams, and fees for your verified children"
        meta={[
          academicYears.length ? `Academic year: ${academicYears.join(", ")}` : null,
          `Updated ${formatDateTime(data.checkedAt, { timeZone: ADDIS_TZ })}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        accentColor="from-emerald-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<Users className="h-6 w-6 text-white" />}
        action={
          <Link
            to="/parent/communication"
            className="flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
          >
            <Bell className="h-4 w-4" />
            <span>Inbox</span>
            {data.unreadNotifications > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-xs font-bold">
                {data.unreadNotifications}
              </span>
            )}
          </Link>
        }
      />

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Verified children"
          value={children.length}
          subtitle="Linked to your account"
          icon={<Users className="h-5 w-5" />}
          color="emerald"
        />
        <MetricCard
          title="Average attendance"
          value={avgAttendance === null ? "—" : `${avgAttendance}%`}
          subtitle={childrenWithAttendance.length ? `Across ${childrenWithAttendance.length} student${childrenWithAttendance.length === 1 ? "" : "s"}` : "No attendance recorded"}
          icon={<Calendar className="h-5 w-5" />}
          color="sky"
        />
        <MetricCard
          title="Published result avg"
          value={avgResult === null ? "—" : `${avgResult}%`}
          subtitle="Published results only"
          icon={<Award className="h-5 w-5" />}
          color="violet"
        />
        <MetricCard
          title="Outstanding fees"
          value={formatMoney(outstanding, currency)}
          subtitle={`${totalInvoices} pending invoice${totalInvoices === 1 ? "" : "s"}`}
          icon={<DollarSign className="h-5 w-5" />}
          color={outstanding > 0 ? "amber" : "emerald"}
        />
      </div>

      {/* Quick navigation */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "My children",
            detail: "Profiles & class info",
            href: focusedChild ? `/parent/children?studentId=${encodeURIComponent(focusedChild.student.id)}` : "/parent/children",
            icon: Users,
            color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
          },
          {
            label: "Attendance & requests",
            detail: "Logs & absence excuses",
            href: "/parent/attendance",
            icon: ClipboardCheck,
            color: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400",
          },
          {
            label: "Report cards",
            detail: "Published term reports",
            href: focusedChild ? `/parent/report-cards?studentId=${encodeURIComponent(focusedChild.student.id)}` : "/parent/report-cards",
            icon: GraduationCap,
            color: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",
          },
          {
            label: "Fees & receipts",
            detail: "Balances & payment history",
            href: "/parent/fees",
            icon: CreditCard,
            color: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
          },
        ].map((item) => (
          <Link
            key={item.label}
            to={item.href}
            className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900"
          >
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", item.color)}>
              <item.icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{item.detail}</span>
            </span>
          </Link>
        ))}
      </div>

      {/* Verified child selector when multiple children are linked */}
      {children.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-700/60 dark:bg-slate-900"
          role="group"
          aria-label="Filter dashboard by verified child"
        >
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Verified children
          </span>
          <button
            type="button"
            onClick={() => selectChild("all")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              selectedChildId === "all"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
            )}
          >
            All children ({children.length})
          </button>
          {children.map((child) => {
            const active = selectedChildId === child.student.id;
            return (
              <button
                key={child.student.id}
                type="button"
                onClick={() => selectChild(child.student.id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
                )}
              >
                {child.student.firstName} {child.student.lastName}
                {child.student.gradeLevel?.name ? ` · ${child.student.gradeLevel.name}` : ""}
              </button>
            );
          })}
        </div>
      )}

      {/* Children overview or focused single-child workspace */}
      {children.length === 0 ? (
        <SectionCard title="Verified children">
          <EmptyList message="No verified children linked yet. Children appear here once the school verifies your guardian relationship." />
        </SectionCard>
      ) : focusedChild ? (
        <FocusedChildSection child={focusedChild} defaultCurrency={currency} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {visibleChildren.map((child) => (
            <ChildSummaryCard
              key={child.student.id}
              child={child}
              defaultCurrency={currency}
              onFocus={() => selectChild(child.student.id)}
            />
          ))}
        </div>
      )}

      {/* Announcements */}
      <SectionCard
        title="School announcements"
        description="Published notices for parents and guardians"
        action={
          <Link to="/parent/announcements" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">
            View all
          </Link>
        }
      >
        {data.announcements?.length ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.announcements.map((ann) => (
              <li key={ann.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{ann.title}</p>
                  {ann.publishedAt && (
                    <time className="text-xs text-slate-400" dateTime={ann.publishedAt}>
                      {formatDate(ann.publishedAt, { timeZone: ADDIS_TZ })}
                    </time>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{ann.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyList message="No announcements at this time." />
        )}
      </SectionCard>

      {data.unreadNotifications > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
          <span>
            You have {data.unreadNotifications} unread notification{data.unreadNotifications === 1 ? "" : "s"}.
          </span>
          <Link to="/parent/communication" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300">
            Open inbox →
          </Link>
        </div>
      )}
    </div>
  );
}

function ChildSummaryCard({
  child,
  defaultCurrency,
  onFocus,
}: {
  child: ParentChild;
  defaultCurrency: string;
  onFocus: () => void;
}) {
  const childCurrency = child.fees?.currency ?? defaultCurrency;
  const publishedScore = getPublishedScore(child);
  const latestSemester = child.results.semesters[0];
  const latestResultLabel = child.results.annual
    ? `Annual${child.results.annual.overallGrade ? ` · ${child.results.annual.overallGrade}` : ""}`
    : latestSemester
      ? `${latestSemester.semester.name}${latestSemester.overallGrade ? ` · ${latestSemester.overallGrade}` : ""}`
      : null;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-slate-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {child.student.firstName[0]}
            {child.student.lastName[0]}
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-50">
              {child.student.firstName} {child.student.lastName}
            </p>
            <p className="text-xs text-slate-500">
              {[child.student.studentId, child.student.gradeLevel?.name, child.student.class?.name, child.academicYear?.name]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onFocus}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
          >
            Focus view
          </button>
          <Link
            to={`/parent/children?studentId=${encodeURIComponent(child.student.id)}`}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Details
          </Link>
          <Link
            to={`/parent/report-cards?studentId=${encodeURIComponent(child.student.id)}`}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Reports
          </Link>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-px border-b border-slate-100 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
        {[
          {
            label: "Attendance",
            value: child.attendance.total > 0 ? `${child.attendance.rate}%` : "—",
            color: "text-emerald-700 dark:text-emerald-400",
          },
          {
            label: "Published result",
            value: publishedScore !== null ? `${publishedScore}%` : "—",
            color: "text-violet-700 dark:text-violet-400",
          },
          {
            label: "Pending invoices",
            value: child.fees?.pendingInvoices ?? 0,
            color: child.fees?.pendingInvoices ? "text-amber-700 dark:text-amber-400" : "text-slate-700 dark:text-slate-300",
          },
        ].map((item) => (
          <div key={item.label} className="bg-white px-4 py-3 text-center dark:bg-slate-900">
            <p className={cn("text-xl font-bold", item.color)}>{item.value}</p>
            <p className="text-xs text-slate-400">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-5 p-5">
        {/* Attendance summary */}
        <div>
          <ProgressBar value={child.attendance.rate} color="emerald" label="Attendance rate" />
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded-lg bg-emerald-50/70 py-1.5 dark:bg-emerald-950/30">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">{child.attendance.present}</span>{" "}
              <span className="text-slate-500">Present</span>
            </div>
            <div className="rounded-lg bg-rose-50/70 py-1.5 dark:bg-rose-950/30">
              <span className="font-semibold text-rose-700 dark:text-rose-300">{child.attendance.absent}</span>{" "}
              <span className="text-slate-500">Absent</span>
            </div>
            <div className="rounded-lg bg-amber-50/70 py-1.5 dark:bg-amber-950/30">
              <span className="font-semibold text-amber-700 dark:text-amber-300">{child.attendance.late}</span>{" "}
              <span className="text-slate-500">Late</span>
            </div>
            <div className="rounded-lg bg-sky-50/70 py-1.5 dark:bg-sky-950/30">
              <span className="font-semibold text-sky-700 dark:text-sky-300">{child.attendance.excused}</span>{" "}
              <span className="text-slate-500">Excused</span>
            </div>
          </div>
        </div>

        {/* Fee balance */}
        {(child.fees?.outstandingAmount ?? 0) > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/20">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-amber-900 dark:text-amber-200">
                Outstanding balance ({child.fees?.pendingInvoices ?? 0} invoice{child.fees?.pendingInvoices === 1 ? "" : "s"})
              </span>
              <span className="font-bold text-amber-900 dark:text-amber-200">
                {formatMoney(child.fees?.outstandingAmount ?? 0, childCurrency)}
              </span>
            </div>
            <Link to="/parent/fees" className="mt-1 inline-block text-xs font-medium text-amber-700 hover:underline dark:text-amber-400">
              View invoices →
            </Link>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-2.5 text-sm dark:border-emerald-800/60 dark:bg-emerald-950/20">
            <span className="flex items-center gap-2 font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              No outstanding fee balance
            </span>
            <Link to="/parent/fees" className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
              Fee history →
            </Link>
          </div>
        )}

        {/* Published academic results & report cards */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Published results & reports</p>
            <Link to="/parent/results" className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              All results
            </Link>
          </div>
          {latestResultLabel || child.reportCards.length > 0 ? (
            <ul className="space-y-1.5">
              {latestResultLabel && (
                <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                  <span className="text-slate-700 dark:text-slate-200">{latestResultLabel}</span>
                  <span className="font-semibold text-violet-700 dark:text-violet-300">
                    {publishedScore !== null ? `${publishedScore}%` : "Published"}
                  </span>
                </li>
              )}
              {child.reportCards.slice(0, 2).map((rc) => (
                <li key={rc.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                  <span className="text-slate-700 dark:text-slate-200">
                    {rc.term.replaceAll("_", " ")} · {rc.academicYear.name}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    Published
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No published results yet.</p>
          )}
        </div>

        {/* Upcoming exams */}
        {child.examSchedules.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Upcoming exams</p>
            <ul className="space-y-1.5">
              {child.examSchedules.slice(0, 3).map((exam) => (
                <li key={exam.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    {exam.subject.name} · {exam.examination.name}
                  </span>
                  <time className="shrink-0 text-xs text-slate-500" dateTime={exam.date}>
                    {formatDate(exam.date, { timeZone: ADDIS_TZ })}
                  </time>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Assignments */}
        {child.assignments.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Assignments</p>
              <Link to="/parent/assignments" className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                View all
              </Link>
            </div>
            <ul className="space-y-1.5">
              {child.assignments.slice(0, 3).map((assignment) => {
                const badge = getAssignmentBadge(assignment);
                return (
                  <li key={assignment.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                    <div className="min-w-0">
                      <p className="truncate text-slate-700 dark:text-slate-200">{assignment.title}</p>
                      <p className="text-xs text-slate-400">{assignment.classSubject.subject.name}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", badge.cls)}>
                        {badge.label}
                      </span>
                      <time className="mt-0.5 block text-[11px] text-slate-400" dateTime={assignment.dueAt}>
                        {formatDate(assignment.dueAt, { timeZone: ADDIS_TZ })}
                      </time>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Recent payments */}
        {child.recentPayments?.length ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent payments</p>
            <ul className="space-y-1.5">
              {child.recentPayments.slice(0, 2).map((payment) => (
                <li key={payment.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                  <div className="min-w-0 text-sm text-slate-700 dark:text-slate-200">
                    <p className="truncate">
                      {payment.invoice?.feeStructure?.name ?? "Payment"}
                      <span className="ml-1 text-xs text-slate-400">· {payment.method.replaceAll("_", " ")}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDate(payment.paidAt, { timeZone: ADDIS_TZ })}
                      {payment.receipt?.receiptNumber ? ` · Receipt ${payment.receipt.receiptNumber}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatMoney(payment.amount, childCurrency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function FocusedChildSection({
  child,
  defaultCurrency,
}: {
  child: ParentChild;
  defaultCurrency: string;
}) {
  const childCurrency = child.fees?.currency ?? defaultCurrency;
  const latestSemester = child.results.semesters[0];
  const subjects = readSubjectResults(latestSemester?.subjectResults ?? child.results.annual?.subjectResults);
  const publishedScore = getPublishedScore(child);
  const attendancePie = [
    { name: "Present", value: child.attendance.present },
    { name: "Absent", value: child.attendance.absent },
    { name: "Late", value: child.attendance.late },
    { name: "Excused", value: child.attendance.excused },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Child profile banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center dark:border-slate-700/60 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-xl font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            {child.student.firstName[0]}
            {child.student.lastName[0]}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              {child.student.firstName} {child.student.lastName}
            </h2>
            <p className="text-sm text-slate-500">
              {[child.student.studentId, child.student.gradeLevel?.name, child.student.class?.name, child.academicYear?.name]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/parent/children?studentId=${encodeURIComponent(child.student.id)}`}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Child profile
          </Link>
          <Link
            to="/parent/absence-requests"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Absence request
          </Link>
          <Link
            to={`/parent/report-cards?studentId=${encodeURIComponent(child.student.id)}`}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Report cards
          </Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Attendance */}
        <SectionCard
          title="Attendance breakdown"
          description={`${child.attendance.total} records this academic year`}
          action={
            <Link to="/parent/attendance" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              Full log
            </Link>
          }
        >
          {child.attendance.total === 0 ? (
            <EmptyList message="No attendance recorded yet." />
          ) : (
            <>
              <PieChartComponent
                data={attendancePie}
                height={180}
                innerRadius={45}
                outerRadius={80}
                colors={["#16a34a", "#ef4444", "#f59e0b", "#0ea5e9"]}
              />
              <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {[
                  { label: "Present", value: child.attendance.present, color: "text-emerald-700 dark:text-emerald-400" },
                  { label: "Absent", value: child.attendance.absent, color: "text-rose-700 dark:text-rose-400" },
                  { label: "Late", value: child.attendance.late, color: "text-amber-700 dark:text-amber-400" },
                  { label: "Excused", value: child.attendance.excused, color: "text-sky-700 dark:text-sky-400" },
                ].map((item) => (
                  <div key={item.label} className="text-center">
                    <p className={cn("text-lg font-bold", item.color)}>{item.value}</p>
                    <p className="text-xs text-slate-500">{item.label}</p>
                  </div>
                ))}
              </div>
              <ProgressBar value={child.attendance.rate} color="emerald" label="Attendance rate" className="mt-3" />
            </>
          )}
        </SectionCard>

        {/* Published results */}
        <SectionCard
          title="Published academic results"
          description={
            child.results.annual
              ? `Annual result${publishedScore !== null ? ` · ${publishedScore}%` : ""}`
              : latestSemester
                ? `Latest: ${latestSemester.semester.name}${publishedScore !== null ? ` · ${publishedScore}%` : ""}`
                : "Only published results appear here"
          }
          action={
            <Link to="/parent/results" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              All results
            </Link>
          }
        >
          {subjects.length === 0 && child.reportCards.length === 0 ? (
            <EmptyList message="No published results yet." />
          ) : (
            <div className="space-y-4">
              {(latestSemester || child.results.annual) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-sm dark:bg-emerald-950/30">
                  <span className="font-medium text-emerald-900 dark:text-emerald-200">
                    {child.results.annual ? "Annual summary" : latestSemester?.semester.name}
                  </span>
                  <div className="flex items-center gap-2">
                    {(child.results.annual?.overallGrade ?? latestSemester?.overallGrade) && (
                      <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-slate-800 dark:text-emerald-300">
                        Grade {child.results.annual?.overallGrade ?? latestSemester?.overallGrade}
                      </span>
                    )}
                    {(child.results.annual?.gpa ?? latestSemester?.gpa) != null && (
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        GPA {(child.results.annual?.gpa ?? latestSemester?.gpa)?.toFixed(2)}
                      </span>
                    )}
                    {publishedScore !== null && (
                      <span className="font-bold text-emerald-800 dark:text-emerald-300">{publishedScore}%</span>
                    )}
                  </div>
                </div>
              )}

              {subjects.length > 0 && (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjects.slice(0, 6).map((subject) => (
                    <li key={subject.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{subject.name}</span>
                      <div className="flex items-center gap-2">
                        {subject.grade && (
                          <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                            {subject.grade}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          {subject.score != null ? `${subject.score}%` : "—"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {child.reportCards.length > 0 && (
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Published report cards</p>
                  <ul className="space-y-1.5">
                    {child.reportCards.slice(0, 3).map((rc) => (
                      <li key={rc.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                        <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                          <BookOpen className="h-4 w-4 text-emerald-600" />
                          {rc.term.replaceAll("_", " ")} · {rc.academicYear.name}
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                          Published
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* Upcoming examinations */}
        <SectionCard title="Upcoming examinations" description="Published exam schedule">
          {child.examSchedules.length === 0 ? (
            <EmptyList message="No upcoming examinations published." />
          ) : (
            <ul className="space-y-3">
              {child.examSchedules.map((exam) => (
                <li
                  key={exam.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{exam.subject.name}</p>
                      <p className="text-xs text-slate-500">{exam.examination.name}</p>
                    </div>
                    <time className="text-sm font-medium text-emerald-700 dark:text-emerald-400" dateTime={exam.date}>
                      {formatDate(exam.date, { timeZone: ADDIS_TZ })}
                    </time>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock3 className="h-3.5 w-3.5" />
                      {formatDateTime(exam.startTime, { hour: "numeric", minute: "2-digit", timeZone: ADDIS_TZ })}
                    </span>
                    {exam.room && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {exam.room}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Assignments */}
        <SectionCard
          title="Assignments"
          description="Upcoming & recent coursework"
          action={
            <Link to="/parent/assignments" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              View all
            </Link>
          }
        >
          {child.assignments.length === 0 ? (
            <EmptyList message="No assignments at this time." />
          ) : (
            <ul className="space-y-2.5">
              {child.assignments.slice(0, 5).map((assignment) => {
                const badge = getAssignmentBadge(assignment);
                const feedback = assignment.submissions?.[0]?.feedback;
                return (
                  <li key={assignment.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{assignment.title}</p>
                        <p className="text-xs text-slate-500">{assignment.classSubject.subject.name}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", badge.cls)}>
                          {badge.label}
                        </span>
                        <time className="mt-1 block text-xs text-slate-400" dateTime={assignment.dueAt}>
                          Due {formatDate(assignment.dueAt, { timeZone: ADDIS_TZ })}
                        </time>
                      </div>
                    </div>
                    {feedback && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                        Teacher feedback: {feedback}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        {/* Fee balance & payment history */}
        <SectionCard
          title="Fees & payment history"
          description="Invoices, balances, and recent receipts"
          className="xl:col-span-2"
          action={
            <Link to="/parent/fees" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              Manage fees
            </Link>
          }
        >
          <div className="grid gap-5 lg:grid-cols-3">
            <div
              className={cn(
                "rounded-xl border p-4",
                (child.fees?.outstandingAmount ?? 0) > 0
                  ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20"
                  : "border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current balance
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
                {formatMoney(child.fees?.outstandingAmount ?? 0, childCurrency)}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {(child.fees?.pendingInvoices ?? 0) > 0
                  ? `${child.fees?.pendingInvoices} pending invoice${child.fees?.pendingInvoices === 1 ? "" : "s"}`
                  : "All invoices settled"}
              </p>
            </div>

            <div className="lg:col-span-2">
              {child.recentPayments?.length ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {child.recentPayments.map((payment) => (
                    <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                          <Receipt className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                            {payment.invoice?.feeStructure?.name ?? "Fee payment"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {payment.method.replaceAll("_", " ")} · {formatDate(payment.paidAt, { timeZone: ADDIS_TZ })}
                            {payment.receipt?.receiptNumber ? ` · Receipt #${payment.receipt.receiptNumber}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatMoney(payment.amount, childCurrency)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyList message="No recent payments recorded." />
              )}
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
