import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  RefreshCw,
  Clock3,
  DollarSign,
  FileText,
  GraduationCap,
  MapPin,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/charts/Charts";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { reportsApi } from "@/services/api";
import type { StudentDashboard } from "@/types/api";
import { formatDate, formatDateTime } from "@/lib/utils";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readSubjectResults(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.subjectName !== "string") return [];
    return [{
      id: typeof item.subjectId === "string" ? item.subjectId : item.subjectName,
      name: item.subjectName,
      score: typeof item.percentage === "number"
        ? item.percentage
        : typeof item.annualPercentage === "number"
          ? item.annualPercentage
          : null,
      grade: typeof item.grade === "string"
        ? item.grade
        : typeof item.annualGrade === "string"
          ? item.annualGrade
          : null,
    }];
  });
}

function EmptyLine({ children }: { children: string }) {
  return <p className="py-5 text-center text-sm text-muted-foreground">{children}</p>;
}

function getAssignmentStatus(assignment: StudentDashboard["assignments"][number]) {
  const submission = assignment.submissions?.[0];
  if (submission?.status === "GRADED") return "Graded";
  if (submission?.status === "RETURNED") return "Returned for revision";
  if (submission?.status === "SUBMITTED") return "Submitted";
  return new Date(assignment.dueAt).getTime() < Date.now() ? "Overdue" : "Not submitted";
}

function assignmentStatusClass(status: string) {
  if (status === "Submitted" || status === "Graded") return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200";
  if (status === "Returned for revision" || status === "Overdue") return "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200";
  return "bg-muted text-muted-foreground";
}

