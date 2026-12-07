import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Bell, BookOpen, CalendarDays, ClipboardCheck, ClipboardList, FileText, RefreshCw, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "Africa/Addis_Ababa" });

export function TeacherDashboard() {
  const dashboard = useQuery({
    queryKey: ["reports", "dashboard", "teacher"],
    queryFn: () => reportsApi.getTeacherDashboard(),
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  if (dashboard.isLoading) return <LoadingState message="Loading your teaching dashboard..." />;
  if (dashboard.error || !dashboard.data) {
    return <ErrorState message="Could not load your assigned classes and teaching activity" onRetry={() => void dashboard.refetch()} />;
  }

  const data = dashboard.data;
  const stats: StatCardProps[] = [
    { title: "Assigned students", value: data.counts?.students ?? 0, icon: <Users className="h-6 w-6" />, color: "green" },
    { title: "Classes", value: data.counts?.classes ?? 0, icon: <ClipboardList className="h-6 w-6" />, color: "blue" },
    { title: "Subjects", value: data.counts?.subjects ?? 0, icon: <BookOpen className="h-6 w-6" />, color: "violet" },
    { title: "Pending marks", value: data.counts?.pendingMarks ?? 0, icon: <Award className="h-6 w-6" />, color: "amber" },
    { title: "Attendance sessions today", value: data.counts?.todayAttendanceSessions ?? 0, icon: <ClipboardCheck className="h-6 w-6" />, color: "cyan" },
    { title: "Attendance rate · 30 days", value: data.attendance?.records ? `${data.attendance.rate ?? 0}%` : "—", icon: <CalendarDays className="h-6 w-6" />, color: "pink" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Dashboard"
        description="Your assigned classes, timetable, attendance, assessment work, and student progress"
        action={<div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/teacher/communication"><Bell className="mr-2 h-4 w-4" />Inbox{data.unreadNotifications ? ` (${data.unreadNotifications})` : ""}</Link>
          </Button>
          <Button variant="outline" onClick={() => void dashboard.refetch()} disabled={dashboard.isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${dashboard.isFetching ? "animate-spin" : ""}`} />Refresh
          </Button>
        </div>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => <StatCard key={stat.title} {...stat} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Today’s timetable</CardTitle></CardHeader>
          <CardContent>
            {data.todayTimetable?.length ? (
              <ul className="divide-y">
                {data.todayTimetable.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div><p className="font-medium"><time dateTime={entry.startTime}>{entry.startTime}</time>–<time dateTime={entry.endTime}>{entry.endTime}</time> · {entry.subject.name}</p><p className="text-sm text-muted-foreground">{entry.class.name}{entry.room ? ` · Room ${entry.room}` : ""}</p></div>
                    <Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/classes">Class details</Link></Button>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No timetable entries for today" description="Your assigned timetable will appear here when it is configured." illustration="calendar" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Attendance sessions</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/attendance">Manage attendance</Link></Button></CardHeader>
          <CardContent>
            {data.todaySessions?.length ? (
              <ul className="divide-y">
                {data.todaySessions.map((session) => (
                  <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div><p className="font-medium">{session.class.name}{session.subject ? ` · ${session.subject.name}` : ""}</p><p className="text-sm text-muted-foreground">{new Date(session.startTime).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" })}–{new Date(session.endTime).toLocaleTimeString(undefined, { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" })} · {session.status === "OPEN" ? "Open for attendance" : session.status.toLowerCase()}</p></div>
                    <StatusBadge status={session.status === "OPEN" ? "active" : session.status === "CLOSED" ? "inactive" : "warning"} label={session.status} />
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No sessions scheduled today" description="Attendance sessions assigned to you will appear here." illustration="calendar" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Assigned classes and subjects</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/classes">Open classes</Link></Button></CardHeader>
          <CardContent>
            {data.classSubjects?.length || data.assignedClasses?.length || data.assignedSubjects?.length ? (
              <div className="space-y-3">
                {data.classSubjects?.map((assignment) => <div key={assignment.id} className="flex items-center justify-between rounded-md border p-3"><div><p className="font-medium">{assignment.class.name} · {assignment.subject.name}</p><p className="text-sm text-muted-foreground">{assignment.class.gradeLevel.name}{assignment.subject.code ? ` · ${assignment.subject.code}` : ""}</p></div></div>)}
                {data.assignedClasses?.filter((assignedClass) => !data.classSubjects?.some((assignment) => assignment.class.id === assignedClass.id)).map((assignedClass) => <div key={assignedClass.id} className="rounded-md border p-3"><p className="font-medium">{assignedClass.name}</p><p className="text-sm text-muted-foreground">{assignedClass.gradeLevel.name} · Homeroom</p></div>)}
                {data.assignedSubjects?.filter((subject) => !data.classSubjects?.some((assignment) => assignment.subject.id === subject.id)).map((subject) => <div key={subject.id} className="rounded-md border p-3"><p className="font-medium">{subject.name}</p><p className="text-sm text-muted-foreground">{subject.code || "Assigned subject"}</p></div>)}
              </div>
            ) : <EmptyState title="No classes assigned" description="Your class and subject assignments will appear after they are approved and published." illustration="users" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Upcoming assessments</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/assessments">View assessments</Link></Button></CardHeader>
          <CardContent>
            {data.upcomingAssessments?.length ? <ul className="divide-y">{data.upcomingAssessments.map((assessment) => <li key={assessment.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">{assessment.name}</p><p className="text-sm text-muted-foreground">{assessment.type.name} · {assessment.classSubject.class.name} · {assessment.classSubject.subject.name} · Max {assessment.maxScore}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${assessment.isPublished ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200" : "bg-muted text-muted-foreground"}`}>{assessment.isPublished ? "Published" : "Draft"}</span></div><time className="text-sm text-muted-foreground" dateTime={assessment.date}>{formatDate(assessment.date)}</time></li>)}</ul> : <EmptyState title="No upcoming assessments" description="Assessments you create for assigned classes will appear here." illustration="document" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Assignments due soon</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/assignments">Open assignments</Link></Button></CardHeader>
          <CardContent>
            {data.upcomingAssignments?.length ? <ul className="divide-y">{data.upcomingAssignments.map((assignment) => <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">{assignment.title}</p><p className="text-sm text-muted-foreground">{assignment.classSubject.class.name} · {assignment.classSubject.subject.name} · {assignment._count.submissions} submissions</p><p className="text-xs text-muted-foreground">{assignment.status === "DRAFT" ? "Draft · not visible to students" : "Published to students"}</p></div><time className="text-sm text-muted-foreground" dateTime={assignment.dueAt}>{formatDate(assignment.dueAt)}</time></li>)}</ul> : <EmptyState title="No upcoming assignments" description="Assignments you create for assigned subjects will appear here." illustration="document" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Upcoming examinations</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/assessments">View assessments</Link></Button></CardHeader>
          <CardContent>
            {data.upcomingExaminations?.length ? <ul className="divide-y">{data.upcomingExaminations.map((exam) => <li key={exam.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-medium">{exam.examination.name} · {exam.subject.name}</p><p className="text-sm text-muted-foreground">{exam.classSubject.class.name}{exam.room ? ` · Room ${exam.room}` : ""} · <time dateTime={exam.startTime}>{exam.startTime}</time>–<time dateTime={exam.endTime}>{exam.endTime}</time></p></div><time className="text-sm text-muted-foreground" dateTime={exam.date}>{formatDate(exam.date)}</time></li>)}</ul> : <EmptyState title="No upcoming examinations" description="Published examination schedules for your subjects will appear here." illustration="calendar" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2"><CardTitle>Student progress</CardTitle><Button variant="link" asChild className="h-auto p-0"><Link to="/teacher/progress">View progress</Link></Button></CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-2"><span className="text-3xl font-bold">{data.progress?.studentsWithPublishedMarks ?? 0}</span><span className="text-muted-foreground">of {data.progress?.students ?? data.counts?.students ?? 0} assigned students have published marks</span></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Published mark coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.progress?.coverageRate ?? 0}><div className="h-full bg-primary transition-all" style={{ width: `${data.progress?.coverageRate ?? 0}%` }} /></div>
            <p className="mt-2 text-sm text-muted-foreground">Coverage {data.progress?.coverageRate ?? 0}% · {data.counts?.pendingMarks ?? 0} marks still need submission or review.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Quick actions</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Button variant="outline" asChild><Link to="/teacher/attendance"><ClipboardCheck className="mr-2 h-4 w-4" />Record attendance</Link></Button>
            <Button variant="outline" asChild><Link to="/teacher/marks"><Award className="mr-2 h-4 w-4" />Enter marks</Link></Button>
            <Button variant="outline" asChild><Link to="/teacher/assignments"><FileText className="mr-2 h-4 w-4" />Manage assignments</Link></Button>
            <Button variant="outline" asChild><Link to="/teacher/reports"><CalendarDays className="mr-2 h-4 w-4" />View reports</Link></Button>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground" aria-live="polite"><span>Access is limited to classes and subjects assigned to your teacher profile.</span><span>{dashboard.isFetching ? "Updating live data…" : "Live refresh every 15 seconds"} · Last updated {data.checkedAt ? new Date(data.checkedAt).toLocaleString(undefined, { timeZone: "Africa/Addis_Ababa" }) : "—"}</span></div>
    </div>
  );
}
