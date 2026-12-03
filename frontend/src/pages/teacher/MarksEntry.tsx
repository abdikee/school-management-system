import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { gradesApi, academicApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Award, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { Assessment, Class, Student, Subject } from "@/types/api";
import { formatDate } from "@/lib/utils";

type GradeEntry = { score: string; feedback: string };

export function TeacherMarksEntry() {
  const queryClient = useQueryClient();

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [grades, setGrades] = useState<Record<string, GradeEntry>>({});
  const [studentsLoaded, setStudentsLoaded] = useState(false);

  // My classes
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ["my-classes"],
    queryFn: () => academicApi.getMyClasses({ take: 100 }),
  });

  // Subjects for selected class
  const { data: subjectsData } = useQuery({
    queryKey: ["class-subjects", selectedClassId],
    queryFn: () => academicApi.getSubjectsByClass(selectedClassId),
    enabled: !!selectedClassId,
  });

  // Assessments for selected class + subject
  const { data: assessmentsData, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["teacher-assessments-marks", selectedClassId, selectedSubjectId],
    queryFn: () =>
      gradesApi.getAssessments({
        classId: selectedClassId,
        subjectId: selectedSubjectId || undefined,
        take: 100,
      }),
    enabled: !!selectedClassId,
  });

  const selectedAssessment: Assessment | undefined =
    assessmentsData?.data?.find((a: Assessment) => a.id === selectedAssessmentId);

  // Students in selected class
  const {
    data: studentsData,
    isLoading: studentsLoading,
    isError: studentsError,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["students-for-marks", selectedClassId],
    queryFn: async () => {
      const result = await usersApi.getStudents({ classId: selectedClassId, take: 200 });
      return result;
    },
    enabled: !!selectedClassId && !!selectedAssessmentId && studentsLoaded,
  });

  // Existing grades for selected assessment
  const { data: existingGradesData } = useQuery({
    queryKey: ["grades-for-assessment", selectedAssessmentId],
    queryFn: () => gradesApi.getGradesByAssessment(selectedAssessmentId),
    enabled: !!selectedAssessmentId && studentsLoaded,
    select: (data) => {
      const map: Record<string, GradeEntry> = {};
      (data?.data ?? []).forEach((g: any) => {
        map[g.studentId] = {
          score: String(g.score),
          feedback: g.feedback ?? "",
        };
      });
      return map;
    },
    onSuccess: (map: Record<string, GradeEntry>) => {
      setGrades(map);
    },
  } as any);

  const saveGradesMutation = useMutation({
    mutationFn: (
      records: Array<{ studentId: string; score: number; feedback?: string }>
    ) =>
      gradesApi.bulkCreateGrades({
        assessmentId: selectedAssessmentId,
        classSubjectId: selectedAssessment!.classSubjectId,
        grades: records,
      }),
    onSuccess: () => {
      toast.success("Grades saved successfully");
      queryClient.invalidateQueries({
        queryKey: ["grades-for-assessment", selectedAssessmentId],
      });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || "Failed to save grades"),
  });

  const submitGradesMutation = useMutation({
    mutationFn: (
      records: Array<{ studentId: string; score: number; feedback?: string }>
    ) =>
      gradesApi.bulkCreateGrades({
        assessmentId: selectedAssessmentId,
        classSubjectId: selectedAssessment!.classSubjectId,
        grades: records,
        submit: true,
      }),
    onSuccess: () => {
      toast.success("Grades submitted for approval");
      queryClient.invalidateQueries({
        queryKey: ["grades-for-assessment", selectedAssessmentId],
      });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || "Failed to submit grades"),
  });

  const handleLoad = () => {
    if (!selectedClassId || !selectedAssessmentId) {
      toast.error("Please select a class and an assessment first");
      return;
    }
    setStudentsLoaded(true);
  };

  const handleGradeChange = (
    studentId: string,
    field: "score" | "feedback",
    value: string
  ) => {
    setGrades((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const buildRecords = () => {
    const students: Student[] = studentsData?.data ?? [];
    return students
      .filter((s) => grades[s.id]?.score !== undefined && grades[s.id].score !== "")
      .map((s) => ({
        studentId: s.id,
        score: parseFloat(grades[s.id].score) || 0,
        feedback: grades[s.id].feedback || undefined,
      }));
  };

  const handleSaveDraft = () => {
    const records = buildRecords();
    if (records.length === 0) {
      toast.error("No marks entered");
      return;
    }
    saveGradesMutation.mutate(records);
  };

  const handleSubmit = () => {
    const records = buildRecords();
    if (records.length === 0) {
      toast.error("No marks entered");
      return;
    }
    submitGradesMutation.mutate(records);
  };

  const students: Student[] = studentsData?.data ?? [];
  const isSaving =
    saveGradesMutation.isPending || submitGradesMutation.isPending;

  if (classesLoading) {
    return <LoadingState message="Loading classes..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Entry"
        description="Enter and submit student marks for assessments."
      />

      {/* Selector card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
            <div className="w-full sm:w-56">
              <Label className="mb-1 block text-sm font-medium">Class *</Label>
              <Select
                value={selectedClassId}
                onValueChange={(v) => {
                  setSelectedClassId(v);
                  setSelectedSubjectId("");
                  setSelectedAssessmentId("");
                  setStudentsLoaded(false);
                  setGrades({});
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classesData?.data?.map((c: Class) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.gradeLevel?.name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-56">
              <Label className="mb-1 block text-sm font-medium">Subject</Label>
              <Select
                value={selectedSubjectId}
                onValueChange={(v) => {
                  setSelectedSubjectId(v);
                  setSelectedAssessmentId("");
                  setStudentsLoaded(false);
                  setGrades({});
                }}
                disabled={!selectedClassId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Subjects</SelectItem>
                  {subjectsData?.map((s: Subject) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-72">
              <Label className="mb-1 block text-sm font-medium">
                Assessment *
              </Label>
              <Select
                value={selectedAssessmentId}
                onValueChange={(v) => {
                  setSelectedAssessmentId(v);
                  setStudentsLoaded(false);
                  setGrades({});
                }}
                disabled={!selectedClassId || assessmentsLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select assessment" />
                </SelectTrigger>
                <SelectContent>
                  {assessmentsData?.data?.map((a: Assessment) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} — {formatDate(a.date)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={handleLoad}
                disabled={!selectedClassId || !selectedAssessmentId}
              >
                Load Students
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Marks table */}
      {studentsLoaded && (
        <>
          {studentsLoading ? (
            <LoadingState message="Loading students..." />
          ) : studentsError ? (
            <ErrorState
              title="Failed to load students"
              message="Could not fetch students for this class."
              onRetry={refetchStudents}
            />
          ) : students.length === 0 ? (
            <EmptyState
              icon={<Users className="h-10 w-10 text-gray-400" />}
              title="No students found"
              description="There are no students enrolled in this class."
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  {selectedAssessment?.name} — Max score:{" "}
                  {selectedAssessment?.maxScore}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 flex gap-3">
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={isSaving}
                  >
                    {saveGradesMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Save as Draft
                  </Button>
                  <Button onClick={handleSubmit} disabled={isSaving}>
                    {submitGradesMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Submit Marks
                  </Button>
                </div>

                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">#</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Feedback</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((student, idx) => (
                        <TableRow key={student.id}>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell className="font-medium">
                            {student.user?.firstName} {student.user?.lastName}
                          </TableCell>
                          <TableCell className="text-gray-500">
                            {student.studentId}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                min={0}
                                max={selectedAssessment?.maxScore}
                                step={0.5}
                                value={grades[student.id]?.score ?? ""}
                                onChange={(e) =>
                                  handleGradeChange(
                                    student.id,
                                    "score",
                                    e.target.value
                                  )
                                }
                                className="w-24"
                                placeholder="Score"
                                aria-label={`Score for ${student.user?.firstName}`}
                              />
                              <span className="text-sm text-gray-400">
                                / {selectedAssessment?.maxScore}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input
                              value={grades[student.id]?.feedback ?? ""}
                              onChange={(e) =>
                                handleGradeChange(
                                  student.id,
                                  "feedback",
                                  e.target.value
                                )
                              }
                              placeholder="Optional feedback"
                              className="w-full max-w-xs"
                              aria-label={`Feedback for ${student.user?.firstName}`}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!studentsLoaded && (
        <Card>
          <CardContent className="py-10 text-center">
            <Award className="mx-auto mb-4 h-12 w-12 text-gray-300" />
            <p className="text-gray-500">
              Select a class, optionally a subject, and an assessment, then click{" "}
              <strong>Load Students</strong>.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
