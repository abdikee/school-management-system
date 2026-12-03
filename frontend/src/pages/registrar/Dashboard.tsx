import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { UserPlus, Users, GraduationCap, FileText, ClipboardList, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function RegistrarDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["registrar-dashboard"],
    queryFn: async () => {
      const [overview, admissions, transfers, withdrawals] = await Promise.all([
        reportsApi.getDashboardOverview(),
        reportsApi.getAdmissionStatistics(),
        reportsApi.getTransferStatistics(),
        reportsApi.getWithdrawalStatistics(),
      ]);
      return { overview, admissions, transfers, withdrawals };
    },
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading registrar dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load admissions and enrollment metrics." onRetry={() => void refetch()} />;

  const pendingAdmissions = data.admissions.submitted + data.admissions.underReview + data.admissions.correctionRequested;
  const pendingRequests = data.transfers.requested + data.withdrawals.requested;
  const stats: StatCardProps[] = [
    { title: "Applications", value: data.admissions.total, icon: <FileText className="h-6 w-6" />, color: "green" },
    { title: "Pending admissions", value: pendingAdmissions, icon: <UserPlus className="h-6 w-6" />, color: "amber" },
    { title: "Enrolled students", value: data.overview.counts?.students ?? 0, icon: <GraduationCap className="h-6 w-6" />, color: "blue" },
    { title: "Transfer / withdrawal requests", value: pendingRequests, icon: <ClipboardList className="h-6 w-6" />, color: "red" },
  ];
  const actions: Array<{ title: string; description: string; href: string; icon: typeof UserPlus }> = [
    { title: "Admissions", description: "Review applications", href: "/registrar/admissions", icon: UserPlus },
    { title: "Students", description: "Manage student records", href: "/registrar/students", icon: GraduationCap },
    { title: "Enrollment", description: "Class assignments", href: "/registrar/enrollment", icon: Users },
    { title: "Guardians", description: "Manage verified relationships", href: "/registrar/guardians", icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Registrar Dashboard" description="Admissions, enrollment, student records, transfers, and withdrawals" action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ title, description, href, icon: Icon }) => <Button key={title} variant="outline" asChild className="h-24 justify-start"><Link to={href}><Icon className="mr-3 h-7 w-7 text-primary" /><span className="text-left"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></Button>)}
      </div>
      <section className="rounded-lg border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Recently enrolled students</h2>{data.overview.recentEnrollments?.length ? <ul className="divide-y">{data.overview.recentEnrollments.slice(0, 8).map((student: any) => <li key={student.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{student.user?.firstName} {student.user?.lastName}</p><p className="text-sm text-muted-foreground">{student.class?.name ?? "No class assigned"}</p></div><time className="text-sm text-muted-foreground" dateTime={student.enrollmentDate}>{new Date(student.enrollmentDate).toLocaleDateString()}</time></li>)}</ul> : <EmptyState title="No recent enrollments" description="New student enrollments will appear here." illustration="users" />}</section>
    </div>
  );
}