function DashboardSections({ dashboard }: { dashboard: StudentDashboard }) {
  const latestSemester = dashboard.results.semesters[0];
  const subjects = readSubjectResults(latestSemester?.subjectResults ?? dashboard.results.annual?.subjectResults);
  const openAssignments = dashboard.assignments.filter((assignment) => {
    const submission = assignment.submissions?.[0];
    return !submission || submission.status === "RETURNED";
  }).length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Attendance"
          value={`${dashboard.attendance.attendanceRate}%`}
          icon={<ClipboardCheck className="h-6 w-6" />}
          color="green"
        />
        <StatCard
          title="Published average"
          value={dashboard.results.annual?.overallScore != null
            ? `${dashboard.results.annual.overallScore}%`
            : latestSemester?.overallScore != null
              ? `${latestSemester.overallScore}%`
              : "—"}
          icon={<Award className="h-6 w-6" />}
          color="blue"
        />
        <StatCard
          title="Assignments to work on"
          value={openAssignments}
          icon={<FileText className="h-6 w-6" />}
          color="amber"
        />
        <StatCard
          title="Open fee invoices"
          value={dashboard.pendingInvoices}
          icon={<DollarSign className="h-6 w-6" />}
          color="violet"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Class timetable", detail: "View your weekly schedule", href: "/student/schedule", icon: CalendarDays },
          { label: "Attendance report", detail: "Review your attendance", href: "/student/reports", icon: ClipboardCheck },
          { label: "Fee invoices", detail: "Review balances and payments", href: "/student/fees", icon: DollarSign },
          { label: "Report cards", detail: "Open published reports", href: "/student/report-cards", icon: GraduationCap },
        ].map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/70 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:hover:bg-emerald-950/20"
          >
            <item.icon className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-medium">{item.label}</span>
              <span className="block text-xs text-muted-foreground">{item.detail}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-emerald-700" /> Attendance summary</CardTitle>
            <Link to="/student/reports" className="text-sm font-medium text-emerald-700 hover:underline">Full report</Link>
          </CardHeader>
          <CardContent>
            {dashboard.attendance.total === 0 ? (
              <EmptyLine>No attendance has been recorded for this academic year.</EmptyLine>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Present", value: dashboard.attendance.present },
                  { label: "Absent", value: dashboard.attendance.absent },
                  { label: "Late", value: dashboard.attendance.late },
                  { label: "Excused", value: dashboard.attendance.excused },
                ].map((item) => <div key={item.label} className="rounded-xl border border-border/70 p-4 text-center"><p className="text-2xl font-semibold">{item.value}</p><p className="text-xs text-muted-foreground">{item.label}</p></div>)}
                <p className="col-span-2 text-xs text-muted-foreground sm:col-span-4">Based on {dashboard.attendance.total} recorded attendance entries.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-emerald-700" /> Published subject results</CardTitle>
            <Link to="/student/results" className="text-sm font-medium text-emerald-700 hover:underline">All results</Link>
          </CardHeader>
          <CardContent>
            {subjects.length === 0 ? (
              <EmptyLine>No published subject results yet.</EmptyLine>
            ) : (
              <div className="divide-y divide-border">
                {subjects.map((subject) => (
                  <div key={subject.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="font-medium">{subject.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {subject.score == null ? "—" : `${subject.score}%`}
                      {subject.grade ? ` · ${subject.grade}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {latestSemester && (
              <p className="mt-3 text-xs text-muted-foreground">
                Latest publication: {latestSemester.semester.name}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-emerald-700" /> Upcoming examinations</CardTitle>
            <Link to="/student/examinations" className="text-sm font-medium text-emerald-700 hover:underline">Exam schedule</Link>
          </CardHeader>
          <CardContent>
            {dashboard.examSchedules.length === 0 ? (
              <EmptyLine>No upcoming examinations have been published.</EmptyLine>
            ) : (
              <div className="space-y-3">
                {dashboard.examSchedules.map((exam) => (
                  <div key={exam.id} className="rounded-xl border border-border/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{exam.subject.name}</p>
                        <p className="text-sm text-muted-foreground">{exam.examination.name}</p>
                      </div>
                      <time className="text-sm font-medium" dateTime={exam.date}>{formatDate(exam.date, { timeZone: "Africa/Addis_Ababa" })}</time>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /><time dateTime={exam.startTime}>{formatDateTime(exam.startTime, { hour: "numeric", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })}</time></span>
                      {exam.room && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{exam.room}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-emerald-700" /> Assignments</CardTitle>
            <Link to="/student/assignments" className="text-sm font-medium text-emerald-700 hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {dashboard.assignments.length === 0 ? (
              <EmptyLine>No assignments are currently available.</EmptyLine>
            ) : (
              <div className="space-y-3">
                {dashboard.assignments.map((assignment) => {
                  const status = getAssignmentStatus(assignment);
                  return (
                    <Link
                      key={assignment.id}
                      to="/student/assignments"
                      className="flex flex-col gap-3 rounded-xl border border-border/70 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:hover:bg-emerald-950/20 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{assignment.title}</span>
                        <span className="block text-sm text-muted-foreground">{assignment.classSubject.subject.name}</span>
                        {assignment.submissions?.[0]?.feedback && (
                          <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">Feedback: {assignment.submissions[0].feedback}</span>
                        )}
                      </span>
                      <span className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${assignmentStatusClass(status)}`}>{status}</span>
                        <time className="text-xs text-muted-foreground" dateTime={assignment.dueAt}>Due {formatDate(assignment.dueAt, { timeZone: "Africa/Addis_Ababa" })}</time>
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5 text-emerald-700" /> School announcements</CardTitle>
            <Link to="/student/announcements" className="text-sm font-medium text-emerald-700 hover:underline">More</Link>
          </CardHeader>
          <CardContent>
            {dashboard.announcements.length === 0 ? (
              <EmptyLine>No announcements at this time.</EmptyLine>
            ) : (
              <div className="space-y-4">
                {dashboard.announcements.map((announcement) => (
                  <article key={announcement.id} className="border-b border-border/70 pb-4 last:border-0 last:pb-0">
                    <h3 className="font-medium">{announcement.title}</h3>
                    <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{announcement.body}</p>
                    {announcement.publishedAt && (
                      <time className="mt-2 block text-xs text-muted-foreground" dateTime={announcement.publishedAt}>{formatDate(announcement.publishedAt, { timeZone: "Africa/Addis_Ababa" })}</time>
                    )}
                  </article>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-emerald-700" /> Report cards</CardTitle>
        </CardHeader>
        <CardContent>
          {dashboard.reportCards.length === 0 ? (
            <EmptyLine>No published report cards yet.</EmptyLine>
          ) : (
            <div className="flex flex-wrap gap-3">
              {dashboard.reportCards.map((reportCard) => (
                <Link
                  key={reportCard.id}
                  to="/student/report-cards"
                  className="rounded-xl border border-border/70 px-4 py-3 transition hover:border-emerald-300 hover:bg-emerald-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:hover:bg-emerald-950/20"
                >
                  <p className="font-medium">{reportCard.term.replace("_", " ")}</p>
                  <p className="text-sm text-muted-foreground">{reportCard.academicYear.name}</p>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function StudentDashboard() {
  const { data: dashboard, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: () => reportsApi.getStudentDashboard(),
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading your dashboard..." />;
  if (isError || !dashboard) {
    return (
      <ErrorState
        title="Dashboard unavailable"
        message="We couldn't load your student information. Try again."
        onRetry={() => { void refetch(); }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${dashboard.student.firstName}`}
        description={[
          dashboard.academicYear?.name,
          dashboard.gradeLevel?.name,
          dashboard.class?.name,
        ].filter(Boolean).join(" · ") || "Your student overview"}
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>}
      />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
        <span className="font-medium">{dashboard.student.firstName} {dashboard.student.lastName}</span>
        <span>Student ID: {dashboard.student.studentId}</span>
        {dashboard.academicYear && <span>Academic year: {dashboard.academicYear.name}</span>}
        {dashboard.class && <span>Class: {dashboard.class.name}</span>}
      </div>
      <DashboardSections dashboard={dashboard} />
      {dashboard.unreadNotifications > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <AlertCircle className="h-4 w-4" />
          {dashboard.unreadNotifications} unread notification{dashboard.unreadNotifications === 1 ? "" : "s"}
          <Button asChild size="sm" variant="link" className="h-auto p-0">
            <Link to="/student/communication">Open inbox</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
