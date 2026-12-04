import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ClipboardList, FileText, GraduationCap, RefreshCw, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

export function RegistrarDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["registrar-dashboard"],
    queryFn: () => reportsApi.getRegistrarDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading registrar dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load admissions and enrollment metrics." onRetry={() => void refetch()} />;

  const stats: StatCardProps[] = [
    { title: "Applications", value: data.admissions.total, icon: <FileText className="h-6 w-6" />, color: "green" },
    { title: "Awaiting review", value: data.admissions.awaitingReview, icon: <UserPlus className="h-6 w-6" />, color: "amber" },
    { title: "Active enrollment", value: data.enrollment.activeStudents, icon: <GraduationCap className="h-6 w-6" />, color: "blue" },
    { title: "Pending transfer / withdrawal", value: data.pendingRequests, icon: <ClipboardList className="h-6 w-6" />, color: "red" },
  ];
  const actions: Array<{ title: string; description: string; href: string; icon: typeof UserPlus }> = [
    { title: "Admissions", description: "Review applications", href: "/registrar/admissions", icon: UserPlus },
    { title: "Students", description: "Manage student records", href: "/registrar/students", icon: GraduationCap },
    { title: "Enrollment", description: "Class assignments", href: "/registrar/enrollment", icon: Users },
    { title: "Guardians", description: "Manage verified relationships", href: "/registrar/guardians", icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registrar Dashboard"
        description={`${data.school.name} · ${data.academicYear?.name ?? "No active academic year"}`}
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ title, description, href, icon: Icon }) => <Button key={title} variant="outline" asChild className="h-24 justify-start"><Link to={href}><Icon className="mr-3 h-7 w-7 text-primary" /><span className="text-left"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></Button>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent admission applications</CardTitle></CardHeader>
          <CardContent>
            {data.admissions.recent.length ? <ul className="divide-y">{data.admissions.recent.map((application) => <li key={application.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{application.firstName} {application.lastName}</p><p className="text-sm text-muted-foreground">{application.applicationNo} · {application.gradeLevel.name}</p></div><div className="text-right"><p className="text-sm">{application.status.replaceAll("_", " ")}</p><time className="text-xs text-muted-foreground" dateTime={application.createdAt}>{new Date(application.createdAt).toLocaleDateString()}</time></div></li>)}</ul> : <EmptyState title="No admission applications" description="New applications will appear here." illustration="inbox" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Active enrollment by grade</CardTitle></CardHeader>
          <CardContent>
            {data.enrollment.byGrade.length ? <ul className="divide-y">{data.enrollment.byGrade.map((grade) => <li key={grade.gradeLevelId ?? grade.gradeLevelName} className="flex justify-between py-2 text-sm"><span>{grade.gradeLevelName}</span><span className="font-medium">{grade.count}</span></li>)}</ul> : <EmptyState title="No active enrollment" description="Current student enrollment will appear here." illustration="users" />}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recently enrolled students</CardTitle></CardHeader>
          <CardContent>
            {data.enrollment.recent.length ? <ul className="divide-y">{data.enrollment.recent.map((student) => <li key={student.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{student.user.firstName} {student.user.lastName}</p><p className="text-sm text-muted-foreground">{student.studentId} · {student.gradeLevel?.name ?? "Grade not assigned"} · {student.class?.name ?? "Class not assigned"}</p></div><time className="text-sm text-muted-foreground" dateTime={student.enrollmentDate}>{new Date(student.enrollmentDate).toLocaleDateString()}</time></li>)}</ul> : <EmptyState title="No recent enrollments" description="New student enrollments will appear here." illustration="users" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Enrollment by section</CardTitle></CardHeader>
          <CardContent>
            {data.enrollment.byClass.length ? <ul className="divide-y">{data.enrollment.byClass.map((section) => <li key={section.classId ?? section.className} className="flex justify-between gap-3 py-2 text-sm"><span>{section.gradeLevelName ? `${section.gradeLevelName} · ` : ""}{section.className}</span><span className="font-medium">{section.count}</span></li>)}</ul> : <EmptyState title="No sections with active students" description="Section counts will appear when students are enrolled." illustration="users" />}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Transfer requests</CardTitle></CardHeader>
          <CardContent>
            {data.transfers.length ? <ul className="divide-y">{data.transfers.map((request) => <li key={request.id} className="flex justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{request.student.user.firstName} {request.student.user.lastName}</p><p className="text-muted-foreground">{request.student.studentId} · {request.fromClass.name} → {request.toClass.name}</p></div><span>{request.status.replaceAll("_", " ")}</span></li>)}</ul> : <EmptyState title="No pending transfer requests" description="Transfer requests requiring attention will appear here." illustration="inbox" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Withdrawal requests</CardTitle></CardHeader>
          <CardContent>
            {data.withdrawals.length ? <ul className="divide-y">{data.withdrawals.map((request) => <li key={request.id} className="flex justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{request.student.user.firstName} {request.student.user.lastName}</p><p className="text-muted-foreground">{request.student.studentId} · Effective {new Date(request.effectiveDate).toLocaleDateString()}</p></div><span>{request.status.replaceAll("_", " ")}</span></li>)}</ul> : <EmptyState title="No pending withdrawal requests" description="Withdrawal requests requiring attention will appear here." illustration="inbox" />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
