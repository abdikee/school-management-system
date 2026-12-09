import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { resultsApi, academicApi, usersApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { SemesterResultRecord, AnnualResultRecord, GradeLevel, Semester, Class, AcademicYear } from "@/types/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Calculator, CheckCircle, XCircle, Eye, Download } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface ResultRow {
  id: string;
  studentName: string;
  className: string;
  gradeLevel: string;
  semester: string;
  overallScore: string;
  overallGrade: string;
  status: string;
  calculatedAt: string;
  calculatedBy: string;
}

type ConfirmAction = { type: "approve" | "reject" | "publish"; id: string; isAnnual?: boolean } | null;

export function AcademicDirectorResultsCalculation() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("");
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");
  const [selectedGradeLevelId, setSelectedGradeLevelId] = useState<string>("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"semester" | "annual">("semester");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Fetch academic years, semesters, grade levels, classes
  const { data: academicYears } = useQuery({
    queryKey: ["academic-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const { data: semesters } = useQuery({
    queryKey: ["semesters", selectedAcademicYearId],
    queryFn: () => academicApi.getSemesters(selectedAcademicYearId),
    enabled: !!selectedAcademicYearId,
  });

  const { data: gradeLevels } = useQuery({
    queryKey: ["grade-levels", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const { data: classes } = useQuery({
    queryKey: ["classes", selectedGradeLevelId, selectedAcademicYearId],
    queryFn: () => academicApi.getClasses({ gradeLevelId: selectedGradeLevelId, academicYearId: selectedAcademicYearId, take: 100 }),
    enabled: !!selectedGradeLevelId && !!selectedAcademicYearId,
  });

  // Fetch results based on view mode
  const { data: semesterResults, isLoading: semesterLoading, refetch: refetchSemester } = useQuery({
    queryKey: ["semester-results", selectedAcademicYearId, selectedSemesterId, selectedClassId, statusFilter],
    queryFn: () => resultsApi.getSemesterResults({
      academicYearId: selectedAcademicYearId,
      semesterId: selectedSemesterId,
      classId: selectedClassId,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      page: 1,
      limit: 100,
    }),
    enabled: viewMode === "semester" && !!selectedAcademicYearId && !!selectedSemesterId,
  });

  const { data: annualResults, isLoading: annualLoading, refetch: refetchAnnual } = useQuery({
    queryKey: ["annual-results", selectedAcademicYearId, selectedClassId, statusFilter],
    queryFn: () => resultsApi.getAnnualResults({
      academicYearId: selectedAcademicYearId,
      classId: selectedClassId,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      page: 1,
      limit: 100,
    }),
    enabled: viewMode === "annual" && !!selectedAcademicYearId,
  });

  // Calculate semester result mutation
  const calculateSemesterMutation = useMutation({
    mutationFn: (dto: { studentId: string; academicYearId: string; semesterId: string; gradeLevelId: string; classId: string; gradingPolicyVersionId: string }) =>
      resultsApi.calculateSemesterResult(dto),
    onSuccess: () => {
      toast.success("Semester result calculated successfully");
      refetchSemester();
    },
    onError: () => toast.error("Failed to calculate semester result"),
  });

  // Calculate annual result mutation
  const calculateAnnualMutation = useMutation({
    mutationFn: (dto: { studentId: string; academicYearId: string; gradeLevelId: string; classId?: string; streamId?: string; gradingPolicyVersionId: string; promotionPolicyVersionId?: string }) =>
      resultsApi.calculateAnnualResult(dto),
    onSuccess: () => {
      toast.success("Annual result calculated successfully");
      refetchAnnual();
    },
    onError: () => toast.error("Failed to calculate annual result"),
  });

  // Approve semester result
  const approveSemesterMutation = useMutation({
    mutationFn: (id: string) => resultsApi.approveSemesterResult(id),
    onSuccess: () => {
      toast.success("Results approved");
      queryClient.invalidateQueries({ queryKey: ["semester-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve results"),
  });

  // Approve annual result
  const approveAnnualMutation = useMutation({
    mutationFn: (id: string) => resultsApi.approveAnnualResult(id),
    onSuccess: () => {
      toast.success("Annual results approved");
      queryClient.invalidateQueries({ queryKey: ["annual-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve annual results"),
  });

  // Review semester result (reject)
  const reviewSemesterMutation = useMutation({
    mutationFn: (id: string) => resultsApi.reviewSemesterResult(id, "REJECT"),
    onSuccess: () => {
      toast.success("Results rejected");
      queryClient.invalidateQueries({ queryKey: ["semester-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject results"),
  });

  // Review annual result (reject)
  const reviewAnnualMutation = useMutation({
    mutationFn: (id: string) => resultsApi.reviewAnnualResult(id, "REJECT"),
    onSuccess: () => {
      toast.success("Annual results rejected");
      queryClient.invalidateQueries({ queryKey: ["annual-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject annual results"),
  });

  // Publish semester result
  const publishSemesterMutation = useMutation({
    mutationFn: (id: string) => resultsApi.publishSemesterResult(id),
    onSuccess: () => {
      toast.success("Results published");
      queryClient.invalidateQueries({ queryKey: ["semester-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to publish results"),
  });

  // Publish annual result
  const publishAnnualMutation = useMutation({
    mutationFn: (id: string) => resultsApi.publishAnnualResult(id),
    onSuccess: () => {
      toast.success("Annual results published");
      queryClient.invalidateQueries({ queryKey: ["annual-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to publish annual results"),
  });

  const isLoading = viewMode === "semester" ? semesterLoading : annualLoading;
  const results = viewMode === "semester" ? semesterResults : annualResults;

  const rows: ResultRow[] = (results?.data ?? []).map((result: SemesterResultRecord | AnnualResultRecord) => {
    const semesterResult = result as SemesterResultRecord;
    const annualResult = result as AnnualResultRecord;
    return {
      id: result.id,
      studentName: "—", // Student name not directly available in result record
      className: semesterResult.class?.name ?? "—",
      gradeLevel: semesterResult.gradeLevel?.name ?? "—",
      semester: viewMode === "semester" ? semesterResult.semester?.name ?? "—" : "Annual",
      overallScore: result.overallScore != null ? `${result.overallScore}%` : "—",
      overallGrade: result.overallGrade ?? "—",
      status: result.status,
      calculatedAt: semesterResult.calculatedAt ? formatDate(semesterResult.calculatedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
      calculatedBy: semesterResult.calculatedBy ? `${semesterResult.calculatedBy.firstName} ${semesterResult.calculatedBy.lastName}` : "—",
    };
  });

  const columns: Column<ResultRow>[] = [
    { key: "studentName", header: "Student", sortable: true },
    { key: "className", header: "Class", sortable: true },
    { key: "gradeLevel", header: "Grade", sortable: true },
    { key: viewMode === "semester" ? "semester" : "gradeLevel", header: viewMode === "semester" ? "Semester" : "Grade", sortable: true },
    { key: "overallScore", header: "Overall Score", align: "center", sortable: true },
    { key: "overallGrade", header: "Grade", align: "center", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <Badge
          variant={
            value === "PUBLISHED" ? "default"
            : value === "APPROVED" ? "success"
            : value === "CALCULATED" ? "secondary"
            : value === "UNDER_REVIEW" ? "warning"
            : value === "REJECTED" ? "destructive"
            : "outline"
          }
        >
          {value}
        </Badge>
      ),
    },
    { key: "calculatedAt", header: "Calculated At", sortable: true },
    { key: "calculatedBy", header: "Calculated By", sortable: true },
  ];

  const handleCalculateForClass = async () => {
    if (!selectedAcademicYearId || !selectedGradeLevelId || !selectedClassId) {
      toast.error("Please select academic year, grade level, and class");
      return;
    }

    // Get grading policy version for the selected academic year
    try {
      const gradingPolicies = await academicApi.getGradingPolicies(selectedAcademicYearId);
      const gradingPolicyVersion = gradingPolicies?.[0];

      if (!gradingPolicyVersion) {
        toast.error("No grading policy found for this academic year");
        return;
      }

      if (viewMode === "semester") {
        if (!selectedSemesterId) {
          toast.error("Please select a semester");
          return;
        }
        // For semester, we'd need to calculate for each student in the class
        // This is a placeholder - in reality you'd bulk calculate
        toast.info("Bulk semester calculation would be implemented here");
      } else {
        // For annual, we'd need to calculate for each student in the class
        toast.info("Bulk annual calculation would be implemented here");
      }
    } catch {
      toast.error("Failed to fetch grading policy");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={viewMode === "semester" ? "Semester Results" : "Annual Results"}
        description={viewMode === "semester"
          ? "Calculate, review, approve, and publish semester results"
          : "Calculate, review, approve, and publish annual results"}
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Academic Year</label>
              <Select value={selectedAcademicYearId} onValueChange={setSelectedAcademicYearId}>
                <SelectTrigger><SelectValue placeholder="Select academic year" /></SelectTrigger>
                <SelectContent>
                  {academicYears?.data?.map((y: AcademicYear) => (
                    <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(viewMode === "semester" || !selectedAcademicYearId) && (
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
                <Select value={selectedSemesterId} onValueChange={setSelectedSemesterId} disabled={!selectedAcademicYearId}>
                  <SelectTrigger><SelectValue placeholder="Select semester" /></SelectTrigger>
                  <SelectContent>
                    {semesters?.map((s: Semester) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Grade Level</label>
              <Select value={selectedGradeLevelId} onValueChange={setSelectedGradeLevelId} disabled={!selectedAcademicYearId}>
                <SelectTrigger><SelectValue placeholder="Select grade level" /></SelectTrigger>
                <SelectContent>
                  {gradeLevels?.data?.map((g: GradeLevel) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId} disabled={!selectedGradeLevelId || !selectedAcademicYearId}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes?.data?.map((c: Class) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="CALCULATED">Calculated</SelectItem>
                  <SelectItem value="UNDER_REVIEW">Under Review</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setViewMode("semester")}
                className={viewMode === "semester" ? "bg-green-50 border-green-200 text-green-700" : ""}
              >
                <Calculator className="h-4 w-4 mr-1" /> Semester
              </Button>
              <Button
                variant="outline"
                onClick={() => setViewMode("annual")}
                className={viewMode === "annual" ? "bg-blue-50 border-blue-200 text-blue-700" : ""}
              >
                <Calculator className="h-4 w-4 mr-1" /> Annual
              </Button>
              <Button onClick={handleCalculateForClass} disabled={!selectedAcademicYearId || !selectedGradeLevelId || !selectedClassId}>
                <Plus className="h-4 w-4 mr-1" /> Calculate for Class
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      {isLoading ? (
        <LoadingState message="Loading results..." />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No results found"
          description={selectedAcademicYearId
            ? "Calculate results for the selected class or adjust filters"
            : "Select an academic year to view results"}
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search by student name..."
          emptyMessage="No matching results"
          actions={(row) => (
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => {
                // View result details
              }}>
                <Eye className="h-4 w-4" />
              </Button>
              {row.status === "CALCULATED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-green-600 border-green-200 hover:bg-green-50"
                  onClick={() => setConfirmAction({ type: "approve", id: row.id, isAnnual: viewMode === "annual" })}
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1" /> Approve
                </Button>
              )}
              {row.status === "CALCULATED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => setConfirmAction({ type: "reject", id: row.id, isAnnual: viewMode === "annual" })}
                >
                  <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                </Button>
              )}
              {row.status === "APPROVED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  onClick={() => setConfirmAction({ type: "publish", id: row.id, isAnnual: viewMode === "annual" })}
                >
                  <Download className="h-3.5 w-3.5 mr-1" /> Publish
                </Button>
              )}
            </div>
          )}
        />
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={
          confirmAction?.type === "approve" ? "Approve Results"
          : confirmAction?.type === "reject" ? "Reject Results"
          : "Publish Results"
        }
        description={
          confirmAction?.type === "approve"
            ? "Approve these results? They will move to approved status."
            : confirmAction?.type === "reject"
            ? "Reject these results? The teacher will need to recalculate."
            : "Publish these results? Students and parents will be able to view them."
        }
        confirmLabel={
          confirmAction?.type === "approve" ? "Approve"
          : confirmAction?.type === "reject" ? "Reject"
          : "Publish"
        }
        variant={
          confirmAction?.type === "approve" ? "info"
          : confirmAction?.type === "reject" ? "danger"
          : "info"
        }
        onConfirm={() => {
          if (!confirmAction) return;
          const { type, id, isAnnual } = confirmAction;
          if (type === "approve") {
            if (isAnnual) approveAnnualMutation.mutate(id);
            else approveSemesterMutation.mutate(id);
          } else if (type === "reject") {
            if (isAnnual) reviewAnnualMutation.mutate(id);
            else reviewSemesterMutation.mutate(id);
          } else if (type === "publish") {
            if (isAnnual) publishAnnualMutation.mutate(id);
            else publishSemesterMutation.mutate(id);
          }
        }}
        isLoading={
          approveSemesterMutation.isPending || approveAnnualMutation.isPending ||
          reviewSemesterMutation.isPending || reviewAnnualMutation.isPending ||
          publishSemesterMutation.isPending || publishAnnualMutation.isPending
        }
      />
    </div>
  );
}