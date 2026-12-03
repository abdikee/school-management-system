import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, BookOpen, Calendar, ClipboardList, FileText, GraduationCap, RefreshCw, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

export function AcademicDirectorDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["academic-director-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading academic dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load school academic metrics." onRetry={() => void refetch()} />;

  const stats: StatCardProps[] = [
    { title: "Active students", value: data.counts?.students ?? 0, icon: <GraduationCap className="h-6 w-6" />, color: "green" },
    { title: "Teachers", value: data.counts?.teachers ?? 0, icon: <Users className="h-6 w-6" />, color: "blue" },
    { title: "Classes", value: data.counts?.classes ?? 0, icon: <ClipboardList className="h-6 w-6" />, color: "amber" },
    { title: "Subjects", value: data.counts?.subjects ?? 0, icon: <BookOpen className="h-6 w-6" />, color: "violet" },
  ];
  const actions: Array<{ title: string; description: string; href: string; icon: typeof Calendar }> = [
    { title: "Academic configuration", description: "Years, semesters, grades and subjects", href: "/academic-director/config", icon: Calendar },
    { title: "Examinations", description: "Manage examination schedules", href: "/academic-director/examinations", icon: ClipboardList },
    { title: "Marks monitoring", description: "Review teacher mark submissions", href: "/academic-director/marks", icon: Award },
    { title: "Results approval", description: "Review and approve results", href: "/academic-director/results", icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Academic Director Dashboard" description="School academic overview and workflow access" action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ title, description, href, icon: Icon }) => <Button key={title} variant="outline" asChild className="h-24 justify-start"><Link to={href}><Icon className="mr-3 h-7 w-7 text-primary" /><span className="text-left"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></Button>)}
      </div>
      <Card>
        <CardHeader><CardTitle>Recent enrollment activity</CardTitle></CardHeader>
        <CardContent>
          {data.recentEnrollments?.length ? <ul className="divide-y">{data.recentEnrollments.slice(0, 6).map((item: any) => <li key={item.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{item.user?.firstName} {item.user?.lastName}</p><p className="text-sm text-muted-foreground">{item.class?.name ?? "No class assigned"}</p></div><time className="text-sm text-muted-foreground" dateTime={item.enrollmentDate}>{new Date(item.enrollmentDate).toLocaleDateString()}</time></li>)}</ul> : <EmptyState title="No recent enrollments" description="Newly enrolled students will appear here." illustration="users" />}
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">Marks submission progress, examination schedules, result completeness, and promotion readiness are available in their respective workflow pages.</p>
    </div>
  );
}
