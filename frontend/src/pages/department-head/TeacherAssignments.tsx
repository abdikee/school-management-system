import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { academicApi } from "@/services/api";

interface AssignmentRow {
  id: string;
  teacher: string;
  subject: string;
  classes: string;
  hoursPerWeek: number;
}

export function DepartmentHeadTeacherAssignments() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dept-head-teacher-assignments"],
    queryFn: () => academicApi.getTeacherAssignments({ take: 100 }),
  });

  const columns: Column<AssignmentRow>[] = [
    { key: "teacher", header: "Teacher", sortable: true },
    { key: "subject", header: "Subject", sortable: true },
    { key: "classes", header: "Classes" },
    { key: "hoursPerWeek", header: "Hours/Week", align: "center" },
  ];

  const rows: AssignmentRow[] = (data?.data ?? []).map((ta: any) => ({
    id: ta.id,
    teacher: ta.teacher
      ? `${ta.teacher.user?.firstName ?? ""} ${ta.teacher.user?.lastName ?? ""}`.trim()
      : "—",
    subject: ta.subject?.name ?? ta.classSubject?.subject?.name ?? "—",
    classes: ta.class?.name ?? ta.classSubject?.class?.name ?? "—",
    hoursPerWeek: ta.hoursPerWeek ?? ta.subject?.weeklyHours ?? 0,
  }));

  if (isLoading) return <LoadingState message="Loading assignments..." />;
  if (error) return <ErrorState message="Failed to load teacher assignments" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Assignments"
        description="Subject assignments for teachers in this department"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description="Teacher subject assignments will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search assignments..."
          emptyMessage="No assignments found"
        />
      )}
    </div>
  );
}
