import { useQuery } from "@tanstack/react-query";
import { resultsApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Printer, Download, FileText, Award, Calendar, GraduationCap } from "lucide-react";
import { formatDate } from "@/lib/utils";

export function StudentTranscript() {
  const { data: profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });
  const studentId = profile?.student?.id ?? (profile as any)?.data?.student?.id;

  const { data: transcript, isLoading, isError, refetch } = useQuery({
    queryKey: ["student-transcript", studentId],
    queryFn: () => resultsApi.getTranscript(studentId!),
    enabled: !!studentId,
  });

  if (profileLoading || (!!studentId && isLoading)) return <LoadingState message="Loading transcript..." />;
  if (profileError || isError) {
    return <ErrorState message="Unable to load transcript. Please try again." onRetry={() => { refetchProfile(); refetch(); }} />;
  }

  const t = transcript as any;
  const student = t?.student;
  const academicYear = t?.academicYear;
  const semesterResults = t?.semesterResults ?? [];
  const annualResults = t?.annualResults ?? [];

  if (!student) {
    return <EmptyState title="Transcript not available" description="Your transcript will appear here once results are published." illustration="document" />;
  }

  const getGradeColor = (grade: string) => {
    if (!grade) return "text-gray-500";
    if (["A", "A+"].includes(grade)) return "text-emerald-600";
    if (["B", "B+", "B-"].includes(grade)) return "text-blue-600";
    if (["C", "C+", "C-"].includes(grade)) return "text-amber-600";
    if (["D", "D+", "D-"].includes(grade)) return "text-orange-600";
    return "text-red-600";
  };

  const printTranscript = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Official Transcript"
        description="Your complete academic record"
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={printTranscript} className="gap-2">
              <Printer className="h-4 w-4" /> Print / Save as PDF
            </Button>
          </div>
        }
      />

      {/* Student Info Header */}
      <Card className="border-2 border-indigo-200 bg-indigo-50/30 dark:border-indigo-800 dark:bg-indigo-900/20">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-900/30">
                <GraduationCap className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
                  {student.user?.firstName} {student.user?.lastName}
                </h2>
                <p className="text-slate-500">Student ID: {student.studentId ?? "—"}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>Academic Year: {academicYear?.name ?? "—"}</span>
              </div>
              <div className="flex items-center gap-1">
                <Award className="h-4 w-4" />
                <span>Grade: {student.currentClass?.gradeLevel?.name ?? "—"}</span>
              </div>
              <div className="flex items-center gap-1">
                <FileText className="h-4 w-4" />
                <span>Class: {student.currentClass?.name ?? "—"}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Annual Results */}
      {(annualResults.length > 0 || semesterResults.length > 0) && (
        <>
          {annualResults.map((annual: any) => (
            <Card key={annual.id} className="border-green-200 dark:border-green-800">
              <CardHeader className="bg-green-50 dark:bg-green-900/20 border-b border-green-200 dark:border-green-800">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-green-800 dark:text-green-200">
                    <Award className="h-5 w-5" />
                    Annual Result - {annual.academicYear?.name ?? "Academic Year"}
                  </CardTitle>
                  <div className="flex items-center gap-3">
                    <Badge variant={annual.status === "PUBLISHED" ? "success" : annual.status === "APPROVED" ? "default" : "secondary"}>
                      {annual.status}
                    </Badge>
                    {annual.overallScore != null && (
                      <span className="text-lg font-bold text-green-700 dark:text-green-300">
                        Overall: {annual.overallScore}% · Grade {annual.overallGrade ?? "—"}
                      </span>
                    )}
                    {annual.gpa != null && (
                      <span className="text-lg font-bold text-blue-700 dark:text-blue-300">
                        GPA: {annual.gpa}
                      </span>
                    )}
                    {annual.publishedAt && (
                      <span className="text-xs text-slate-500">
                        Published: {formatDate(annual.publishedAt, { timeZone: "Africa/Addis_Ababa" })}
                      </span>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {annual.subjectResults && Array.isArray(annual.subjectResults) && annual.subjectResults.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700">
                          <th className="text-left p-3 font-medium text-slate-500">Subject</th>
                          <th className="text-center p-3 font-medium text-slate-500">Score</th>
                          <th className="text-center p-3 font-medium text-slate-500">Percentage</th>
                          <th className="text-center p-3 font-medium text-slate-500">Grade</th>
                          <th className="text-center p-3 font-medium text-slate-500">GPA Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {annual.subjectResults.map((subject: any) => (
                          <tr key={subject.subjectId ?? subject.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="p-3 font-medium text-slate-800 dark:text-slate-200">{subject.subjectName ?? subject.subject?.name ?? "—"}</td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.totalScore ?? subject.score ?? "—"} / {subject.totalMaxScore ?? subject.maxScore ?? "—"}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.percentage != null ? `${subject.percentage}%` : "—"}
                            </td>
                            <td className="p-3 text-center">
                              <Badge variant="outline" className={getGradeColor(subject.grade ?? subject.letterGrade ?? "")}>
                                {subject.grade ?? subject.letterGrade ?? "—"}
                              </Badge>
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.gpaPoints != null ? subject.gpaPoints.toFixed(2) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {annual.teacherComment && (
                  <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                    <p className="font-medium text-slate-700 dark:text-slate-300">Teacher's Comment:</p>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">{annual.teacherComment}</p>
                  </div>
                )}

                {annual.principalComment && (
                  <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                    <p className="font-medium text-amber-800 dark:text-amber-200">Principal's Comment:</p>
                    <p className="mt-1 text-amber-700 dark:text-amber-300">{annual.principalComment}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Semester Results */}
          {semesterResults.map((semester: any) => (
            <Card key={semester.id} className="border-blue-200 dark:border-blue-800">
              <CardHeader className="bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <FileText className="h-5 w-5" />
                    {semester.semester?.name ?? "Semester"} - {semester.academicYear?.name ?? "Academic Year"}
                  </CardTitle>
                  <div className="flex items-center gap-3">
                    <Badge variant={semester.status === "PUBLISHED" ? "success" : semester.status === "APPROVED" ? "default" : "secondary"}>
                      {semester.status}
                    </Badge>
                    {semester.overallScore != null && (
                      <span className="text-lg font-bold text-blue-700 dark:text-blue-300">
                        Overall: {semester.overallScore}% · Grade {semester.overallGrade ?? "—"}
                      </span>
                    )}
                    {semester.gpa != null && (
                      <span className="text-lg font-bold text-indigo-700 dark:text-indigo-300">
                        GPA: {semester.gpa}
                      </span>
                    )}
                    {semester.publishedAt && (
                      <span className="text-xs text-slate-500">
                        Published: {formatDate(semester.publishedAt, { timeZone: "Africa/Addis_Ababa" })}
                      </span>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {semester.subjectResults && Array.isArray(semester.subjectResults) && semester.subjectResults.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700">
                          <th className="text-left p-3 font-medium text-slate-500">Subject</th>
                          <th className="text-center p-3 font-medium text-slate-500">Score</th>
                          <th className="text-center p-3 font-medium text-slate-500">Percentage</th>
                          <th className="text-center p-3 font-medium text-slate-500">Grade</th>
                          <th className="text-center p-3 font-medium text-slate-500">GPA Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {semester.subjectResults.map((subject: any) => (
                          <tr key={subject.subjectId ?? subject.id} className="border-b border-slate-100 dark:border-slate-800">
                            <td className="p-3 font-medium text-slate-800 dark:text-slate-200">{subject.subjectName ?? subject.subject?.name ?? "—"}</td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.totalScore ?? subject.score ?? "—"} / {subject.totalMaxScore ?? subject.maxScore ?? "—"}
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.percentage != null ? `${subject.percentage}%` : "—"}
                            </td>
                            <td className="p-3 text-center">
                              <Badge variant="outline" className={getGradeColor(subject.grade ?? subject.letterGrade ?? "")}>
                                {subject.grade ?? subject.letterGrade ?? "—"}
                              </Badge>
                            </td>
                            <td className="p-3 text-center text-slate-600 dark:text-slate-400">
                              {subject.gpaPoints != null ? subject.gpaPoints.toFixed(2) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </>
      )}

      {(annualResults.length === 0 && semesterResults.length === 0) && (
        <EmptyState
          title="No published results yet"
          description="Your transcript will show semester and annual results once they are published by the school."
          illustration="document"
        />
      )}

      {/* Footer */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            <div className="p-4 border-t-4 border-indigo-600">
              <p className="text-sm text-slate-500">Generated on</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {formatDate(new Date().toISOString(), { timeZone: "Africa/Addis_Ababa", dateStyle: "long" })}
              </p>
            </div>
            <div className="p-4 border-t-4 border-emerald-600">
              <p className="text-sm text-slate-500">School</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">Ethiopian High School</p>
            </div>
            <div className="p-4 border-t-4 border-amber-600">
              <p className="text-sm text-slate-500">Document Type</p>
              <p className="font-medium text-slate-800 dark:text-slate-200">Official Transcript</p>
            </div>
          </div>
          <p className="mt-6 text-center text-xs text-slate-500">
            This transcript is generated from the Ethiopian High School Management Information System.
            For verification, contact the school registrar's office.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}