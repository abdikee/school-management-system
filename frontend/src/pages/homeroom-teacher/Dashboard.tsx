import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, Award, ClipboardList, MessageSquare, TrendingUp, Users } from "lucide-react";
import { reportsApi, attendanceApi } from "@/services/api";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

export function HomeroomTeacherDashboard() {
  const today = new Date().toISOString().slice(0, 10);

  const dashboard = useQuery({
    queryKey: ["homeroom-teacher-dashboard"],
    queryFn: () => reportsApi.getTeacherDashboard(),
    staleTime: 60_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const todaySessions = useQuery({
    queryKey: ["homeroom-teacher-sessions-today", today],
    queryFn: () => attendanceApi.getAttendanceSessions({ date: today, take: 20 }),
    staleTime: 60_000,
  });

  const corrections = useQuery({
    queryKey: ["homeroom-teacher-corrections"],
    queryFn: () => attendanceApi.getCorrections({ skip: 0, take: 8, status: "PENDING" }),
    staleTime: 60_000,
  });

  if (dashboard.isLoading) return <LoadingState message="Loading homeroom dashboard…" />;
  if (dashboard.error || !dashboard.data)
    return <ErrorState message="Could not load your homeroom class data." onRetry={() => { void dashboard.refetch(); }} />;

  const data = dashboard.data;
  const sessionList: any[] = (todaySessions.data as any)?.data ?? (Array.isArray(todaySessions.data) ? todaySessions.data : []);
  const correctionList: any[] = (corrections.data as any)?.data ?? (Array.isArray(corrections.data) ? corrections.data : []);
  const pendingCorrections = (corrections.data as any)?.meta?.total ?? correctionList.length;
  const homeroomClass = data.assignedClasses?.find((c: any) => c.isHomeroom) ?? data.assignedClasses?.[0];
  const attendanceRate = data.attendance?.rate ?? 0;
  const coverageRate = data.progress?.coverageRate ?? 0;

  const subjectPie = (data.classSubjects ?? []).reduce<Record<string, number>>((acc, cs) => {
    acc[cs.subject.name] = (acc[cs.subject.name] ?? 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(subjectPie).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Homeroom Teacher"
        name={homeroomClass ? homeroomClass.name : "My Class"}
        subtitle="Class overview, attendance, and student progress"
        accentColor="from-teal-600"
        onRefresh={() => { void dashboard.refetch(); void todaySessions.refetch(); void corrections.refetch(); }}
        isRefreshing={dashboard.isFetching}
        icon={<Users className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Class size" value={data.counts?.students ?? 0} subtitle="Assigned students" icon={<Users className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Attendance rate" value={data.attendance?.records ? `${attendanceRate}%` : "—"} subtitle="Last 30 days" icon={<Award className="h-5 w-5" />} color="sky" />
        <MetricCard title="Pending corrections" value={pendingCorrections} icon={<AlertTriangle className="h-5 w-5" />} color={pendingCorrections > 0 ? "amber" : "emerald"} />
        <MetricCard title="Mark coverage" value={`${coverageRate}%`} subtitle={`${data.progress?.studentsWithPublishedMarks ?? 0} of ${data.progress?.students ?? 0}`} icon={<TrendingUp className="h-5 w-5" />} color="violet" />
      </div>

      {/* Progress bars */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SectionCard title="Attendance rate · 30 days">
          <ProgressBar value={attendanceRate} color="sky" label={`${attendanceRate}%`} />
        </SectionCard>
        <SectionCard title="Mark coverage">
          <ProgressBar value={coverageRate} color="violet" label={`${coverageRate}% coverage`} />
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Subject pie */}
        {pieData.length > 0 && (
          <SectionCard title="Subjects" className="xl:col-span-2">
            <PieChartComponent data={pieData} height={200} innerRadius={40} outerRadius={80} />
          </SectionCard>
        )}

        {/* Today's sessions */}
        <SectionCard
          title="Today's sessions"
          action={<Link to="/homeroom-teacher/attendance" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">Attendance</Link>}
          className={pieData.length > 0 ? "xl:col-span-3" : "xl:col-span-5"}
        >
          {sessionList.length === 0 ? (
            <EmptyList message="No sessions today." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {sessionList.map((session: any) => (
                <li key={session.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {session.class?.name}{session.subject ? ` · ${session.subject.name}` : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(session.startTime).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" })}–
                      {new Date(session.endTime).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <StatusBadge status={session.status === "OPEN" ? "active" : session.status === "CLOSED" ? "inactive" : "warning"} label={session.status} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Pending corrections */}
        <SectionCard title="Pending corrections" action={<Link to="/homeroom-teacher/attendance" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">Review</Link>}>
          {correctionList.length === 0 ? (
            <EmptyList message="No pending corrections." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {correctionList.map((c: any) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{c.student?.user?.firstName} {c.student?.user?.lastName}</p>
                    <p className="text-xs text-slate-500">Requested: {c.requestedStatus?.replace(/_/g, " ")}{c.reason ? ` · "${c.reason}"` : ""}</p>
                  </div>
                  <StatusBadge status="pending" label="Pending" />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Student progress */}
        <SectionCard title="Student progress">
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-teal-50 p-4 text-center dark:bg-teal-900/20">
              <p className="text-2xl font-bold text-teal-800 dark:text-teal-200">{data.progress?.studentsWithPublishedMarks ?? 0}</p>
              <p className="text-xs text-teal-700 dark:text-teal-400">With published marks</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/60">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{data.counts?.students ?? 0}</p>
              <p className="text-xs text-slate-500">Total students</p>
            </div>
          </div>
          <ProgressBar value={coverageRate} color="emerald" label={`${coverageRate}% mark coverage`} />
          <p className="mt-2 text-xs text-slate-400">{data.counts?.pendingMarks ?? 0} marks still pending submission or review.</p>
        </SectionCard>
      </div>

      <QuickActionGrid
        actions={[
          { label: "Class attendance", description: "Record daily", href: "/homeroom-teacher/attendance", icon: <ClipboardList className="h-5 w-5" />, color: "emerald" },
          { label: "Performance", description: "Student progress", href: "/homeroom-teacher/performance", icon: <TrendingUp className="h-5 w-5" />, color: "sky" },
          { label: "Comments", description: "Report card notes", href: "/homeroom-teacher/comments", icon: <Award className="h-5 w-5" />, color: "violet" },
          { label: "Parent communication", description: "Messages", href: "/homeroom-teacher/parents", icon: <MessageSquare className="h-5 w-5" />, color: "amber" },
        ]}
      />

      <p className="text-center text-xs text-slate-400">
        {dashboard.isFetching ? "Updating…" : "Refreshes every 30 s"} · Last updated{" "}
        {data.checkedAt ? new Date(data.checkedAt).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa" }) : "—"}
      </p>
    </div>
  );
}
