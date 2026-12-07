import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, BarChart3, BookOpen, ClipboardList, TrendingUp, UserPlus, Users } from "lucide-react";
import { reportsApi, academicApi } from "@/services/api";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent } from "@/components/charts/Charts";

export function DepartmentHeadDashboard() {
  const user = useAuthStore((s) => s.user);

  const gradeSummary = useQuery({
    queryKey: ["dept-head-grade-summary"],
    queryFn: () => reportsApi.getGradeSummary(),
    staleTime: 60_000,
  });

  const classSubjects = useQuery({
    queryKey: ["dept-head-class-subjects"],
    queryFn: () => academicApi.getClasses({ take: 100 }),
    staleTime: 120_000,
  });

  const workload = useQuery({
    queryKey: ["dept-head-teacher-workload"],
    queryFn: () => reportsApi.getTeacherWorkloadReport(),
    staleTime: 120_000,
  });

  if (gradeSummary.isLoading) return <LoadingState message="Loading department dashboard…" />;
  if (gradeSummary.error && !gradeSummary.data)
    return <ErrorState message="Could not load department data." onRetry={() => { void gradeSummary.refetch(); void classSubjects.refetch(); void workload.refetch(); }} />;

  const summary = gradeSummary.data;
  const classesData = (classSubjects.data as any)?.data ?? [];
  const teacherList = (workload.data as any)?.teachers ?? (Array.isArray(workload.data) ? workload.data : []);

  const subjectAverages = summary?.bySubject?.map((item) => ({
    subjectId: item.subject.id,
    subjectName: item.subject.name,
    average: item.average,
    resultCount: item.count,
  })) ?? [];

  const subjectList = (() => {
    const seen = new Set<string>();
    const list: any[] = [];
    classesData.forEach((cls: any) => {
      (cls.classSubjects ?? []).forEach((cs: any) => {
        const subj = cs.subject;
        if (subj && !seen.has(subj.id)) { seen.add(subj.id); list.push(subj); }
      });
    });
    return list;
  })();

  const subjectBarData = subjectAverages.slice(0, 10).map((s) => ({ name: s.subjectName, Average: s.average }));

  const coveragePct = summary && summary.totalGrades > 0
    ? Math.round(((summary.passedCount ?? 0) / summary.totalGrades) * 100)
    : 0;

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Department Head"
        name="Department Overview"
        subtitle="Subject management, teacher assignments, and academic performance"
        accentColor="from-orange-600"
        onRefresh={() => { void gradeSummary.refetch(); void classSubjects.refetch(); void workload.refetch(); }}
        isRefreshing={gradeSummary.isFetching}
        icon={<BookOpen className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Subjects"
          value={subjectList.length > 0 ? subjectList.length : (subjectAverages.length || "—")}
          subtitle="In this school"
          icon={<BookOpen className="h-5 w-5" />}
          color="amber"
        />
        <MetricCard title="Teachers" value={teacherList.length || "—"} subtitle="With assignments" icon={<Users className="h-5 w-5" />} color="sky" />
        <MetricCard
          title="School average"
          value={summary?.averageScore != null ? `${Number(summary.averageScore).toFixed(1)}%` : "—"}
          subtitle="Overall grade average"
          icon={<Award className="h-5 w-5" />}
          color="emerald"
        />
        <MetricCard title="Total grades" value={summary?.totalGrades ?? 0} icon={<ClipboardList className="h-5 w-5" />} color="violet" />
      </div>

      {/* Pass rate */}
      {summary && summary.totalGrades > 0 && (
        <SectionCard title="Pass rate" description={`${summary.passedCount ?? 0} passed of ${summary.totalGrades} grades`}>
          <ProgressBar value={summary.passRate ?? coveragePct} color="emerald" label={`${(summary.passRate ?? coveragePct).toFixed(1)}% pass rate`} />
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            {[
              { label: "Passed", value: summary.passedCount ?? 0, color: "text-emerald-700" },
              { label: "Failed", value: summary.failedCount ?? 0, color: "text-rose-700" },
              { label: "Assessments", value: summary.totalAssessments, color: "text-slate-700" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
                <p className={`text-xl font-bold ${item.color} dark:opacity-90`}>{item.value}</p>
                <p className="text-xs text-slate-500">{item.label}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Subject averages chart */}
        <SectionCard title="Subject averages" description="Published and approved results" action={<Link to="/department-head/results" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">Details</Link>}>
          {subjectBarData.length === 0 ? (
            <EmptyList message="No finalized subject results." />
          ) : (
            <BarChartComponent data={subjectBarData} xKey="name" yKeys={["Average"]} height={Math.max(200, subjectBarData.length * 44)} showLegend={false} colors={["#f97316"]} />
          )}
        </SectionCard>

        {/* Teacher workload */}
        <SectionCard title="Teacher workload" action={<Link to="/department-head/performance" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">Performance</Link>}>
          {teacherList.length === 0 ? (
            <EmptyList message="No teacher workload data." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {teacherList.slice(0, 7).map((teacher: any) => (
                <li key={teacher.teacherId ?? teacher.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100 text-orange-700 text-xs font-bold dark:bg-orange-900/30 dark:text-orange-300">
                      {(teacher.teacher?.user?.firstName ?? teacher.firstName ?? "?")[0]}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                        {teacher.teacher?.user?.firstName ?? teacher.firstName ?? "Teacher"}{" "}
                        {teacher.teacher?.user?.lastName ?? teacher.lastName ?? ""}
                      </p>
                      <p className="text-xs text-slate-500">
                        {teacher.classSubjectsCount ?? teacher.assignedSubjects ?? 0} class-subjects
                        {teacher.studentsCount != null ? ` · ${teacher.studentsCount} students` : ""}
                      </p>
                    </div>
                  </div>
                  {teacher.weeklyHours != null && (
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {teacher.weeklyHours}h/wk
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Subject list */}
        <SectionCard title="Subjects" action={<Link to="/department-head/subjects" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">View all</Link>}>
          {subjectAverages.length === 0 && subjectList.length === 0 ? (
            <EmptyList message="No subjects found." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {(subjectAverages.length > 0 ? subjectAverages.map((s) => ({ id: s.subjectId, name: s.subjectName, extra: `${s.average.toFixed(1)}% avg · ${s.resultCount} results` })) : subjectList.map((s: any) => ({ id: s.id, name: s.name, extra: s.code ?? "" }))).slice(0, 7).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{item.name}</p>
                  <span className="text-xs text-slate-500">{item.extra}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Grade distribution */}
        <SectionCard title="Grade distribution">
          {summary?.distribution?.length ? (
            <BarChartComponent
              data={summary.distribution.map((d) => ({ name: d.label, Count: d.count }))}
              xKey="name" yKeys={["Count"]} height={200} showLegend={false} colors={["#8b5cf6"]}
            />
          ) : (
            <EmptyList message="No grade distribution data." />
          )}
        </SectionCard>
      </div>

      <QuickActionGrid
        actions={[
          { label: "Subjects", description: "Manage subjects", href: "/department-head/subjects", icon: <BookOpen className="h-5 w-5" />, color: "amber" },
          { label: "Teacher assignments", description: "Review assignments", href: "/department-head/assignments", icon: <UserPlus className="h-5 w-5" />, color: "sky" },
          { label: "Performance", description: "Monitor teachers", href: "/department-head/performance", icon: <TrendingUp className="h-5 w-5" />, color: "emerald" },
          { label: "Reports", description: "Department reports", href: "/department-head/reports", icon: <BarChart3 className="h-5 w-5" />, color: "violet" },
        ]}
      />
    </div>
  );
}
