import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Award, Bell, BookOpen, CalendarDays, Clock3,
  DollarSign, FileText, GraduationCap, MapPin, ClipboardCheck,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";
import type { StudentDashboard } from "@/types/api";
import { formatDate, formatDateTime } from "@/lib/utils";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}
function readSubjectResults(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.subjectName !== "string") return [];
    return [{
      id: typeof item.subjectId === "string" ? item.subjectId : item.subjectName,
      name: item.subjectName,
      score: typeof item.percentage === "number" ? item.percentage : typeof item.annualPercentage === "number" ? item.annualPercentage : null,
      grade: typeof item.grade === "string" ? item.grade : typeof item.annualGrade === "string" ? item.annualGrade : null,
    }];
  });
}

function assignmentStatus(a: StudentDashboard["assignments"][number]) {
  const sub = a.submissions?.[0];
  if (sub?.status === "GRADED") return { label: "Graded", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" };
  if (sub?.status === "RETURNED") return { label: "Returned", cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" };
  if (sub?.status === "SUBMITTED") return { label: "Submitted", cls: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300" };
  return new Date(a.dueAt).getTime() < Date.now()
    ? { label: "Overdue", cls: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" }
    : { label: "Pending", cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" };
}

export function StudentDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: () => reportsApi.getStudentDashboard(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading your dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load your student data." onRetry={() => void refetch()} />;

  const latestSemester = data.results.semesters.length > 0 ? data.results.semesters[0] : null;
  const subjects = readSubjectResults(latestSemester?.subjectResults ?? data.results.annual?.subjectResults ?? []);
  const attendanceRate = data.attendance.attendanceRate;
  const openAssignments = data.assignments.filter((a) => { const s = a.submissions?.[0]; return !s || s.status === "RETURNED"; }).length;

  const attendancePie = [
    { name: "Present", value: data.attendance.present },
    { name: "Absent", value: data.attendance.absent },
    { name: "Late", value: data.attendance.late },
    { name: "Excused", value: data.attendance.excused },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Welcome back"
        name={`${data.student.firstName} ${data.student.lastName}`}
        subtitle={[data.gradeLevel?.name, data.class?.name].filter(Boolean).join(" · ")}
        meta={data.academicYear?.name ?? ""}
        accentColor="from-indigo-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<GraduationCap className="h-6 w-6 text-white" />}
        action={
          data.unreadNotifications ? (
            <Link
              to="/student/communication"
              className="flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
            >
              <Bell className="h-4 w-4" />
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-xs font-bold">{data.unreadNotifications}</span>
            </Link>
          ) : undefined
        }
      />

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Attendance" value={`${attendanceRate}%`} subtitle={`${data.attendance.present} present of ${data.attendance.total}`} icon={<ClipboardCheck className="h-5 w-5" />} color="emerald" />
        <MetricCard
          title="Published average"
          value={data.results.annual?.overallScore != null ? `${data.results.annual.overallScore}%` : latestSemester?.overallScore != null ? `${latestSemester.overallScore}%` : "—"}
          subtitle={data.results.annual ? "Annual result" : latestSemester ? latestSemester.semester.name : "No results yet"}
          icon={<Award className="h-5 w-5" />}
          color="indigo"
        />
        <MetricCard title="Open assignments" value={openAssignments} subtitle={`${data.assignments.length} total`} icon={<FileText className="h-5 w-5" />} color="amber" />
        <MetricCard title="Fee invoices" value={data.pendingInvoices} subtitle="Pending payment" icon={<DollarSign className="h-5 w-5" />} color={data.pendingInvoices > 0 ? "rose" : "emerald"} />
      </div>

      {/* Quick links */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Class timetable", detail: "Weekly schedule", href: "/student/schedule", icon: CalendarDays, color: "bg-indigo-50 text-indigo-700" },
          { label: "Attendance", detail: "My records", href: "/student/reports", icon: ClipboardCheck, color: "bg-emerald-50 text-emerald-700" },
          { label: "Fee invoices", detail: "Balances & payments", href: "/student/fees", icon: DollarSign, color: "bg-amber-50 text-amber-700" },
          { label: "Report cards", detail: "Published reports", href: "/student/report-cards", icon: GraduationCap, color: "bg-sky-50 text-sky-700" },
        ].map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}>
              <item.icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{item.detail}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Attendance pie */}
        <SectionCard title="Attendance breakdown" description={`${data.attendance.total} records this academic year`} action={<Link to="/student/reports" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Full report</Link>}>
          {data.attendance.total === 0 ? (
            <EmptyList message="No attendance recorded yet." />
          ) : (
            <>
              <PieChartComponent data={attendancePie} height={180} innerRadius={45} outerRadius={80} colors={["#16a34a", "#ef4444", "#f59e0b", "#0ea5e9"]} />
              <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {[
                  { label: "Present", value: data.attendance.present, color: "text-emerald-700" },
                  { label: "Absent", value: data.attendance.absent, color: "text-rose-700" },
                  { label: "Late", value: data.attendance.late, color: "text-amber-700" },
                  { label: "Excused", value: data.attendance.excused, color: "text-sky-700" },
                ].map((item) => (
                  <div key={item.label} className="text-center">
                    <p className={`text-lg font-bold ${item.color}`}>{item.value}</p>
                    <p className="text-xs text-slate-500">{item.label}</p>
                  </div>
                ))}
              </div>
              <ProgressBar value={attendanceRate} color="emerald" label="Attendance rate" className="mt-3" />
            </>
          )}
        </SectionCard>

        {/* Published results */}
        <SectionCard title="Published subject results" description={latestSemester ? `Latest: ${latestSemester.semester.name}` : "Annual results"} action={<Link to="/student/results" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">All results</Link>}>
          {subjects.length === 0 ? (
            <EmptyList message="No published results yet." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {subjects.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                  <div className="flex items-center gap-2">
                    {s.grade && <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">{s.grade}</span>}
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{s.score != null ? `${s.score}%` : "—"}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Upcoming exams */}
        <SectionCard title="Upcoming examinations" action={<Link to="/student/examinations" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Exam schedule</Link>}>
          {data.examSchedules.length === 0 ? (
            <EmptyList message="No upcoming examinations published." />
          ) : (
            <ul className="space-y-3">
              {data.examSchedules.map((exam) => (
                <li key={exam.id} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-700/60 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{exam.subject.name}</p>
                      <p className="text-xs text-slate-500">{exam.examination.name}</p>
                    </div>
                    <time className="text-sm font-medium text-indigo-700 dark:text-indigo-400" dateTime={exam.date}>
                      {formatDate(exam.date, { timeZone: "Africa/Addis_Ababa" })}
                    </time>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatDateTime(exam.startTime, { hour: "numeric", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })}</span>
                    {exam.room && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{exam.room}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Assignments */}
        <SectionCard title="Assignments" action={<Link to="/student/assignments" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">View all</Link>}>
          {data.assignments.length === 0 ? (
            <EmptyList message="No assignments at this time." />
          ) : (
            <ul className="space-y-2">
              {data.assignments.slice(0, 5).map((a) => {
                const { label, cls } = assignmentStatus(a);
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-sm text-slate-800 dark:text-slate-200">{a.title}</p>
                      <p className="text-xs text-slate-500">{a.classSubject.subject.name}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>
                      <time className="mt-1 block text-xs text-slate-400" dateTime={a.dueAt}>
                        Due {formatDate(a.dueAt, { timeZone: "Africa/Addis_Ababa" })}
                      </time>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        {/* Announcements */}
        <SectionCard title="School announcements" action={<Link to="/student/announcements" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">More</Link>}>
          {data.announcements.length === 0 ? (
            <EmptyList message="No announcements at this time." />
          ) : (
            <ul className="space-y-4">
              {data.announcements.slice(0, 4).map((ann) => (
                <li key={ann.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{ann.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{ann.body}</p>
                  {ann.publishedAt && <time className="mt-1 block text-xs text-slate-400" dateTime={ann.publishedAt}>{formatDate(ann.publishedAt, { timeZone: "Africa/Addis_Ababa" })}</time>}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Report cards */}
        <SectionCard title="Published report cards" action={<Link to="/student/report-cards" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">View all</Link>}>
          {data.reportCards.length === 0 ? (
            <EmptyList message="No published report cards yet." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.reportCards.slice(0, 4).map((rc: any) => (
                <li key={rc.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-900/30">
                      <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div>
                      <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{rc.term.replaceAll("_", " ")}</p>
                      <p className="text-xs text-slate-500">{rc.academicYear?.name}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Published</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
