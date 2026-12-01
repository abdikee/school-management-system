import { useQuery } from "@tanstack/react-query";
import { gradesApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Grade } from "@/types/api";

const columns: Column<Grade>[] = [
  {
    key: "subject",
    header: "Subject",
    accessor: (row) => row.assessment?.subject?.name ?? "—",
    sortable: true,
  },
  {
    key: "assessment",
    header: "Assessment",
    accessor: (row) => row.assessment?.title ?? row.assessment?.name ?? "—",
  },
  {
    key: "score",
    header: "Score",
    align: "center",
    sortable: true,
    accessor: (row) => {
      const max = row.assessment?.maxScore;
      return max ? `${row.score} / ${max}` : String(row.score);
    },
  },
  {
    key: "percentage",
    header: "Percentage",
    align: "center",
    accessor: (row) => {
      if (row.percentage !== undefined) return `${row.percentage}%`;
      const max = row.assessment?.maxScore;
      if (max && max > 0) return `${Math.round((row.score / max) * 100)}%`;
      return "—";
    },
  },
  {
    key: "letterGrade",
    header: "Grade",
    align: "center",
    accessor: (row) => {
      const letter = row.letterGrade;
      if (!letter) return "—";
      return <Badge variant="outline">{letter}</Badge>;
    },
  },
  {
    key: "isPublished",
    header: "Status",
    accessor: (row) =>
      row.isPublished ? (
        <Badge variant="default">Published</Badge>
      ) : (
        <Badge variant="secondary">Pending</Badge>
      ),
  },
  {
    key: "feedback",
    header: "Feedback",
    accessor: (row) => row.feedback ?? "—",
  },
];

export function StudentResults() {
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });

  const studentId = profile?.student?.id ?? (profile as any)?.data?.student?.id;

  const {
    data: gradesData,
    isLoading: gradesLoading,
    isError: gradesError,
    refetch: refetchGrades,
  } = useQuery({
    queryKey: ["student-results", studentId],
    queryFn: () =>
      gradesApi.getGrades({ studentId, take: 200 }),
    enabled: !!studentId,
  });

  const isLoading = profileLoading || (!!studentId && gradesLoading);
  const isError = profileError || gradesError;

  if (isLoading) return <LoadingState message="Loading results..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load your results. Please try again."
        onRetry={() => { refetchProfile(); refetchGrades(); }}
      />
    );
  }

  const grades: Grade[] = gradesData?.data ?? [];
  const published = grades.filter((g) => g.isPublished);

  // Compute overall average across published grades
  let overallAvg: string | null = null;
  if (published.length > 0) {
    const pcts = published.map((g) => {
      if (g.percentage !== undefined) return g.percentage;
      const max = g.assessment?.maxScore;
      if (max && max > 0) return (g.score / max) * 100;
      return null;
    }).filter((p): p is number => p !== null);
    if (pcts.length > 0) {
      overallAvg = `${Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length)}%`;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results"
        description="Your published academic results"
      />

      {overallAvg && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-gray-500">Overall Average</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-4xl font-bold text-green-600">{overallAvg}</p>
            <p className="text-sm text-gray-500 mt-1">
              Based on {published.length} published result{published.length !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      )}

      {grades.length === 0 ? (
        <EmptyState
          title="No results available"
          description="Your results will appear here once teachers publish them."
          illustration="document"
        />
      ) : (
        <DataTable<Grade>
          data={grades}
          columns={columns}
          keyExtractor={(g) => g.id}
          searchable
          searchPlaceholder="Search by subject or assessment..."
          emptyMessage="No matching results"
        />
      )}
    </div>
  );
}
