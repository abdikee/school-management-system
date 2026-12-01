import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface PromotionRow {
  id: string;
  name: string;
  grade: string;
  annualAverage: string;
  attendance: string;
  decision: string;
}

export function AcademicDirectorPromotionPreparation() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["academic-director-promotion-prep"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const columns: Column<PromotionRow>[] = [
    { key: "name", header: "Student Name", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "annualAverage", header: "Annual Average", align: "center" },
    { key: "attendance", header: "Attendance %", align: "center" },
    {
      key: "decision",
      header: "Recommended Decision",
      render: (value) => (
        <StatusBadge
          status={
            value === "Promote"
              ? "approved"
              : value === "Repeat"
              ? "rejected"
              : "warning"
          }
          label={value}
        />
      ),
    },
  ];

  const rows: PromotionRow[] = (data?.data ?? []).map((s: any) => ({
    id: s.id,
    name: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    grade: s.currentClass?.gradeLevel?.name ?? "—",
    annualAverage: "—",
    attendance: "—",
    decision: "Review",
  }));

  if (isLoading) return <LoadingState message="Loading promotion data..." />;
  if (error) return <ErrorState message="Failed to load promotion preparation data" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotion Preparation"
        description="Student promotion recommendations based on annual performance"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No students found"
          description="Promotion preparation data will appear here at the end of the academic year"
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search students..."
          emptyMessage="No promotion data available"
        />
      )}
    </div>
  );
}
