import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { usersApi, academicApi } from "@/services/api";
import { Plus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface EnrollmentRow {
  id: string;
  student: string;
  grade: string;
  section: string;
  academicYear: string;
  status: string;
}

export function RegistrarEnrollment() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const { data: studentsData, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-enrollment"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const { data: academicYearData } = useQuery({
    queryKey: ["current-academic-year", schoolId],
    queryFn: () => academicApi.getCurrentAcademicYear(schoolId),
    enabled: !!schoolId,
  });

  const columns: Column<EnrollmentRow>[] = [
    { key: "student", header: "Student", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "section", header: "Section", sortable: true },
    { key: "academicYear", header: "Academic Year", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "active" ? "active" : "inactive"}
          label={value}
        />
      ),
    },
  ];

  const rows: EnrollmentRow[] = (studentsData?.data ?? []).map((s: any) => ({
    id: s.id,
    student: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    grade: s.currentClass?.gradeLevel?.name ?? "—",
    section: s.currentClass?.section?.name ?? "—",
    academicYear: (academicYearData as any)?.name ?? "—",
    status: "active",
  }));

  if (isLoading) return <LoadingState message="Loading enrollments..." />;
  if (error) return <ErrorState message="Failed to load enrollments" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollment"
        description="Manage student class enrollments for the current academic year"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> New Enrollment
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No active enrollments"
          description="Enroll students in classes to see them here"
          illustration="users"
          action={{ label: "Enroll Students", onClick: () => {} }}
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search enrollments..."
          emptyMessage="No enrollments found"
        />
      )}
    </div>
  );
}
