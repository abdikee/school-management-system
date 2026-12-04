import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, BookOpen, Calendar, ClipboardList, GraduationCap, RefreshCw, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

export function AcademicDirectorDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["academic-director-dashboard"],
    queryFn: () => reportsApi.getAcademicDirectorDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading academic dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load school academic metrics." onRetry={() => void refetch()} />;

  const stats: StatCardProps[] = [
    { title: "Active students", value: data.counts.activeStudents, icon: <GraduationCap className="h-6 w-6" />, color: "green" },
    { title: "Teachers", value: data.counts.teachers, icon: <Users className="h-6 w-6" />, color: "blue" },
    { title: "Classes", value: data.counts.classes, icon: <ClipboardList className="h-6 w-6" />, color: "amber" },
    { title: "Subjects", value: data.counts.subjects, icon: <BookOpen className="h-6 w-6" />, color: "violet" },
  ];
  const markStatuses = Object.entries(data.marks.byStatus);
  const promotionTotal = data.promotionReadiness.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Director Dashboard"
        description={`${data.school.name} · ${data.academicYear?.name ?? "No active academic year"} · ${data.semester?.name ?? "No active semester"}`}
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Button variant="outline" asChild className="h-20 justify-start">
          <Link to="/academic-director/grading-policies"><Award className="mr-3 h-6 w-6 text-primary" /><span><span className="block font-medium">Grading policies</span><span className="text-sm text-muted-foreground">Review policy versions</span></span></Link>
        </Button>
        <Button variant="outline" asChild className="h-20 justify-start">
          <Link to="/academic-director/promotion-policies"><GraduationCap className="mr-3 h-6 w-6 text-primary" /><span><span className="block font-medium">Promotion policies</span><span className="text-sm text-muted-foreground">Review promotion rules</span></span></Link>
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Marks and results</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              <div><p className="text-2xl font-semibold">{data.marks.total}</p><p className="text-xs text-muted-foreground">Marks recorded</p></div>
              <div><p className="text-2xl font-semibold">{data.marks.submitted}</p><p className="text-xs text-muted-foreground">Submitted / finalized</p></div>
              <div><p className="text-2xl font-semibold">{data.marks.pendingReview}</p><p className="text-xs text-muted-foreground">Awaiting review</p></div>
              <div><p className="text-2xl font-semibold">{data.results.finalizedSemesterCount}</p><p className="text-xs text-muted-foreground">Finalized semester results</p></div>
            </div>
            {markStatuses.length ? <ul className="divide-y">{markStatuses.map(([status, count]) => <li key={status} className="flex justify-between py-2 text-sm"><span>{status.replaceAll("_", " ")}</span><span className="font-medium">{count}</span></li>)}</ul> : <EmptyState title="No marks recorded" description="Mark status metrics will appear when teachers enter marks." illustration="document" />}
            <p className="text-sm text-muted-foreground">Semester average: {data.results.averageSemesterScore === null ? "—" : `${data.results.averageSemesterScore.toFixed(1)}%`} · Incomplete results: {data.results.incompleteSemesterCount} semester / {data.results.incompleteAnnualCount} annual · At-risk: {data.results.atRiskSemesterCount} semester / {data.results.atRiskAnnualCount} annual</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Promotion readiness</CardTitle></CardHeader>
          <CardContent>
            {promotionTotal ? <ul className="divide-y">{data.promotionReadiness.map((item) => <li key={item.status} className="flex justify-between py-2 text-sm"><span>{item.status.replaceAll("_", " ")}</span><span className="font-medium">{item.count}</span></li>)}</ul> : <EmptyState title="No promotion records" description="Promotion decisions for this academic year will appear here." illustration="inbox" />}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Class averages</CardTitle></CardHeader>
          <CardContent>
            {data.classAverages.length ? <ul className="divide-y">{data.classAverages.map((item, index) => <li key={item.classId ?? `missing-class-${index}`} className="flex justify-between gap-3 py-2 text-sm"><span>{item.className ?? "Class record unavailable"} <span className="text-muted-foreground">({item.resultCount} results)</span></span><span className="font-medium">{item.average === null ? "—" : `${item.average.toFixed(1)}%`}</span></li>)}</ul> : <EmptyState title="No finalized class results" description="Class averages appear after results are approved or published." illustration="document" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Subject averages</CardTitle></CardHeader>
          <CardContent>
            {data.subjectAverages.length ? <ul className="divide-y">{data.subjectAverages.map((item) => <li key={item.subjectId} className="flex justify-between gap-3 py-2 text-sm"><span>{item.subjectName} <span className="text-muted-foreground">({item.resultCount} results)</span></span><span className="font-medium">{item.average.toFixed(1)}%</span></li>)}</ul> : <EmptyState title="No finalized subject results" description="Subject averages appear after results are approved or published." illustration="document" />}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Upcoming examinations</CardTitle></CardHeader>
        <CardContent>
          {data.upcomingExams.length ? <ul className="divide-y">{data.upcomingExams.map((exam) => <li key={exam.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{exam.examination.name} · {exam.subject.name}</p><p className="text-sm text-muted-foreground">{exam.classSubject.class.name}{exam.room ? ` · ${exam.room}` : ""}</p></div><time className="text-sm text-muted-foreground" dateTime={exam.date}>{new Date(exam.date).toLocaleDateString()}</time></li>)}</ul> : <EmptyState title="No upcoming published exams" description="Published examination schedules will appear here." illustration="calendar" />}
        </CardContent>
      </Card>
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Calendar className="h-4 w-4" />Promotion records counted: {promotionTotal}. Data is limited to this school and the selected academic year.</p>
    </div>
  );
}
