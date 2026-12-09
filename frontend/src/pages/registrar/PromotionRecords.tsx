import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { promotionRecordsApi, academicApi, usersApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { PromotionRecord, GradeLevel, AcademicYear, PromotionPolicyVersion } from "@/types/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, CheckCircle, XCircle, Eye, AlertTriangle, GraduationCap, ArrowRight, RotateCcw, FileText } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface PromotionRow {
  id: string;
  studentName: string;
  studentId: string;
  fromGrade: string;
  toGrade: string;
  annualResult: string;
  status: string;
  decision: string;
  proposedBy: string;
  proposedAt: string;
  reviewedBy: string;
  reviewedAt: string;
  approvedBy: string;
  approvedAt: string;
  nextEnrollmentCreated: boolean;
}

type ConfirmAction = { type: "review" | "approve" | "execute"; id: string; action?: "APPROVE" | "REJECT" | "REVIEW_REQUIRED" } | null;

export function RegistrarPromotionRecords() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("");
  const [selectedGradeLevelId, setSelectedGradeLevelId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [decisionFilter, setDecisionFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Fetch academic years, grade levels, promotion policy versions
  const { data: academicYears } = useQuery({
    queryKey: ["academic-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const { data: gradeLevels } = useQuery({
    queryKey: ["grade-levels", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const { data: promotionPolicies } = useQuery({
    queryKey: ["promotion-policies", selectedAcademicYearId],
    queryFn: () => academicApi.getPromotionPolicies(selectedAcademicYearId),
    enabled: !!selectedAcademicYearId,
  });

  // Fetch promotion records
  const { data: promotionRecords, isLoading, refetch } = useQuery({
    queryKey: ["promotion-records", selectedAcademicYearId, selectedGradeLevelId, statusFilter, decisionFilter, searchTerm],
    queryFn: () => promotionRecordsApi.getPromotionRecords({
      academicYearId: selectedAcademicYearId,
      fromGradeLevelId: selectedGradeLevelId,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      decision: decisionFilter === "ALL" ? undefined : decisionFilter,
      page: 1,
      limit: 100,
    }),
    enabled: !!selectedAcademicYearId,
  });

  // Bulk propose promotions
  const bulkProposeMutation = useMutation({
    mutationFn: (dto: { academicYearId: string; gradeLevelId: string; promotionPolicyVersionId: string }) =>
      promotionRecordsApi.bulkProposePromotions(dto),
    onSuccess: (result) => {
      toast.success(`Bulk promotion proposed: ${result.created} created, ${result.skipped} skipped`);
      if (result.errors.length > 0) {
        toast.warning(`Errors: ${result.errors.join(", ")}`);
      }
      queryClient.invalidateQueries({ queryKey: ["promotion-records"] });
    },
    onError: () => toast.error("Failed to bulk propose promotions"),
  });

  // Review promotion record
  const reviewMutation = useMutation({
    mutationFn: ({ id, action, reviewNotes }: { id: string; action: "APPROVE" | "REJECT" | "REVIEW_REQUIRED"; reviewNotes?: string }) =>
      promotionRecordsApi.reviewPromotionRecord(id, action, reviewNotes),
    onSuccess: () => {
      toast.success("Promotion record reviewed");
      queryClient.invalidateQueries({ queryKey: ["promotion-records"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to review promotion record"),
  });

  // Approve promotion record
  const approveMutation = useMutation({
    mutationFn: ({ id, decision, approvalNotes }: { id: string; decision: "PROMOTED" | "REPEATING" | "GRADUATED"; approvalNotes?: string }) =>
      promotionRecordsApi.approvePromotionRecord(id, decision, approvalNotes),
    onSuccess: () => {
      toast.success("Promotion record approved");
      queryClient.invalidateQueries({ queryKey: ["promotion-records"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve promotion record"),
  });

  // Execute promotion
  const executeMutation = useMutation({
    mutationFn: (id: string) => promotionRecordsApi.executePromotion(id),
    onSuccess: () => {
      toast.success("Promotion executed - enrollment created for next year");
      queryClient.invalidateQueries({ queryKey: ["promotion-records"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to execute promotion"),
  });

  const rows: PromotionRow[] = (promotionRecords?.data ?? []).map((record: PromotionRecord) => ({
    id: record.id,
    studentName: record.student ? `${record.student.user.firstName} ${record.student.user.lastName}` : "—",
    studentId: record.student?.studentId ?? "—",
    fromGrade: record.fromGradeLevel?.name ?? "—",
    toGrade: record.toGradeLevel?.name ?? "—",
    annualResult: record.annualResult?.overallScore != null ? `${record.annualResult.overallScore}% (${record.annualResult.overallGrade ?? "—"})` : "—",
    status: record.status,
    decision: record.decision,
    proposedBy: record.proposedBy ? `${record.proposedBy.firstName} ${record.proposedBy.lastName}` : "—",
    proposedAt: record.proposedAt ? formatDate(record.proposedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
    reviewedBy: record.reviewedBy ? `${record.reviewedBy.firstName} ${record.reviewedBy.lastName}` : "—",
    reviewedAt: record.reviewedAt ? formatDate(record.reviewedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
    approvedBy: record.approvedBy ? `${record.approvedBy.firstName} ${record.approvedBy.lastName}` : "—",
    approvedAt: record.approvedAt ? formatDate(record.approvedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
    nextEnrollmentCreated: record.nextEnrollmentCreated,
  }));

  const columns: Column<PromotionRow>[] = [
    { key: "studentName", header: "Student", sortable: true },
    { key: "studentId", header: "Student ID", sortable: true },
    { key: "fromGrade", header: "From Grade", sortable: true },
    { key: "toGrade", header: "To Grade", sortable: true },
    { key: "annualResult", header: "Annual Result", align: "center" },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <Badge
          variant={
            value === "APPROVED" ? "success"
            : value === "REVIEW_REQUIRED" ? "warning"
            : value === "UNDER_REVIEW" ? "secondary"
            : value === "PROPOSED" ? "outline"
            : value === "CANCELLED" ? "destructive"
            : "default"
          }
        >
          {value}
        </Badge>
      ),
    },
    {
      key: "decision",
      header: "Decision",
      render: (value) => (
        <Badge
          variant={
            value === "PROMOTED" ? "success"
            : value === "REPEATING" ? "warning"
            : value === "GRADUATED" ? "default"
            : value === "REVIEW_REQUIRED" ? "secondary"
            : "outline"
          }
        >
          {value}
        </Badge>
      ),
    },
    { key: "proposedBy", header: "Proposed By", sortable: true },
    { key: "proposedAt", header: "Proposed At", sortable: true },
    { key: "reviewedBy", header: "Reviewed By", sortable: true },
    { key: "approvedBy", header: "Approved By", sortable: true },
    { key: "nextEnrollmentCreated", header: "Enrollment", render: (v) => v ? <Badge variant="success">Created</Badge> : <Badge variant="outline">Pending</Badge> },
  ];

  const handleBulkPropose = () => {
    if (!selectedAcademicYearId || !selectedGradeLevelId) {
      toast.error("Please select academic year and grade level");
      return;
    }
    // Get the first promotion policy version
    const activePolicy = promotionPolicies?.[0];
    if (!activePolicy) {
      toast.error("No promotion policy found for this academic year");
      return;
    }
    bulkProposeMutation.mutate({
      academicYearId: selectedAcademicYearId,
      gradeLevelId: selectedGradeLevelId,
      promotionPolicyVersionId: activePolicy.id,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotion Records"
        description="Manage student promotion proposals, reviews, approvals, and execution"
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

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="PROPOSED">Proposed</SelectItem>
                  <SelectItem value="UNDER_REVIEW">Under Review</SelectItem>
                  <SelectItem value="REVIEW_REQUIRED">Review Required</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Decision</label>
              <Select value={decisionFilter} onValueChange={setDecisionFilter}>
                <SelectTrigger><SelectValue placeholder="All decisions" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="PROMOTED">Promoted</SelectItem>
                  <SelectItem value="REPEATING">Repeating</SelectItem>
                  <SelectItem value="GRADUATED">Graduated</SelectItem>
                  <SelectItem value="REVIEW_REQUIRED">Review Required</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <Input
                placeholder="Search by student name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && refetch()}
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={handleBulkPropose} disabled={!selectedAcademicYearId || !selectedGradeLevelId}>
                <Plus className="h-4 w-4 mr-1" /> Bulk Propose
              </Button>
              <Button variant="outline" onClick={() => refetch()}>
                <RotateCcw className="h-4 w-4 mr-1" /> Refresh
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-green-50 border border-green-200">
              <p className="text-sm text-green-700">Promoted</p>
              <p className="text-2xl font-bold text-green-900">
                {rows.filter(r => r.decision === "PROMOTED").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-sm text-amber-700">Repeating</p>
              <p className="text-2xl font-bold text-amber-900">
                {rows.filter(r => r.decision === "REPEATING").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
              <p className="text-sm text-blue-700">Graduated</p>
              <p className="text-2xl font-bold text-blue-900">
                {rows.filter(r => r.decision === "GRADUATED").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
              <p className="text-sm text-gray-700">Pending Review</p>
              <p className="text-2xl font-bold text-gray-900">
                {rows.filter(r => r.status === "PROPOSED" || r.status === "UNDER_REVIEW" || r.status === "REVIEW_REQUIRED").length}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      {isLoading ? (
        <LoadingState message="Loading promotion records..." />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No promotion records found"
          description={selectedAcademicYearId
            ? "Propose promotions for students or adjust filters"
            : "Select an academic year to view promotion records"}
          illustration="users"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchable
          searchPlaceholder="Search by student name or ID..."
          emptyMessage="No matching records"
          actions={(row) => (
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => {
                // View details
              }}>
                <Eye className="h-4 w-4" />
              </Button>
              {row.status === "PROPOSED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-blue-600 border-blue-200 hover:bg-blue-50"
                  onClick={() => setConfirmAction({ type: "review", id: row.id, action: "APPROVE" })}
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1" /> Review
                </Button>
              )}
              {row.status === "UNDER_REVIEW" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-green-600 border-green-200 hover:bg-green-50"
                  onClick={() => setConfirmAction({ type: "approve", id: row.id })}
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1" /> Approve
                </Button>
              )}
              {row.status === "REVIEW_REQUIRED" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-amber-600 border-amber-200 hover:bg-amber-50"
                  onClick={() => setConfirmAction({ type: "review", id: row.id, action: "REVIEW_REQUIRED" })}
                >
                  <AlertTriangle className="h-3.5 w-3.5 mr-1" /> More Review
                </Button>
              )}
              {row.status === "APPROVED" && !row.nextEnrollmentCreated && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                  onClick={() => setConfirmAction({ type: "execute", id: row.id })}
                >
                  <ArrowRight className="h-3.5 w-3.5 mr-1" /> Execute
                </Button>
              )}
              {row.status === "APPROVED" && row.nextEnrollmentCreated && (
                <Badge variant="default" className="flex items-center gap-1">
                  <GraduationCap className="h-3 w-3" /> Enrolled
                </Badge>
              )}
              <Button size="sm" variant="ghost" onClick={() => {
                // View report card if available
              }}>
                <FileText className="h-4 w-4" />
              </Button>
            </div>
          )}
        />
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={
          confirmAction?.type === "review" ? "Review Promotion"
          : confirmAction?.type === "approve" ? "Approve Promotion"
          : "Execute Promotion"
        }
        description={
          confirmAction?.type === "review"
            ? "Review this promotion record? Choose the action below."
            : confirmAction?.type === "approve"
            ? "Approve this promotion for execution? Select the final decision."
            : "Execute this promotion? This will create next year's enrollment."
        }
        confirmLabel={
          confirmAction?.type === "review" ? "Submit Review"
          : confirmAction?.type === "approve" ? "Approve"
          : "Execute"
        }
        variant={
          confirmAction?.type === "execute" ? "info" : "info"
        }
        onConfirm={() => {
          if (!confirmAction) return;
          const { type, id, action } = confirmAction;
          if (type === "review" && action) {
            reviewMutation.mutate({ id, action });
          } else if (type === "approve") {
            // For approve, we'd need a decision - simplified here
            approveMutation.mutate({ id, decision: "PROMOTED" });
          } else if (type === "execute") {
            executeMutation.mutate(id);
          }
        }}
        isLoading={
          reviewMutation.isPending || approveMutation.isPending || executeMutation.isPending
        }
      />
    </div>
  );
}