import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { academicApi } from "@/services/api";

interface MarksStatusRow {
  id: string;
  teacher: string;
  subject: string;
  className: string;
  submitted: number;
  pending: number;
  status: string;
}

export function ExamCoordinatorMarksStatus() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["exam-coordinator-marks-status"],
    queryFn: () => academicApi.getTeacherAssignments({ take: 100 }),
  });

  const columns: Column<MarksStatusRow>[] = [
    { key: "teacher", header: "Teacher", sortable: true },
    { key: "subject", header: "Subject", sortable: true },
    { key: "className", header: "Class", sortable: true },
    { key: "submitted", header: "Submitted", align: "center" },
    { key: "pending", header: "Pending", align: "center" },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "complete" ? "approved" : value === "partial" ? "partial" : "pending"}
          label={value}
        />
      ),
    },
  ];

  const rows: MarksStatusRow[] = (data?.data ?? []).map((ta: any) => ({
    id: ta.id,
    teacher: ta.teacher
      ? `${ta.teacher.user?.firstName ?? ""} ${ta.teacher.user?.lastName ?? ""}`.trim()
      : "—",
    subject: ta.subject?.name ?? ta.classSubject?.subject?.name ?? "—",
    className: ta.class?.name ?? ta.classSubject?.class?.name ?? "—",
    submitted: 0,
    pending: 0,
    status: "pending",
  }));

  if (isLoading) return <LoadingState message="Loading marks status..." />;
  if (error) return <ErrorState message="Failed to load marks status" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Submission Status"
        description="Track which teachers have submitted marks per subject and class"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No assignment data"
          description="Teacher mark submission status will appear here"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search..."
          emptyMessage="No data found"
        />
      )}
    </div>
  );
}
