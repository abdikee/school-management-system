import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface TeacherRow {
  id: string;
  name: string;
  department: string;
  assignedClasses: string;
  attendanceRate: string;
  marksSubmitted: string;
}

export function PrincipalStaffMonitoring() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["principal-staff-monitoring"],
    queryFn: () => usersApi.getTeachers({ take: 100 }),
  });

  const columns: Column<TeacherRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "department", header: "Department", sortable: true },
    { key: "assignedClasses", header: "Assigned Classes", sortable: true },
    { key: "attendanceRate", header: "Attendance Rate", align: "center" },
    { key: "marksSubmitted", header: "Marks Submitted", align: "center" },
  ];

  const rows: TeacherRow[] = (data?.data ?? []).map((t: any) => ({
    id: t.id,
    name: `${t.user?.firstName ?? ""} ${t.user?.lastName ?? ""}`.trim() || t.firstName + " " + t.lastName,
    department: t.department?.name ?? "—",
    assignedClasses: t.assignedClasses ?? "—",
    attendanceRate: "—",
    marksSubmitted: "—",
  }));

  if (isLoading) return <LoadingState message="Loading staff data..." />;
  if (error) return <ErrorState message="Failed to load staff data" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Monitoring"
        description="Track teacher attendance, assignments, and marks submission"
      />
      {rows.length === 0 ? (
        <EmptyState title="No staff found" description="Staff records will appear here" illustration="users" />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search staff..."
          emptyMessage="No staff records found"
        />
      )}
    </div>
  );
}
