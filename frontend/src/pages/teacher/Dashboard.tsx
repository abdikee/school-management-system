import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Award, Bell, BookOpen, CalendarDays, ClipboardCheck,
  ClipboardList, FileText, RefreshCw, Users,
} from "lucide-react";
import { reportsApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

const fmtDate = (v: string) =>
  new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "Africa/Addis_Ababa" });
const fmtTime = (v: string) =>
  new Date(v).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" });

export function TeacherDashboard() {
  const firstName = useAuthStore((s) => s.user?.firstName);
  const dashboard = useQuery({
    queryKey: ["reports", "dashboard", "teacher"],
    queryFn: () => reportsApi.getTeacherDashboard(),
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  if (dashboard.isLoading) return <LoadingState message="Loading your teaching dashboard…" />;
  if (dashboard.error || !dashboard.data)
    return <ErrorState message="Could not load your assigned classes." onRetry={() => void dashboard.refetch()} />;

  const data = dashboard.data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const attendanceRate = data.attendance?.rate ?? 0;
  const coverageRate = data.progress?.coverageRate ?? 0;

  // Pie data for subject distribution
  const subjectPie = (data.classSubjects ?? []).reduce<Record<string, number>>((acc, cs) => {
    acc[cs.subject.name] = (acc[cs.subject.name] ?? 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(subjectPie).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting={greeting}
        name={firstName ?? "Teacher"}
        subtitle="Your classes, attendance, and student progress"
        accentColor="from-sky-600"
        onRefresh={() => void dashboard.refetch()}
        isRefreshing={dashboard.isFetching}
        icon={<BookOpen className="h-6 w-6 text-white" />}
        action={
          <Link
            to="/teacher/communication"
            className="flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
          >
            <Bell className="h-4 w-4" />
            Inbox
            {!!data.unreadNotifications && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-xs font-bold">
                {data.unreadNotifications}
              </span>
            )}
          </Link>
        }
      />

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="Assigned students" value={data.counts?.students ?? 0} subtitle="Across all classes" icon={<Users className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Classes" value={data.counts?.classes ?? 0} subtitle={`${data.counts?.subjects ?? 0} subjects`} icon={<ClipboardList className="h-5 w-5" />} color="sky" />
        <MetricCard title="Pending marks" value={data.counts?.pendingMarks ?? 0} subtitle="Need submission or review" icon={<Award className="h-5 w-5" />} color={data.counts?.pendingMarks ? "amber" : "emerald"} />
        <MetricCard title="Sessions today" value={data.counts?.todayAttendanceSessions ?? 0} subtitle="Attendance sessions" icon={<ClipboardCheck className="h-5 w-5" />} color="cyan" />
        <MetricCard title="Attendance rate" value={data.attendance?.records ? `${attendanceRate}%` : "—"} subtitle="Last 30 days" icon={<CalendarDays className="h-5 w-5" />} color="violet" />
        <MetricCard title="Mark coverage" value={`${coverageRate}%`} subtitle={`${data.progress?.studentsWithPublishedMarks ?? 0} of ${data.progress?.students ?? 0} students`} icon={<FileText className="h-5 w-5" />} color="indigo" />
      </div>

      {/* Progress bar row */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SectionCard title="Attendance rate · 30 days">
          <ProgressBar value={attendanceRate} color="sky" label={`${attendanceRate}% attendance`} />
        </SectionCard>
        <SectionCard title="Mark coverage">
          <ProgressBar value={coverageRate} color="violet" label={`${coverageRate}% of students have published marks`} />
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Today's timetable */}
        <SectionCard title="Today's timetable" action={<Link to="/teacher/classes" className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">Class details</Link>}>
          {data.todayTimetable?.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.todayTimetable.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 text-xs font-bold dark:bg-sky-900/30 dark:text-sky-300">
                      {entry.subject.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">{entry.subject.name}</p>
                      <p className="text-xs text-slate-500">{entry.class.name}{entry.room ? ` · Room ${entry.room}` : ""}</p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {entry.startTime}–{entry.endTime}
                  </span>
                </li>
              ))}
            </ul>
          ) : <EmptyList message="No timetable entries for today." />}
        </SectionCard>

        {/* Attendance sessions */}
        <SectionCard title="Attendance sessions" action={<Link to="/teacher/attendance" className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">Manage</Link>}>
          {data.todaySessions?.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.todaySessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{session.class.name}{session.subject ? ` · ${session.subject.name}` : ""}</p>
                    <p className="text-xs text-slate-500">{fmtTime(session.startTime)}–{fmtTime(session.endTime)}</p>
                  </div>
                  <StatusBadge status={session.status === "OPEN" ? "active" : session.status === "CLOSED" ? "inactive" : "warning"} label={session.status} />
                </li>
              ))}
            </ul>
          ) : <EmptyList message="No sessions scheduled today." />}
        </SectionCard>

        {/* Subject distribution pie */}
        <SectionCard title="Subject distribution" description="Classes per subject">
          {pieData.length > 0 ? (
            <PieChartComponent data={pieData} height={220} innerRadius={50} outerRadius={90} />
          ) : (
            <EmptyList message="No class-subject assignments yet." />
          )}
        </SectionCard>

        {/* Upcoming assessments */}
        <SectionCard title="Upcoming assessments" action={<Link to="/teacher/assessments" className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">View all</Link>}>
          {data.upcomingAssessments?.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingAssessments.slice(0, 5).map((assessment) => (
                <li key={assessment.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{assessment.name}</p>
                    <p className="text-xs text-slate-500">{assessment.classSubject.class.name} · {assessment.classSubject.subject.name} · Max {assessment.maxScore}</p>
                  </div>
                  <div className="text-right">
                    <time className="text-xs text-slate-500" dateTime={assessment.date}>{fmtDate(assessment.date)}</time>
                    <span className={`mt-1 block rounded-full px-2 py-0.5 text-[10px] font-medium ${assessment.isPublished ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}>
                      {assessment.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyList message="No upcoming assessments." />}
        </SectionCard>

        {/* Upcoming exams */}
        <SectionCard title="Upcoming examinations" action={<Link to="/teacher/assessments" className="text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">View all</Link>}>
          {data.upcomingExaminations?.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingExaminations.slice(0, 5).map((exam) => (
                <li key={exam.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{exam.examination.name} · {exam.subject.name}</p>
                    <p className="text-xs text-slate-500">{exam.classSubject.class.name}{exam.room ? ` · Room ${exam.room}` : ""}</p>
                  </div>
                  <time className="text-xs text-slate-500" dateTime={exam.date}>{fmtDate(exam.date)}</time>
                </li>
              ))}
            </ul>
          ) : <EmptyList message="No upcoming examinations." />}
        </SectionCard>

        {/* Quick actions */}
        <SectionCard title="Quick actions">
          <QuickActionGrid
            actions={[
              { label: "Record attendance", description: "Open sessions", href: "/teacher/attendance", icon: <ClipboardCheck className="h-5 w-5" />, color: "emerald" },
              { label: "Enter marks", description: "Submit or review", href: "/teacher/marks", icon: <Award className="h-5 w-5" />, color: "amber" },
              { label: "Assignments", description: "Manage assignments", href: "/teacher/assignments", icon: <FileText className="h-5 w-5" />, color: "sky" },
              { label: "Reports", description: "View class reports", href: "/teacher/reports", icon: <CalendarDays className="h-5 w-5" />, color: "violet" },
            ]}
          />
        </SectionCard>
      </div>

      <p className="text-center text-xs text-slate-400 dark:text-slate-500">
        {dashboard.isFetching ? "Updating live data…" : "Live refresh every 15 s"} · Last updated{" "}
        {data.checkedAt ? new Date(data.checkedAt).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa" }) : "—"}
      </p>
    </div>
  );
}
