import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, BookOpen, Calendar, ClipboardList, GraduationCap, Users } from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, StatRow, ProgressBar, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent } from "@/components/charts/Charts";

export function AcademicDirectorDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["academic-director-dashboard"],
    queryFn: () => reportsApi.getAcademicDirectorDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading academic dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load school academic metrics." onRetry={() => void refetch()} />;

  const markStatuses = Object.entries(data.marks.byStatus);
  const promotionTotal = data.promotionReadiness.reduce((s, i) => s + i.count, 0);
  const coveragePct = data.marks.total > 0 ? Math.round((data.marks.submitted / data.marks.total) * 100) : 0;

  const classChartData = data.classAverages
    .filter((c) => c.average !== null)
    .slice(0, 10)
    .map((c) => ({ name: c.className ?? "—", Average: c.average ?? 0 }));

  const subjectChartData = data.subjectAverages
    .slice(0, 10)
    .map((s) => ({ name: s.subjectName, Average: s.average }));

  const promotionChart = data.promotionReadiness
    .filter((p) => p.count > 0)
    .map((p) => ({ name: p.status.replace(/_/g, " "), count: p.count }));

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Academic Director"
        name={data.school.name}
        subtitle={[data.academicYear?.name, data.semester?.name].filter(Boolean).join(" · ")}
        accentColor="from-indigo-700"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<GraduationCap className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Active students" value={data.counts.activeStudents} icon={<GraduationCap className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Teachers" value={data.counts.teachers} icon={<Users className="h-5 w-5" />} color="sky" />
        <MetricCard title="Classes" value={data.counts.classes} subtitle={`${data.counts.classSubjects} class-subjects`} icon={<ClipboardList className="h-5 w-5" />} color="violet" />
        <MetricCard title="Subjects" value={data.counts.subjects} icon={<BookOpen className="h-5 w-5" />} color="amber" />
      </div>

      {/* Marks overview */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Total marks" value={data.marks.total} subtitle="Recorded this year" icon={<Award className="h-5 w-5" />} color="indigo" />
        <MetricCard title="Submitted" value={data.marks.submitted} subtitle="Finalized" icon={<Award className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Pending review" value={data.marks.pendingReview} subtitle="Awaiting approval" icon={<ClipboardList className="h-5 w-5" />} color={data.marks.pendingReview > 0 ? "amber" : "emerald"} />
        <MetricCard title="Finalized results" value={data.results.finalizedSemesterCount} subtitle="Semester results" icon={<GraduationCap className="h-5 w-5" />} color="cyan" />
      </div>

      {/* Submission coverage */}
      <SectionCard title="Mark submission coverage" description={`${data.marks.submitted} of ${data.marks.total} marks finalized`}>
        <ProgressBar value={coveragePct} color="indigo" label={`${coveragePct}% coverage`} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {markStatuses.slice(0, 4).map(([status, count]) => (
            <div key={status} className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{count as number}</p>
              <p className="text-xs text-slate-500">{status.replace(/_/g, " ")}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Class averages */}
        <SectionCard title="Class averages" description="Published and approved results">
          {classChartData.length === 0 ? (
            <EmptyList message="No finalized class results." />
          ) : (
            <BarChartComponent data={classChartData} xKey="name" yKeys={["Average"]} height={Math.max(200, classChartData.length * 44)} showLegend={false} colors={["#6366f1"]} />
          )}
        </SectionCard>

        {/* Subject averages */}
        <SectionCard title="Subject averages" description="Published and approved results">
          {subjectChartData.length === 0 ? (
            <EmptyList message="No finalized subject results." />
          ) : (
            <BarChartComponent data={subjectChartData} xKey="name" yKeys={["Average"]} height={Math.max(200, subjectChartData.length * 44)} showLegend={false} colors={["#0ea5e9"]} />
          )}
        </SectionCard>

        {/* Promotion readiness */}
        <SectionCard title="Promotion readiness">
          {promotionChart.length === 0 ? (
            <EmptyList message="No promotion records for this year." />
          ) : (
            <BarChartComponent data={promotionChart} xKey="name" yKeys={["count"]} labels={["Students"]} height={Math.max(200, promotionChart.length * 44)} showLegend={false} colors={["#16a34a"]} />
          )}
        </SectionCard>

        {/* Upcoming exams */}
        <SectionCard title="Upcoming examinations" action={<Link to="/academic-director/grading-policies" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">Policies</Link>}>
          {data.upcomingExams.length === 0 ? (
            <EmptyList message="No upcoming published exams." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingExams.slice(0, 6).map((exam) => (
                <li key={exam.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{exam.examination.name} · {exam.subject.name}</p>
                    <p className="text-xs text-slate-500">{exam.classSubject.class.name}{exam.room ? ` · Room ${exam.room}` : ""}</p>
                  </div>
                  <time className="text-xs text-slate-400 shrink-0" dateTime={exam.date}>{new Date(exam.date).toLocaleDateString()}</time>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Results summary */}
      <SectionCard title="Results summary">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Semester average", value: data.results.averageSemesterScore === null ? "—" : `${data.results.averageSemesterScore.toFixed(1)}%` },
            { label: "Incomplete semester", value: data.results.incompleteSemesterCount },
            { label: "Incomplete annual", value: data.results.incompleteAnnualCount },
            { label: "At-risk students", value: data.results.atRiskSemesterCount + data.results.atRiskAnnualCount },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/60">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.value}</p>
              <p className="mt-1 text-xs text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
