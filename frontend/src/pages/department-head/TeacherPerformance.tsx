import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface PerformanceRow {
  id: string;
  teacher: string;
  marksOnTime: string;
  attendanceRate: string;
  studentAvgGrade: string;
}

export function DepartmentHeadTeacherPerformance() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dept-head-teacher-performance"],
    queryFn: () => usersApi.getTeachers({ take: 100 }),
  });

  const columns: Column<PerformanceRow>[] = [
    { key: "teacher", header: "Teacher", sortable: true },
    { key: "marksOnTime", header: "Marks Submitted On Time", align: "center" },
    { key: "attendanceRate", header: "Attendance Rate", align: "center" },
    { key: "studentAvgGrade", header: "Student Avg Grade", align: "center" },
  ];

  const rows: PerformanceRow[] = (data?.data ?? []).map((t: any) => ({
    id: t.id,
    teacher: `${t.user?.firstName ?? t.firstName ?? ""} ${t.user?.lastName ?? t.lastName ?? ""}`.trim(),
    marksOnTime: "—",
    attendanceRate: "—",
    studentAvgGrade: "—",
  }));

  if (isLoading) return <LoadingState message="Loading teacher performance..." />;
  if (error) return <ErrorState message="Failed to load teacher performance" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Performance"
        description="Department teacher performance metrics"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No performance data"
          description="Teacher performance metrics will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search teachers..."
          emptyMessage="No data found"
        />
      )}
    </div>
  );
}
