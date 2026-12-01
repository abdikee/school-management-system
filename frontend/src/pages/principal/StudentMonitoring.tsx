import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface StudentRow {
  id: string;
  name: string;
  grade: string;
  section: string;
  attendanceRate: string;
  avgGrade: string;
  feeStatus: string;
}

export function PrincipalStudentMonitoring() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["principal-student-monitoring"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const columns: Column<StudentRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "section", header: "Section", sortable: true },
    { key: "attendanceRate", header: "Attendance Rate", align: "center" },
    { key: "avgGrade", header: "Avg Grade", align: "center" },
    {
      key: "feeStatus",
      header: "Fee Status",
      align: "center",
      render: (value) => {
        const statusMap: Record<string, "paid" | "overdue" | "partial" | "pending"> = {
          paid: "paid",
          overdue: "overdue",
          partial: "partial",
          pending: "pending",
        };
        return <StatusBadge status={statusMap[value] ?? "pending"} label={value} />;
      },
    },
  ];

  const rows: StudentRow[] = (data?.data ?? []).map((s: any) => ({
    id: s.id,
    name: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    grade: s.currentClass?.gradeLevel?.name ?? "—",
    section: s.currentClass?.section?.name ?? "—",
    attendanceRate: "—",
    avgGrade: "—",
    feeStatus: "pending",
  }));

  if (isLoading) return <LoadingState message="Loading student data..." />;
  if (error) return <ErrorState message="Failed to load students" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Monitoring"
        description="Overview of all students — attendance, grades, and fee status"
      />
      {rows.length === 0 ? (
        <EmptyState title="No students found" description="Student records will appear here" illustration="users" />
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
