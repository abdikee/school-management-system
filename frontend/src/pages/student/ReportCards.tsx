import { useQuery } from "@tanstack/react-query";
import { reportsApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import type { AcademicYear } from "@/types/api";

export function StudentReportCards() {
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

  // Fetch the student's grade report (which covers all semesters)
  const {
    data: gradeReport,
    isLoading: reportLoading,
    isError: reportError,
    refetch: refetchReport,
  } = useQuery({
    queryKey: ["student-grade-report", studentId],
    queryFn: () => reportsApi.getStudentGradeReport(studentId!),
    enabled: !!studentId,
  });

  const isLoading = profileLoading || (!!studentId && reportLoading);
  const isError = profileError || reportError;

  if (isLoading) return <LoadingState message="Loading report cards..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load report cards. Please try again."
        onRetry={() => { refetchProfile(); refetchReport(); }}
      />
    );
  }

  // Build a list of semesters / terms available from the report
  const semesters: Array<{ label: string; academicYear?: string; term?: string }> =
    (gradeReport as any)?.semesters ??
    (gradeReport as any)?.terms ??
    [];

  async function handleDownload(semester: { label: string; academicYear?: string; term?: string }) {
    if (!studentId) return;
    try {
      const blob = await reportsApi.exportGrades({
        classId: profile?.student?.classId ?? (profile as any)?.data?.student?.classId ?? "",
        academicYearId: semester.academicYear,
        term: semester.term,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-card-${semester.label}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Unable to download report card. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Cards"
        description="Download your academic report cards by semester"
      />

      {semesters.length === 0 ? (
        // Fall back to showing a generic "current year" card if report exists
        gradeReport ? (
          <div className="space-y-4">
            <ReportCardEntry
              label="Current Academic Year"
              onDownload={() =>
                handleDownload({ label: "current", academicYear: undefined, term: undefined })
              }
            />
          </div>
        ) : (
          <EmptyState
            title="No report cards available"
            description="Report cards will appear here once your results are finalized and published."
            illustration="document"
          />
        )
      ) : (
        <div className="space-y-4">
          {semesters.map((sem) => (
            <ReportCardEntry
              key={sem.label}
              label={sem.label}
              onDownload={() => handleDownload(sem)}
            />
          ))}
        </div>
      )}

      {/* Informational note */}
      <Card className="border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800">
        <CardContent className="flex items-start gap-3 pt-4">
          <FileText className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-sm text-blue-800 dark:text-blue-200">
            Report cards are generated once your semester results are approved and published.
            If you believe a report card is missing, contact your registrar.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function ReportCardEntry({
  label,
  onDownload,
}: {
  label: string;
  onDownload: () => void;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-green-100 dark:bg-green-900/30 p-2.5">
            <FileText className="h-5 w-5 text-green-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900 dark:text-white">{label}</p>
            <Badge variant="secondary" className="mt-0.5">Published</Badge>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 self-start sm:self-auto"
          onClick={onDownload}
        >
          <Download className="h-4 w-4" />
          Download PDF
        </Button>
      </CardContent>
    </Card>
  );
}
