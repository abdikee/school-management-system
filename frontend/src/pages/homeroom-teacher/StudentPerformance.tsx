import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface PerformanceRow {
  id: string;
  name: string;
  attendanceRate: string;
  avgGrade: string;
  assignmentsSubmitted: string;
  overallStatus: string;
}

export function HomeroomStudentPerformance() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["homeroom-student-performance"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const columns: Column<PerformanceRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "attendanceRate", header: "Attendance Rate", align: "center" },
    { key: "avgGrade", header: "Avg Grade", align: "center" },
    { key: "assignmentsSubmitted", header: "Assignments", align: "center" },
    {
      key: "overallStatus",
      header: "Overall Status",
      render: (value) => (
        <StatusBadge
          status={value === "good" ? "active" : value === "at-risk" ? "warning" : "error"}
          label={value}
        />
      ),
    },
  ];

  const rows: PerformanceRow[] = (data?.data ?? []).map((s: any) => ({
    id: s.id,
    name: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    attendanceRate: "—",
    avgGrade: "—",
    assignmentsSubmitted: "—",
    overallStatus: "good",
  }));

  if (isLoading) return <LoadingState message="Loading student performance..." />;
  if (error) return <ErrorState message="Failed to load student performance" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Performance"
        description="Academic performance overview for students in your homeroom"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No students found"
          description="Student performance data will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search students..."
          emptyMessage="No students found"
        />
      )}
    </div>
  );
}
