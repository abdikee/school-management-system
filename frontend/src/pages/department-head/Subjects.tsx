import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";

interface SubjectRow {
  id: string;
  name: string;
  gradeLevels: string;
  teachersAssigned: number;
  weeklyHours: number;
}

export function DepartmentHeadSubjects() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const { data: gradeLevelsData, isLoading: glLoading } = useQuery({
    queryKey: ["dept-grade-levels", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const gradeLevelId = (gradeLevelsData?.data?.[0] as any)?.id ?? "";

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dept-head-subjects", gradeLevelId],
    queryFn: () => academicApi.getSubjects(gradeLevelId),
    enabled: !!gradeLevelId,
  });

  const columns: Column<SubjectRow>[] = [
    { key: "name", header: "Subject Name", sortable: true },
    { key: "gradeLevels", header: "Grade Levels" },
    { key: "teachersAssigned", header: "Teachers Assigned", align: "center" },
    { key: "weeklyHours", header: "Weekly Hours", align: "center" },
  ];

  const rows: SubjectRow[] = (data?.data ?? []).map((s: any) => ({
    id: s.id,
    name: s.name ?? "—",
    gradeLevels: s.gradeLevel?.name ?? "—",
    teachersAssigned: s._count?.classSubjects ?? 0,
    weeklyHours: s.weeklyHours ?? 0,
  }));

  if (isLoading || glLoading) return <LoadingState message="Loading subjects..." />;
  if (error) return <ErrorState message="Failed to load subjects" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Subjects"
        description="Subjects managed by this department"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No subjects found"
          description="Department subjects will appear here"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search subjects..."
          emptyMessage="No subjects found"
        />
      )}
    </div>
  );
}
