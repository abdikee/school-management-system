import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { academicApi, reportsApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Users } from "lucide-react";
import { Class, Student } from "@/types/api";

// Per-student progress shape assembled from attendance + grade report APIs.
interface StudentProgressRow {
  studentId: string;
  name: string;
  studentCode: string;
  attendanceRate: number | null;
  averageGrade: number | null;
  assessmentsCompleted: number;
}

function rateCell(value: number | null, suffix = "%") {
  if (value === null) {
    return <span className="text-gray-400">—</span>;
  }
  const color =
    value >= 80
      ? "text-green-700"
      : value >= 60
      ? "text-yellow-700"
      : "text-red-700";
  return (
    <span className={`font-medium ${color}`}>
      {value.toFixed(1)}
      {suffix}
    </span>
  );
}

export function TeacherStudentProgress() {
  const [selectedClassId, setSelectedClassId] = useState("");

  // My classes
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ["my-classes"],
    queryFn: () => academicApi.getMyClasses({ take: 100 }),
  });

  // Students in selected class
  const {
    data: studentsData,
    isLoading: studentsLoading,
    isError: studentsError,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ["students-progress-list", selectedClassId],
    queryFn: () =>
      usersApi.getStudents({ classId: selectedClassId, take: 200 }),
    enabled: !!selectedClassId,
  });

  // Attendance report for selected class
  const {
    data: attendanceReport,
    isLoading: attendanceLoading,
  } = useQuery({
    queryKey: ["class-attendance-report-progress", selectedClassId],
    queryFn: () => reportsApi.getClassAttendanceReport(selectedClassId),
    enabled: !!selectedClassId,
  });

  // Grade report for selected class
  const {
    data: gradeReport,
    isLoading: gradeLoading,
  } = useQuery({
    queryKey: ["class-grade-report-progress", selectedClassId],
    queryFn: () => reportsApi.getClassGradeReport(selectedClassId),
    enabled: !!selectedClassId,
  });

  const isLoading =
    studentsLoading || attendanceLoading || gradeLoading;

  // Build combined rows once all data is available
  const rows: StudentProgressRow[] = (() => {
    const students: Student[] = studentsData?.data ?? [];
    if (students.length === 0) return [];

    // Build lookup maps
    const attendanceMap: Record<string, number> = {};
    (attendanceReport?.studentSummaries ?? []).forEach((s: any) => {
      attendanceMap[s.student?.id ?? s.studentId] = s.attendanceRate ?? 0;
    });

    const gradeMap: Record<
      string,
      { average: number; assessmentsCompleted: number }
    > = {};
    (gradeReport?.studentReports ?? []).forEach((r: any) => {
      gradeMap[r.student?.id ?? r.studentId] = {
        average: r.average ?? r.averageScore ?? 0,
        assessmentsCompleted: r.totalAssessments ?? r.assessments ?? 0,
      };
    });

    return students.map((s) => ({
      studentId: s.id,
      name: `${s.user?.firstName ?? ""} ${s.user?.lastName ?? ""}`.trim(),
      studentCode: s.studentId,
      attendanceRate:
        attendanceMap[s.id] !== undefined ? attendanceMap[s.id] : null,
      averageGrade:
        gradeMap[s.id] !== undefined ? gradeMap[s.id].average : null,
      assessmentsCompleted: gradeMap[s.id]?.assessmentsCompleted ?? 0,
    }));
  })();

  const columns: Column<StudentProgressRow>[] = [
    {
      key: "name",
      header: "Student",
      accessor: (r) => <span className="font-medium">{r.name}</span>,
      sortable: true,
    },
    {
      key: "studentCode",
      header: "Student ID",
      accessor: (r) => (
        <span className="text-sm text-gray-500">{r.studentCode}</span>
      ),
    },
    {
      key: "attendanceRate",
      header: "Attendance Rate",
      accessor: (r) => rateCell(r.attendanceRate),
      align: "center",
      sortable: true,
    },
    {
      key: "averageGrade",
      header: "Average Grade",
      accessor: (r) => rateCell(r.averageGrade),
      align: "center",
      sortable: true,
    },
    {
      key: "assessmentsCompleted",
      header: "Assessments Completed",
      accessor: (r) => (
        <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
          {r.assessmentsCompleted}
        </span>
      ),
      align: "center",
    },
  ];

  if (classesLoading) {
    return <LoadingState message="Loading classes..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Progress"
        description="View attendance, grades, and assignment completion for your students."
      />

      {/* Class selector */}
      <Card>
        <CardContent className="pt-6">
          <div className="w-full sm:w-72">
            <Label className="mb-1 block text-sm font-medium">Class *</Label>
            <Select
              value={selectedClassId}
              onValueChange={(v) => setSelectedClassId(v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a class" />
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
        </CardContent>
      </Card>

      {/* Content */}
      {!selectedClassId && (
        <Card>
          <CardContent className="py-10 text-center">
            <TrendingUp className="mx-auto mb-4 h-12 w-12 text-gray-300" />
            <p className="text-gray-500">
              Select a class above to view student progress.
            </p>
          </CardContent>
        </Card>
      )}

      {selectedClassId && isLoading && (
        <LoadingState message="Loading student progress data..." />
      )}

      {selectedClassId && studentsError && !isLoading && (
        <ErrorState
          title="Failed to load student data"
          message="An error occurred while fetching student progress."
          onRetry={refetchStudents}
        />
      )}

      {selectedClassId && !isLoading && !studentsError && rows.length === 0 && (
        <EmptyState
          icon={<Users className="h-10 w-10 text-gray-400" />}
          title="No students found"
          description="There are no students enrolled in this class."
          action={
            <Button variant="outline" onClick={refetchStudents}>
              Refresh
            </Button>
          }
        />
      )}

      {selectedClassId && !isLoading && !studentsError && rows.length > 0 && (
        <DataTable<StudentProgressRow>
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.studentId}
          searchPlaceholder="Search students..."
        />
      )}
    </div>
  );
}
