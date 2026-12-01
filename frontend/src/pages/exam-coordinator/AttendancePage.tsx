import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { attendanceApi } from "@/services/api";

interface ExamAttendanceRow {
  id: string;
  student: string;
  subject: string;
  examDate: string;
  status: string;
}

export function ExamCoordinatorAttendancePage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["exam-coordinator-attendance"],
    queryFn: () => attendanceApi.getAttendances({ take: 100 }),
  });

  const columns: Column<ExamAttendanceRow>[] = [
    { key: "student", header: "Student", sortable: true },
    { key: "subject", header: "Subject", sortable: true },
    { key: "examDate", header: "Exam Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "PRESENT" ? "active" : "error"}
          label={value}
        />
      ),
    },
  ];

  const records = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? data : [];

  const rows: ExamAttendanceRow[] = records.map((r: any) => ({
    id: r.id,
    student: r.student
      ? `${r.student.user?.firstName ?? ""} ${r.student.user?.lastName ?? ""}`.trim()
      : "—",
    subject: r.session?.classSubject?.subject?.name ?? r.subject?.name ?? "—",
    examDate: r.date ? new Date(r.date).toLocaleDateString() : "—",
    status: r.status ?? "—",
  }));

  if (isLoading) return <LoadingState message="Loading exam attendance..." />;
  if (error) return <ErrorState message="Failed to load exam attendance" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Attendance"
        description="Track student attendance during examinations"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="Exam attendance records will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search attendance..."
          emptyMessage="No attendance records found"
        />
      )}
    </div>
  );
}
