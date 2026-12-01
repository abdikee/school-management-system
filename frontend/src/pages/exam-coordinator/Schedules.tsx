import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { gradesApi } from "@/services/api";

interface ScheduleRow {
  id: string;
  subject: string;
  grade: string;
  section: string;
  date: string;
  time: string;
  room: string;
  invigilator: string;
}

export function ExamCoordinatorSchedules() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["exam-coordinator-schedules"],
    queryFn: () => gradesApi.getAssessments({ take: 100 }),
  });

  const columns: Column<ScheduleRow>[] = [
    { key: "subject", header: "Subject", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "section", header: "Section", sortable: true },
    { key: "date", header: "Date", sortable: true },
    { key: "time", header: "Time" },
    { key: "room", header: "Room" },
    { key: "invigilator", header: "Invigilator", sortable: true },
  ];

  const rows: ScheduleRow[] = (data?.data ?? []).map((a: any) => ({
    id: a.id,
    subject: a.classSubject?.subject?.name ?? "—",
    grade: a.classSubject?.class?.gradeLevel?.name ?? "—",
    section: a.classSubject?.class?.section?.name ?? "—",
    date: a.scheduledAt ? new Date(a.scheduledAt).toLocaleDateString() : "—",
    time: a.scheduledAt ? new Date(a.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—",
    room: a.room ?? "—",
    invigilator: a.teacher
      ? `${a.teacher.user?.firstName ?? ""} ${a.teacher.user?.lastName ?? ""}`.trim()
      : "—",
  }));

  if (isLoading) return <LoadingState message="Loading exam schedules..." />;
  if (error) return <ErrorState message="Failed to load exam schedules" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Schedules"
        description="View and manage examination timetable entries"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No exam schedules"
          description="Schedule entries will appear here once examinations are created"
          illustration="calendar"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search schedules..."
          emptyMessage="No schedules found"
        />
      )}
    </div>
  );
}
