import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Calendar, DollarSign, FileText, RefreshCw, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

export function ParentDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["parent-dashboard"],
    queryFn: () => reportsApi.getParentDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading family dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load your verified children." onRetry={() => void refetch()} />;

  const children = data.children ?? [];
  const avgAttendance = children.length ? Math.round(children.reduce((sum, child) => sum + child.attendance.rate, 0) / children.length) : null;
  const childrenWithResults = children.filter((child) => child.results.annual || child.results.semesters.length > 0);
  const avgPublishedResult = childrenWithResults.length ? Math.round(childrenWithResults.reduce((sum, child) => sum + (child.grades?.overall ?? 0), 0) / childrenWithResults.length) : null;
  const pendingInvoices = children.reduce((sum, child) => sum + (child.fees?.pendingInvoices ?? 0), 0);
  const childrenWithInvoices = children.filter((child) => (child.fees?.pendingInvoices ?? 0) > 0).length;
  const outstandingAmount = children.reduce((sum, child) => sum + (child.fees?.outstandingAmount ?? 0), 0);
  const currency = children.find((child) => child.fees?.currency)?.fees?.currency;
  const stats: StatCardProps[] = [
    { title: "Verified children", value: children.length, icon: <Users className="h-6 w-6" />, color: "green" },
    { title: "Average attendance", value: avgAttendance === null ? "—" : `${avgAttendance}%`, icon: <Calendar className="h-6 w-6" />, color: "blue" },
    { title: "Average published result", value: avgPublishedResult === null ? "—" : `${avgPublishedResult}%`, icon: <Award className="h-6 w-6" />, color: "violet" },
    { title: "Outstanding fees", value: children.length ? `${currency ? `${currency} ` : ""}${outstandingAmount.toLocaleString()} · ${pendingInvoices} invoices · ${childrenWithInvoices} children` : "—", icon: <DollarSign className="h-6 w-6" />, color: "amber" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Parent Dashboard" description="Attendance, published results, assignments, examinations, and fees for your verified children" action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      {children.length ? <div className="grid gap-4 lg:grid-cols-2">{children.map((child) => (
        <Card key={child.student.id}>
          <CardHeader><CardTitle>{child.student.firstName} {child.student.lastName}</CardTitle><p className="text-sm text-muted-foreground">{child.student.studentId} · {child.student.gradeLevel?.name ?? "Grade not assigned"} · {child.student.class?.name ?? "Class not assigned"}</p></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-3 gap-3 text-center"><div><p className="text-2xl font-semibold">{child.attendance.rate}%</p><p className="text-xs text-muted-foreground">Attendance</p></div><div><p className="text-2xl font-semibold">{child.results.annual || child.results.semesters.length ? child.grades?.overall ?? "—" : "—"}</p><p className="text-xs text-muted-foreground">Published result</p></div><div><p className="text-2xl font-semibold">{child.fees?.pendingInvoices ?? 0}</p><p className="text-xs text-muted-foreground">Pending invoices</p></div></div>
            <p className="text-sm text-muted-foreground">Outstanding balance: {child.fees?.currency ? `${child.fees.currency} ` : ""}{(child.fees?.outstandingAmount ?? 0).toLocaleString()}</p>
            <div className="grid gap-2 sm:grid-cols-2"><Button variant="outline" asChild><Link to={`/parent/children?studentId=${encodeURIComponent(child.student.id)}`}><Users className="mr-2 h-4 w-4" />Child details</Link></Button><Button variant="outline" asChild><Link to={`/parent/report-cards?studentId=${encodeURIComponent(child.student.id)}`}><FileText className="mr-2 h-4 w-4" />Report cards</Link></Button></div>
            {child.reportCards.length > 0 && <section><h3 className="mb-2 font-medium">Published report cards</h3><ul className="divide-y">{child.reportCards.slice(0, 3).map((reportCard) => <li key={reportCard.id} className="flex justify-between gap-3 py-2 text-sm"><span>{reportCard.term.replaceAll("_", " ")} · {reportCard.academicYear.name}</span><span className="text-muted-foreground">Published</span></li>)}</ul></section>}
            <section><h3 className="mb-2 font-medium">Upcoming examinations</h3>{child.examSchedules.length ? <ul className="divide-y">{child.examSchedules.slice(0, 3).map((exam) => <li key={exam.id} className="flex justify-between gap-3 py-2 text-sm"><span>{exam.examination.name} · {exam.subject.name}</span><time dateTime={exam.date}>{new Date(exam.date).toLocaleDateString()}</time></li>)}</ul> : <p className="text-sm text-muted-foreground">No published examination schedules.</p>}</section>
            <section><h3 className="mb-2 font-medium">Assignments due soon</h3>{child.assignments.length ? <ul className="divide-y">{child.assignments.slice(0, 3).map((assignment) => <li key={assignment.id} className="flex justify-between gap-3 py-2 text-sm"><span>{assignment.title} · {assignment.classSubject.subject.name}</span><time dateTime={assignment.dueAt}>{new Date(assignment.dueAt).toLocaleDateString()}</time></li>)}</ul> : <p className="text-sm text-muted-foreground">No upcoming assignments.</p>}</section>
            <section><h3 className="mb-2 font-medium">Payment history</h3>{child.recentPayments?.length ? <ul className="divide-y">{child.recentPayments.map((payment) => <li key={payment.id} className="flex justify-between gap-3 py-2 text-sm"><span>{payment.invoice?.feeStructure?.name ?? "Payment"} · {payment.method.replaceAll("_", " ")}<time className="block text-xs text-muted-foreground" dateTime={payment.paidAt}>{new Date(payment.paidAt).toLocaleDateString()}{payment.receipt ? ` · ${payment.receipt.receiptNumber}` : ""}</time></span><span className="font-medium">{child.fees?.currency ? `${child.fees.currency} ` : ""}{payment.amount.toLocaleString()}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No payment history available.</p>}</section>
          </CardContent>
        </Card>
      ))}</div> : <EmptyState title="No verified children linked" description="Children appear here after the school verifies the parent relationship." illustration="users" />}
      <Card><CardHeader><CardTitle>School announcements</CardTitle></CardHeader><CardContent>{data.announcements?.length ? <ul className="divide-y">{data.announcements.map((announcement) => <li key={announcement.id} className="py-3"><p className="font-medium">{announcement.title}</p><p className="mt-1 text-sm text-muted-foreground">{announcement.body}</p></li>)}</ul> : <EmptyState title="No announcements" description="Published messages for parents will appear here." illustration="inbox" />}</CardContent></Card>
      {data.unreadNotifications > 0 && <p className="text-sm text-muted-foreground">{data.unreadNotifications} unread notification{data.unreadNotifications === 1 ? "" : "s"}. <Link className="text-primary underline" to="/parent/communication">Open inbox</Link></p>}
    </div>
  );
}
