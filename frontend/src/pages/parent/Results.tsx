import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { usersApi, gradesApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils";
import type { Student, Grade, Parent } from "@/types/api";

export function ParentResults() {
  const [selectedChildId, setSelectedChildId] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const { data: currentUser } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getProfile(),
  });

  const { data: parentData, isLoading: parentLoading, error: parentError, refetch: refetchParent } = useQuery({
    queryKey: ["parent-data", currentUser?.id],
    queryFn: async () => {
      if (!currentUser) return null;
      const parentsResponse = await usersApi.getParents({ search: "", take: 100 });
      const parent = parentsResponse.data.find((p: Parent) => p.userId === currentUser.id);
      return parent;
    },
    enabled: !!currentUser,
  });

  const children: Student[] = parentData?.students || parentData?.children || [];

  useEffect(() => {
    if (children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const selectedChild = children.find((c: Student) => c.id === selectedChildId);

  const {
    data: resultsData,
    isLoading: resultsLoading,
    error: resultsError,
    refetch: refetchResults,
  } = useQuery({
    queryKey: ["parent-results", selectedChildId, page, pageSize],
    queryFn: () =>
      gradesApi.getGrades({
        studentId: selectedChildId,
        skip: (page - 1) * pageSize,
        take: pageSize,
        isPublished: true,
      } as any),
    enabled: !!selectedChildId,
  });

  const {
    data: summaryData,
  } = useQuery({
    queryKey: ["parent-results-summary", selectedChildId],
    queryFn: () => gradesApi.getGradeSummary({ studentId: selectedChildId }),
    enabled: !!selectedChildId,
  });

  if (parentLoading) return <LoadingState message="Loading your children..." />;
  if (parentError) {
    return (
      <ErrorState
        message="Failed to load children."
        onRetry={refetchParent}
      />
    );
  }

  if (!selectedChild) {
    return (
      <>
        <PageHeader title="Academic Results" description="View published academic results for your children." />
        <EmptyState
          title="No children linked"
          description="Your account has no linked students. Contact the school administrator."
          illustration="users"
        />
      </>
    );
  }

  const columns: Column<Grade>[] = [
    {
      key: "subject",
      header: "Subject",
      accessor: (row) => row.assessment?.subject?.name ?? "—",
    },
    {
      key: "assessment",
      header: "Assessment",
      accessor: (row) => row.assessment?.title ?? row.assessment?.name ?? "—",
    },
    {
      key: "type",
      header: "Type",
      accessor: (row) =>
        row.assessment?.type?.name ? (
          <Badge variant="secondary">{row.assessment.type.name}</Badge>
        ) : (
          "—"
        ),
    },
    {
      key: "date",
      header: "Date",
      accessor: (row) =>
        row.assessment?.date ? formatDate(row.assessment.date) : "—",
    },
    {
      key: "marks",
      header: "Marks",
      accessor: (row) =>
        row.assessment?.maxScore != null
          ? `${row.score} / ${row.assessment.maxScore}`
          : String(row.score),
    },
    {
      key: "percentage",
      header: "Percentage",
      accessor: (row) =>
        row.percentage != null ? `${row.percentage.toFixed(1)}%` : "—",
    },
    {
      key: "grade",
      header: "Grade",
      accessor: (row) => row.letterGrade ?? "—",
    },
    {
      key: "status",
      header: "Status",
      accessor: (row) =>
        (row.percentage ?? 0) >= 50 ? (
          <Badge variant="default">Pass</Badge>
        ) : (
          <Badge variant="destructive">Fail</Badge>
        ),
    },
  ];

  const grades: Grade[] = resultsData?.data ?? [];
  const total: number = resultsData?.meta?.total ?? grades.length;

  const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();
  const className = selectedChild.class
    ? `${selectedChild.class.gradeLevel?.name ?? ""} – ${selectedChild.class.name}`
    : "";

  return (
    <>
      <PageHeader
        title="Academic Results"
        description={`Published results for ${childName}${className ? ` • ${className}` : ""}`}
        action={
          children.length > 1 ? (
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child: Student) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.user?.firstName} {child.user?.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />

      {/* Summary */}
      {summaryData && (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-sm text-gray-500">Overall Average</p>
                <p className="text-2xl font-bold text-gray-900">
                  {(summaryData as any)?.averagePercentage != null
                    ? `${((summaryData as any).averagePercentage).toFixed(1)}%`
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Assessments</p>
                <p className="text-2xl font-bold text-gray-900">
                  {(summaryData as any)?.totalAssessments ?? total}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Passed</p>
                <p className="text-2xl font-bold text-green-600">
                  {(summaryData as any)?.passedCount ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Failed</p>
                <p className="text-2xl font-bold text-red-600">
                  {(summaryData as any)?.failedCount ?? "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {resultsLoading ? (
        <LoadingState message="Loading results..." />
      ) : resultsError ? (
        <ErrorState message="Failed to load results." onRetry={refetchResults} />
      ) : grades.length === 0 ? (
        <EmptyState
          title="No published results"
          description="No published academic results found for this student."
          illustration="document"
        />
      ) : (
        <DataTable
          data={grades}
          columns={columns}
          keyExtractor={(row) => row.id}
          loading={resultsLoading}
          emptyMessage="No results found."
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: () => {},
          }}
        />
      )}
    </>
  );
}
