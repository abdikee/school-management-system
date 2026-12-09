import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { grade12EligibilityApi, academicApi, usersApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { Grade12Eligibility, AcademicYear, GradeLevel, Student } from "@/types/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, AlertCircle, Search, RefreshCw } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface EligibilityRow {
  id: string;
  studentName: string;
  studentId: string;
  grade: string;
  hasCompletedGrade11: boolean;
  requiredSubjectsMet: boolean;
  attendanceMet: boolean;
  feesCleared: boolean;
  externalExamRegistered: boolean;
  eligibilityStatus: string;
  verifiedBy: string;
  verifiedAt: string;
}

export function AcademicDirectorGrade12Eligibility() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("");
  const [selectedGradeLevelId, setSelectedGradeLevelId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Fetch academic years, grade levels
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

  // Fetch students in grade 11 for the selected academic year
  const { data: students, isLoading, refetch } = useQuery({
    queryKey: ["grade12-eligibility-students", selectedAcademicYearId, selectedGradeLevelId],
    queryFn: async () => {
      if (!selectedAcademicYearId || !selectedGradeLevelId) return { data: [] };

      // Get all students in grade 11 for this academic year
      const studentResponse = await usersApi.getStudents({
        take: 200,
        gradeLevelId: selectedGradeLevelId
      });

      // For each student, fetch their eligibility
      const studentsWithEligibility = await Promise.all(
        (studentResponse.data ?? []).map(async (student: Student) => {
          try {
            const eligibility = await grade12EligibilityApi.getEligibility(student.id, selectedAcademicYearId);
            return { student, eligibility };
          } catch {
            return { student, eligibility: null };
          }
        })
      );

      return { data: studentsWithEligibility };
    },
    enabled: !!selectedAcademicYearId && !!selectedGradeLevelId,
  });

  // Update eligibility mutation
  const updateEligibilityMutation = useMutation({
    mutationFn: (input: {
      studentId: string;
      academicYearId: string;
      requiredSubjectsMet: boolean;
      attendanceMet: boolean;
      feesCleared: boolean;
      externalExamRegistered: boolean;
      externalExamDetails?: object;
      notes?: string
    }) => grade12EligibilityApi.updateEligibility(input),
    onSuccess: () => {
      toast.success("Eligibility updated");
      queryClient.invalidateQueries({ queryKey: ["grade12-eligibility-students"] });
    },
    onError: () => toast.error("Failed to update eligibility"),
  });

  const rows: EligibilityRow[] = (students?.data ?? []).map(({ student, eligibility }: { student: Student; eligibility: Grade12Eligibility | null }) => ({
    id: student.id,
    studentName: student.user ? `${student.user.firstName} ${student.user.lastName}` : "—",
    studentId: student.studentId ?? "—",
    grade: student.class?.gradeLevel?.name ?? student.gradeLevel?.name ?? "—",
    hasCompletedGrade11: eligibility?.hasCompletedGrade11 ?? false,
    requiredSubjectsMet: eligibility?.requiredSubjectsMet ?? false,
    attendanceMet: eligibility?.attendanceMet ?? false,
    feesCleared: eligibility?.feesCleared ?? false,
    externalExamRegistered: eligibility?.externalExamRegistered ?? false,
    eligibilityStatus: eligibility?.eligibilityStatus ?? "NOT_ELIGIBLE",
    verifiedBy: eligibility?.verifiedBy ? `${eligibility.verifiedBy.firstName} ${eligibility.verifiedBy.lastName}` : "—",
    verifiedAt: eligibility?.verifiedAt ? formatDate(eligibility.verifiedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
  }));

  const filteredRows = rows.filter(row => {
    if (statusFilter !== "ALL" && row.eligibilityStatus !== statusFilter) return false;
    if (searchTerm && !row.studentName.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !row.studentId.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  const columns: Column<EligibilityRow>[] = [
    { key: "studentName", header: "Student", sortable: true },
    { key: "studentId", header: "Student ID", sortable: true },
    { key: "grade", header: "Current Grade", sortable: true },
    {
      key: "hasCompletedGrade11",
      header: "Grade 11 Complete",
      align: "center",
      render: (v) => v ? <CheckCircle className="h-5 w-5 text-green-600 mx-auto" /> : <XCircle className="h-5 w-5 text-red-600 mx-auto" />,
    },
    {
      key: "requiredSubjectsMet",
      header: "Subjects Met",
      align: "center",
      render: (v) => v ? <CheckCircle className="h-5 w-5 text-green-600 mx-auto" /> : <XCircle className="h-5 w-5 text-red-600 mx-auto" />,
    },
    {
      key: "attendanceMet",
      header: "Attendance Met",
      align: "center",
      render: (v) => v ? <CheckCircle className="h-5 w-5 text-green-600 mx-auto" /> : <XCircle className="h-5 w-5 text-red-600 mx-auto" />,
    },
    {
      key: "feesCleared",
      header: "Fees Cleared",
      align: "center",
      render: (v) => v ? <CheckCircle className="h-5 w-5 text-green-600 mx-auto" /> : <XCircle className="h-5 w-5 text-red-600 mx-auto" />,
    },
    {
      key: "externalExamRegistered",
      header: "Exam Registered",
      align: "center",
      render: (v) => v ? <CheckCircle className="h-5 w-5 text-green-600 mx-auto" /> : <XCircle className="h-5 w-5 text-red-600 mx-auto" />,
    },
    {
      key: "eligibilityStatus",
      header: "Eligibility",
      render: (value) => (
        <Badge
          variant={
            value === "ELIGIBLE" ? "success"
            : value === "CONDITIONAL" ? "warning"
            : "destructive"
          }
        >
          {value}
        </Badge>
      ),
    },
    { key: "verifiedBy", header: "Verified By", sortable: true },
    { key: "verifiedAt", header: "Verified At", sortable: true },
  ];

  const handleUpdateEligibility = (studentId: string, field: keyof Omit<EligibilityRow, "id" | "studentName" | "studentId" | "grade" | "eligibilityStatus" | "verifiedBy" | "verifiedAt">, value: boolean) => {
    const row = rows.find(r => r.id === studentId);
    if (!row) return;

    updateEligibilityMutation.mutate({
      studentId,
      academicYearId: selectedAcademicYearId!,
      requiredSubjectsMet: field === "requiredSubjectsMet" ? value : row.requiredSubjectsMet,
      attendanceMet: field === "attendanceMet" ? value : row.attendanceMet,
      feesCleared: field === "feesCleared" ? value : row.feesCleared,
      externalExamRegistered: field === "externalExamRegistered" ? value : row.externalExamRegistered,
      notes: `Updated ${field} to ${value}`,
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "ELIGIBLE": return <CheckCircle className="h-5 w-5 text-green-600" />;
      case "CONDITIONAL": return <AlertCircle className="h-5 w-5 text-amber-600" />;
      default: return <XCircle className="h-5 w-5 text-red-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grade 12 Eligibility"
        description="Track and manage Grade 12 eligibility checklist for students"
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
                <SelectTrigger><SelectValue placeholder="Select grade level (typically Grade 11)" /></SelectTrigger>
                <SelectContent>
                  {gradeLevels?.data?.map((g: GradeLevel) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Eligibility Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="ELIGIBLE">Eligible</SelectItem>
                  <SelectItem value="CONDITIONAL">Conditional</SelectItem>
                  <SelectItem value="NOT_ELIGIBLE">Not Eligible</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
              <Input
                placeholder="Search by student name or ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <Button variant="outline" onClick={() => refetch()} className="h-10">
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-green-50 border border-green-200">
              <p className="text-sm text-green-700">Eligible</p>
              <p className="text-2xl font-bold text-green-900">
                {rows.filter(r => r.eligibilityStatus === "ELIGIBLE").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-sm text-amber-700">Conditional</p>
              <p className="text-2xl font-bold text-amber-900">
                {rows.filter(r => r.eligibilityStatus === "CONDITIONAL").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-red-50 border border-red-200">
              <p className="text-sm text-red-700">Not Eligible</p>
              <p className="text-2xl font-bold text-red-900">
                {rows.filter(r => r.eligibilityStatus === "NOT_ELIGIBLE").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
              <p className="text-sm text-blue-700">Total Students</p>
              <p className="text-2xl font-bold text-blue-900">
                {rows.length}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Checklist Legend */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-6 text-sm">
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle className="h-4 w-4" /> Complete / Met
            </div>
            <div className="flex items-center gap-2 text-red-700">
              <XCircle className="h-4 w-4" /> Incomplete / Not Met
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium">Requirements:</span>
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <span>✓</span> Grade 11 Completed
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <span>✓</span> Required Subjects
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <span>✓</span> Attendance (≥90%)
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <span>✓</span> Fees Cleared
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <span>✓</span> External Exam Registered
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Eligibility Table */}
      {isLoading ? (
        <LoadingState message="Loading eligibility data..." />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          title="No students found"
          description={selectedAcademicYearId
            ? "No students match the current filters"
            : "Select an academic year and grade level to view eligibility"}
          illustration="users"
        />
      ) : (
        <DataTable
          data={filteredRows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchable
          searchPlaceholder="Search by student name or ID..."
          emptyMessage="No matching students"
          actions={(row) => (
            <div className="flex flex-wrap gap-1">
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Grade 11:</span>
                <Button
                  size="sm"
                  variant={row.hasCompletedGrade11 ? "default" : "outline"}
                  className="h-7 px-2"
                  onClick={() => handleUpdateEligibility(row.id, "hasCompletedGrade11", !row.hasCompletedGrade11)}
                >
                  {row.hasCompletedGrade11 ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Subjects:</span>
                <Button
                  size="sm"
                  variant={row.requiredSubjectsMet ? "default" : "outline"}
                  className="h-7 px-2"
                  onClick={() => handleUpdateEligibility(row.id, "requiredSubjectsMet", !row.requiredSubjectsMet)}
                >
                  {row.requiredSubjectsMet ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Attendance:</span>
                <Button
                  size="sm"
                  variant={row.attendanceMet ? "default" : "outline"}
                  className="h-7 px-2"
                  onClick={() => handleUpdateEligibility(row.id, "attendanceMet", !row.attendanceMet)}
                >
                  {row.attendanceMet ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Fees:</span>
                <Button
                  size="sm"
                  variant={row.feesCleared ? "default" : "outline"}
                  className="h-7 px-2"
                  onClick={() => handleUpdateEligibility(row.id, "feesCleared", !row.feesCleared)}
                >
                  {row.feesCleared ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Exam:</span>
                <Button
                  size="sm"
                  variant={row.externalExamRegistered ? "default" : "outline"}
                  className="h-7 px-2"
                  onClick={() => handleUpdateEligibility(row.id, "externalExamRegistered", !row.externalExamRegistered)}
                >
                  {row.externalExamRegistered ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <Badge
                variant={
                  row.eligibilityStatus === "ELIGIBLE" ? "success"
                  : row.eligibilityStatus === "CONDITIONAL" ? "warning"
                  : "destructive"
                }
              >
                {getStatusIcon(row.eligibilityStatus)}
                {row.eligibilityStatus}
              </Badge>
            </div>
          )}
        />
      )}
    </div>
  );
}