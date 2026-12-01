import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { gradesApi } from "@/services/api";
import { Plus } from "lucide-react";

interface ExamRow {
  id: string;
  name: string;
  type: string;
  grade: string;
  date: string;
  status: string;
}

export function AcademicDirectorExaminations() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["academic-director-examinations"],
    queryFn: () => gradesApi.getAssessments({ take: 100 }),
  });

  const columns: Column<ExamRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "type", header: "Type", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "date", header: "Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "published" ? "published" : value === "draft" ? "draft" : "pending"}
          label={value}
        />
      ),
    },
  ];

  const rows: ExamRow[] = (data?.data ?? []).map((a: any) => ({
    id: a.id,
    name: a.name ?? a.title ?? "—",
    type: a.assessmentType?.name ?? a.type ?? "—",
    grade: a.classSubject?.class?.gradeLevel?.name ?? "—",
    date: a.scheduledAt ? new Date(a.scheduledAt).toLocaleDateString() : "—",
    status: a.isPublished ? "published" : "draft",
  }));

  if (isLoading) return <LoadingState message="Loading examinations..." />;
  if (error) return <ErrorState message="Failed to load examinations" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations"
        description="Overview of all scheduled and completed examinations"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> Create Examination
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No examinations found"
          description="Scheduled examinations will appear here"
          illustration="calendar"
          action={{ label: "Create Examination", onClick: () => {} }}
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search examinations..."
          emptyMessage="No examinations found"
        />
      )}
    </div>
  );
}
