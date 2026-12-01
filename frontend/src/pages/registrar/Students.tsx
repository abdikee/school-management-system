import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";
import { Eye } from "lucide-react";

interface StudentRow {
  id: string;
  studentId: string;
  name: string;
  grade: string;
  section: string;
  enrollmentDate: string;
  status: string;
}

export function RegistrarStudents() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-students"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const columns: Column<StudentRow>[] = [
    { key: "studentId", header: "Student ID", sortable: true },
    { key: "name", header: "Name", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "section", header: "Section", sortable: true },
    { key: "enrollmentDate", header: "Enrollment Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "ACTIVE" ? "active" : "inactive"}
          label={value}
        />
      ),
    },
  ];

  const rows: StudentRow[] = (data?.data ?? []).map((s: any) => ({
    id: s.id,
    studentId: s.studentId ?? s.id.slice(0, 8).toUpperCase(),
    name: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    grade: s.currentClass?.gradeLevel?.name ?? "—",
    section: s.currentClass?.section?.name ?? "—",
    enrollmentDate: s.enrollments?.[0]?.enrolledAt
      ? new Date(s.enrollments[0].enrolledAt).toLocaleDateString()
      : s.createdAt
      ? new Date(s.createdAt).toLocaleDateString()
      : "—",
    status: s.user?.status ?? "ACTIVE",
  }));

  if (isLoading) return <LoadingState message="Loading students..." />;
  if (error) return <ErrorState message="Failed to load students" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrolled Students"
        description="All currently enrolled students"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No students enrolled"
          description="Enrolled students will appear here"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search students..."
          emptyMessage="No students found"
          actions={(row) => (
            <Button size="sm" variant="ghost" title="View details">
              <Eye className="h-4 w-4" />
            </Button>
          )}
        />
      )}
    </div>
  );
}
