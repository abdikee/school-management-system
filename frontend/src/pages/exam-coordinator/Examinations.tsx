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
  grade: string;
  type: string;
  startDate: string;
  endDate: string;
  status: string;
}

export function ExamCoordinatorExaminations() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["exam-coordinator-examinations"],
    queryFn: () => gradesApi.getAssessments({ take: 100 }),
  });

  const columns: Column<ExamRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "grade", header: "Grade", sortable: true },
    { key: "type", header: "Type", sortable: true },
    { key: "startDate", header: "Start Date", sortable: true },
    { key: "endDate", header: "End Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "published" ? "published" : "draft"}
          label={value}
        />
      ),
    },
  ];

  const rows: ExamRow[] = (data?.data ?? []).map((a: any) => ({
    id: a.id,
    name: a.name ?? a.title ?? "—",
    grade: a.classSubject?.class?.gradeLevel?.name ?? "—",
    type: a.assessmentType?.name ?? a.type ?? "—",
    startDate: a.scheduledAt ? new Date(a.scheduledAt).toLocaleDateString() : "—",
    endDate: a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—",
    status: a.isPublished ? "published" : "draft",
  }));

  if (isLoading) return <LoadingState message="Loading examinations..." />;
  if (error) return <ErrorState message="Failed to load examinations" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations"
        description="Manage and schedule school examinations"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> Create Exam
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No examinations"
          description="Create an examination to get started"
          illustration="calendar"
          action={{ label: "Create Exam", onClick: () => {} }}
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
