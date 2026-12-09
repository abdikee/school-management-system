import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { gradesApi, academicApi, usersApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { ReportCardRecord, AcademicYear, GradeLevel, Class, Student } from "@/types/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Eye, Download, FileText, RefreshCw } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface ReportCardRow {
  id: string;
  studentName: string;
  studentId: string;
  className: string;
  gradeLevel: string;
  term: string;
  academicYear: string;
  overallScore: string;
  overallGrade: string;
  status: string;
  publishedAt: string;
  hasPdf: boolean;
}

type ConfirmAction = { type: "publish" | "view" | "download"; id: string } | null;

export function AcademicDirectorReportCards() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("");
  const [selectedGradeLevelId, setSelectedGradeLevelId] = useState<string>("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Fetch academic years, grade levels, classes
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

  const { data: classes } = useQuery({
    queryKey: ["classes", selectedGradeLevelId, selectedAcademicYearId],
    queryFn: () => academicApi.getClasses({ gradeLevelId: selectedGradeLevelId, academicYearId: selectedAcademicYearId, take: 100 }),
    enabled: !!selectedGradeLevelId && !!selectedAcademicYearId,
  });

  // Fetch report cards
  const { data: reportCards, isLoading, refetch } = useQuery({
    queryKey: ["report-cards", selectedAcademicYearId, selectedTerm, statusFilter, searchTerm],
    queryFn: () => gradesApi.getReportCards({
      academicYearId: selectedAcademicYearId,
      term: selectedTerm === "ALL" ? undefined : selectedTerm,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      skip: 0,
      take: 100,
    }),
    enabled: !!selectedAcademicYearId,
  });

  // Generate report card mutation
  const generateMutation = useMutation({
    mutationFn: (dto: { studentId: string; academicYearId: string; term: string }) =>
      gradesApi.generateReportCard(dto),
    onSuccess: () => {
      toast.success("Report card generated");
      refetch();
    },
    onError: () => toast.error("Failed to generate report card"),
  });

  // Publish report card mutation
  const publishMutation = useMutation({
    mutationFn: (id: string) => gradesApi.publishReportCard(id),
    onSuccess: () => {
      toast.success("Report card published");
      queryClient.invalidateQueries({ queryKey: ["report-cards"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to publish report card"),
  });

  const rows: ReportCardRow[] = (reportCards?.data ?? []).map((rc: ReportCardRecord) => {
    const snapshot = rc.resultSnapshot as any;
    return {
      id: rc.id,
      studentName: snapshot?.student ? `${snapshot.student.firstName} ${snapshot.student.lastName}` : "—",
      studentId: snapshot?.student?.schoolId ?? "—",
      className: snapshot?.class?.name ?? "—",
      gradeLevel: snapshot?.gradeLevel?.name ?? "—",
      term: rc.term,
      academicYear: snapshot?.academicYear?.name ?? "—",
      overallScore: snapshot?.overallScore != null ? `${snapshot.overallScore}%` : "—",
      overallGrade: snapshot?.overallGrade ?? "—",
      status: rc.status,
      publishedAt: rc.publishedAt ? formatDate(rc.publishedAt, { timeZone: "Africa/Addis_Ababa" }) : "—",
      hasPdf: !!rc.pdfUrl,
    };
  });

  const filteredRows = rows.filter(row => {
    if (searchTerm && !row.studentName.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !row.studentId.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  const columns: Column<ReportCardRow>[] = [
    { key: "studentName", header: "Student", sortable: true },
    { key: "studentId", header: "Student ID", sortable: true },
    { key: "className", header: "Class", sortable: true },
    { key: "gradeLevel", header: "Grade", sortable: true },
    { key: "term", header: "Term", sortable: true },
    { key: "overallScore", header: "Overall Score", align: "center", sortable: true },
    { key: "overallGrade", header: "Grade", align: "center", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <Badge
          variant={
            value === "PUBLISHED" ? "success"
            : value === "DRAFT" ? "secondary"
            : value === "ARCHIVED" ? "outline"
            : "default"
          }
        >
          {value}
        </Badge>
      ),
    },
    { key: "publishedAt", header: "Published At", sortable: true },
  ];

  const handleGenerateForClass = async () => {
    if (!selectedAcademicYearId || !selectedGradeLevelId || !selectedClassId || !selectedTerm) {
      toast.error("Please select academic year, grade level, class, and term");
      return;
    }

    // Get all students in the class
    try {
      const studentResponse = await usersApi.getStudents({
        take: 200,
        classId: selectedClassId,
      });

      const students = studentResponse.data ?? [];
      if (students.length === 0) {
        toast.info("No students in this class");
        return;
      }

      // Generate report cards for each student
      let successCount = 0;
      for (const student of students) {
        try {
          await generateMutation.mutateAsync({
            studentId: student.id,
            academicYearId: selectedAcademicYearId,
            term: selectedTerm,
          });
          successCount++;
        } catch {
          // Continue with other students
        }
      }
      toast.success(`Generated ${successCount} report cards`);
      refetch();
    } catch {
      toast.error("Failed to fetch students");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Cards"
        description="Generate, review, and publish student report cards"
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Term</label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger><SelectValue placeholder="All terms" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="SEMESTER_1">Semester 1</SelectItem>
                  <SelectItem value="SEMESTER_2">Semester 2</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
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

            <div className="flex gap-2">
              <Button onClick={handleGenerateForClass} disabled={!selectedAcademicYearId || !selectedGradeLevelId || !selectedClassId || !selectedTerm || selectedTerm === "ALL"}>
                <Plus className="h-4 w-4 mr-1" /> Generate for Class
              </Button>
              <Button variant="outline" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4 mr-1" /> Refresh
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Cards Table */}
      {isLoading ? (
        <LoadingState message="Loading report cards..." />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          title="No report cards found"
          description={selectedAcademicYearId
            ? "Generate report cards for the selected class or adjust filters"
            : "Select an academic year to view report cards"}
          illustration="document"
        />
      ) : (
        <DataTable
          data={filteredRows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchable
          searchPlaceholder="Search by student name or ID..."
          emptyMessage="No matching report cards"
          actions={(row) => (
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setConfirmAction({ type: "view", id: row.id })}>
                <Eye className="h-4 w-4" />
              </Button>
              {row.hasPdf && (
                <Button size="sm" variant="ghost" onClick={() => setConfirmAction({ type: "download", id: row.id })}>
                  <Download className="h-4 w-4" />
                </Button>
              )}
              {row.status === "DRAFT" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-green-600 border-green-200 hover:bg-green-50"
                  onClick={() => setConfirmAction({ type: "publish", id: row.id })}
                >
                  <FileText className="h-3.5 w-3.5 mr-1" /> Publish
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
          confirmAction?.type === "publish" ? "Publish Report Card"
          : confirmAction?.type === "view" ? "View Report Card"
          : "Download Report Card"
        }
        description={
          confirmAction?.type === "publish"
            ? "Publish this report card? Students and parents will be able to view it."
            : confirmAction?.type === "view"
            ? "View the detailed report card for this student."
            : "Download the PDF report card."
        }
        confirmLabel={
          confirmAction?.type === "publish" ? "Publish"
          : confirmAction?.type === "view" ? "View"
          : "Download"
        }
        variant={
          confirmAction?.type === "publish" ? "info" : "info"
        }
        onConfirm={() => {
          if (!confirmAction) return;
          const { type, id } = confirmAction;
          if (type === "publish") {
            publishMutation.mutate(id);
          } else if (type === "view") {
            // Navigate to view page or open modal
            toast.info("View functionality - navigate to report card detail");
          } else if (type === "download") {
            // Download PDF
            toast.info("Download functionality - open PDF URL");
          }
        }}
        isLoading={publishMutation.isPending}
      />
    </div>
  );
}