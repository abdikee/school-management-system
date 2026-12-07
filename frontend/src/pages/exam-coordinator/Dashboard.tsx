import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Calendar, CheckCircle, ClipboardList, Edit, Users, AlertTriangle } from "lucide-react";
import { examinationApi } from "@/services/api";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

function examStatusVariant(status: string): "active" | "pending" | "published" | "draft" | "inactive" | "archived" {
  const s = status as string;
  if (s === "IN_PROGRESS") return "active";
  if (s === "SCHEDULED") return "pending";
  if (s === "COMPLETED") return "published";
  if (s === "CANCELLED") return "inactive";
  if (s === "ARCHIVED") return "archived";
  return "draft";
}

export function ExamCoordinatorDashboard() {
  const exams = useQuery({
    queryKey: ["exam-coordinator-exams"],
    queryFn: () => examinationApi.getExaminations({ take: 20, skip: 0 }),
    staleTime: 60_000,
  });

  const schedules = useQuery({
    queryKey: ["exam-coordinator-schedules"],
    queryFn: () => examinationApi.getExamSchedules({ take: 10, skip: 0 }),
    staleTime: 60_000,
  });

  const reviewQueue = useQuery({
    queryKey: ["exam-coordinator-review-queue"],
    queryFn: () => examinationApi.getReviewerQueue({ take: 10, skip: 0, status: "pending" }),
    staleTime: 60_000,
  });

  if (exams.isLoading) return <LoadingState message="Loading examination dashboard…" />;
  if (exams.error || !exams.data)
    return <ErrorState message="Could not load examination data." onRetry={() => { void exams.refetch(); void schedules.refetch(); void reviewQueue.refetch(); }} />;

  const allExams = exams.data.data ?? [];
  const totalExams = exams.data.meta.total;
  const activeExams = allExams.filter((e) => (["ACTIVE", "IN_PROGRESS", "SCHEDULED"] as string[]).includes(e.status as string));
  const completedExams = allExams.filter((e) => (e.status as string) === "COMPLETED");
  const scheduledList = schedules.data?.data ?? [];
  const reviewItems = reviewQueue.data?.data ?? [];
  const pendingReviewCount = reviewQueue.data?.meta?.total ?? reviewItems.length;

  const upcomingSchedules = scheduledList
    .filter((s) => s.date >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  // Status distribution for pie
  const statusDist = allExams.reduce<Record<string, number>>((acc, e) => {
    acc[e.status as string] = (acc[e.status as string] ?? 0) + 1;
    return acc;
  }, {});
  const statusPie = Object.entries(statusDist).map(([name, value]) => ({ name: name.replace(/_/g, " "), value }));

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Examination Coordinator"
        name="Exam Management"
        subtitle="Scheduling, marks, and validation"
        accentColor="from-purple-700"
        onRefresh={() => { void exams.refetch(); void schedules.refetch(); void reviewQueue.refetch(); }}
        isRefreshing={exams.isFetching}
        icon={<ClipboardList className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Total examinations" value={totalExams} icon={<ClipboardList className="h-5 w-5" />} color="violet" />
        <MetricCard title="Active / scheduled" value={activeExams.length} icon={<Calendar className="h-5 w-5" />} color="sky" />
        <MetricCard title="Marks pending review" value={pendingReviewCount} subtitle="Need approval" icon={<Award className="h-5 w-5" />} color={pendingReviewCount > 0 ? "amber" : "emerald"} />
        <MetricCard title="Completed" value={completedExams.length} icon={<CheckCircle className="h-5 w-5" />} color="emerald" />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Status pie */}
        <SectionCard title="Examination status distribution" className="xl:col-span-2">
          {statusPie.length === 0 ? (
            <EmptyList message="No examinations yet." />
          ) : (
            <PieChartComponent data={statusPie} height={220} innerRadius={50} outerRadius={90} />
          )}
        </SectionCard>

        {/* Active exams list */}
        <SectionCard title="Active & scheduled" action={<Link to="/exam-coordinator/examinations" className="text-sm font-medium text-purple-600 hover:underline dark:text-purple-400">All</Link>} className="xl:col-span-3">
          {activeExams.length === 0 ? (
            <EmptyList message="No active examinations." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeExams.slice(0, 6).map((exam) => (
                <li key={exam.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{exam.name}</p>
                    <p className="text-xs text-slate-500">
                      {(exam.type as string)?.replace(/_/g, " ")}
                      {exam.startDate && ` · ${new Date(exam.startDate).toLocaleDateString()} – ${new Date(exam.endDate ?? exam.startDate).toLocaleDateString()}`}
                    </p>
                  </div>
                  <StatusBadge status={examStatusVariant(exam.status as string)} label={(exam.status as string).replace(/_/g, " ")} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Upcoming schedules */}
        <SectionCard title="Upcoming exam sessions" action={<Link to="/exam-coordinator/schedules" className="text-sm font-medium text-purple-600 hover:underline dark:text-purple-400">All schedules</Link>}>
          {upcomingSchedules.length === 0 ? (
            <EmptyList message="No upcoming exam sessions." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingSchedules.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {(s as any).examination?.name ?? "Exam"} · {(s as any).subject?.name ?? "Subject"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {(s as any).classSubject?.class?.name}
                      {(s as any).room ? ` · Room ${(s as any).room}` : ""}
                      {" · "}{s.startTime}–{s.endTime}
                    </p>
                  </div>
                  <time className="shrink-0 text-xs font-medium text-purple-700 dark:text-purple-400" dateTime={s.date}>{new Date(s.date).toLocaleDateString()}</time>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Review queue */}
        <SectionCard title="Marks awaiting review" action={<Link to="/exam-coordinator/reviewer-queue" className="text-sm font-medium text-purple-600 hover:underline dark:text-purple-400">Review queue</Link>}>
          {reviewItems.length === 0 ? (
            <EmptyList message="No marks pending review." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {reviewItems.slice(0, 6).map((item: any) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {item.examination?.name ?? "Exam"} · {item.subject?.name ?? "Subject"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.teacher?.user?.firstName} {item.teacher?.user?.lastName}
                      {item.class?.name ? ` · ${item.class.name}` : ""}
                    </p>
                  </div>
                  <StatusBadge status="pending" label="Review" />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <QuickActionGrid
        actions={[
          { label: "Examinations", description: "Manage exams", href: "/exam-coordinator/examinations", icon: <ClipboardList className="h-5 w-5" />, color: "violet" },
          { label: "Marks entry", description: "Enter & submit", href: "/exam-coordinator/marks-entry", icon: <Edit className="h-5 w-5" />, color: "amber" },
          { label: "Exam attendance", description: "Record attendance", href: "/exam-coordinator/exam-attendance", icon: <Users className="h-5 w-5" />, color: "sky" },
          { label: "Validation", description: "Verify completion", href: "/exam-coordinator/validation", icon: <AlertTriangle className="h-5 w-5" />, color: "rose" },
        ]}
      />
    </div>
  );
}
