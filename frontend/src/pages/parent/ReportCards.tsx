import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { usersApi, reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, FileText } from "lucide-react";
import type { Student, Parent } from "@/types/api";

export function ParentReportCards() {
  const [selectedChildId, setSelectedChildId] = useState("");

  const { data: currentUser } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getProfile(),
  });

  const { data: parentData, isLoading: parentLoading, error: parentError, refetch: refetchParent } = useQuery({
    queryKey: ["parent-data", currentUser?.id],
    queryFn: async () => {
      if (!currentUser) return null;
      const res = await usersApi.getParents({ search: "", take: 100 });
      const parent = res.data.find((p: Parent) => p.userId === currentUser.id);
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

  // Fetch grade report to build report card entries
  const {
    data: gradeReport,
    isLoading: reportLoading,
    error: reportError,
    refetch: refetchReport,
  } = useQuery({
    queryKey: ["parent-report-card", selectedChildId],
    queryFn: () => reportsApi.getStudentGradeReport(selectedChildId),
    enabled: !!selectedChildId,
  });

  if (parentLoading) return <LoadingState message="Loading your children..." />;
  if (parentError) {
    return (
      <ErrorState message="Failed to load children." onRetry={refetchParent} />
    );
  }

  if (!selectedChild) {
    return (
      <>
        <PageHeader title="Report Cards" description="Download report cards for your children." />
        <EmptyState
          title="No children linked"
          description="Your account has no linked students. Contact the school administrator."
          illustration="users"
        />
      </>
    );
  }

  const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();

  // Build a list of semesters / terms from the report data
  const semesterSummaries = (gradeReport as any)?.semesterSummaries
    ?? (gradeReport as any)?.terms
    ?? (gradeReport as any)?.semesters
    ?? [];

  const academicYear = (gradeReport as any)?.academicYear
    ?? selectedChild.class?.academicYear;

  return (
    <>
      <PageHeader
        title="Report Cards"
        description={`Academic report cards for ${childName}`}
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

      {reportLoading ? (
        <LoadingState message="Loading report cards..." />
      ) : reportError ? (
        <ErrorState message="Failed to load report cards." onRetry={refetchReport} />
      ) : semesterSummaries.length === 0 ? (
        <EmptyState
          title="No report cards available"
          description="Report cards will appear here once results are published for completed semesters."
          illustration="document"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {semesterSummaries.map((semester: any, idx: number) => {
            const semesterLabel = semester.semesterName ?? semester.name ?? `Semester ${idx + 1}`;
            const year = semester.year ?? academicYear?.name ?? "";
            const average = semester.averagePercentage ?? semester.average;
            const isPublished = semester.isPublished ?? true;

            return (
              <Card key={semester.semesterId ?? semester.id ?? idx}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <FileText className="h-4 w-4 text-green-600" />
                    {semesterLabel}
                  </CardTitle>
                  {isPublished ? (
                    <Badge variant="default">Published</Badge>
                  ) : (
                    <Badge variant="secondary">Draft</Badge>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-500 mb-1">
                    Academic Year: <span className="font-medium text-gray-700">{year || "—"}</span>
                  </p>
                  {average != null && (
                    <p className="text-sm text-gray-500 mb-3">
                      Overall Average:{" "}
                      <span className="font-medium text-gray-700">{average.toFixed(1)}%</span>
                    </p>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    disabled={!isPublished}
                    onClick={() => {
                      // Report cards are not yet downloadable via a dedicated endpoint.
                      // This button is intentionally disabled until the backend exposes a PDF export.
                    }}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {isPublished ? "Download PDF" : "Not yet available"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
