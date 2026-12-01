import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { reportsApi } from "@/services/api";

interface SubjectResultRow {
  id: string;
  subject: string;
  classAverage: string;
  highest: string;
  lowest: string;
  passRate: string;
}

export function DepartmentHeadSubjectResults() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dept-head-subject-results"],
    queryFn: () => reportsApi.getGradeSummary(),
  });

  const columns: Column<SubjectResultRow>[] = [
    { key: "subject", header: "Subject", sortable: true },
    { key: "classAverage", header: "Class Average", align: "center", sortable: true },
    { key: "highest", header: "Highest", align: "center" },
    { key: "lowest", header: "Lowest", align: "center" },
    { key: "passRate", header: "Pass Rate", align: "center" },
  ];

  const rows: SubjectResultRow[] = ((data as any)?.bySubject ?? []).map((s: any, i: number) => ({
    id: s.subjectId ?? String(i),
    subject: s.subjectName ?? "—",
    classAverage: s.average != null ? String(s.average.toFixed(1)) : "—",
    highest: s.highest != null ? String(s.highest) : "—",
    lowest: s.lowest != null ? String(s.lowest) : "—",
    passRate: s.passRate != null ? `${s.passRate.toFixed(1)}%` : "—",
  }));

  if (isLoading) return <LoadingState message="Loading subject results..." />;
  if (error) return <ErrorState message="Failed to load subject results" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subject Results"
        description="Performance summary by subject for this department"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No results available"
          description="Subject result summaries will appear here after assessments are graded"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No subject results found"
        />
      )}
    </div>
  );
}
