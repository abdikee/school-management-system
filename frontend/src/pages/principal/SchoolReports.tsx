import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { reportsApi } from "@/services/api";
import { Users, GraduationCap, TrendingUp, DollarSign } from "lucide-react";

interface ClassPerformanceRow {
  id: string;
  className: string;
  gradeLevel: string;
  studentCount: number;
  avgAttendance: string;
  avgGrade: string;
  feeCollection: string;
}

export function PrincipalSchoolReports() {
  const { data: overview, isLoading, error, refetch } = useQuery({
    queryKey: ["principal-school-reports"],
    queryFn: () => reportsApi.getDashboardOverview(),
  });

  const { data: enrollmentReport, isLoading: enrollLoading } = useQuery({
    queryKey: ["principal-enrollment-report"],
    queryFn: () => reportsApi.getEnrollmentReport(),
  });

  const columns: Column<ClassPerformanceRow>[] = [
    { key: "className", header: "Class", sortable: true },
    { key: "gradeLevel", header: "Grade Level", sortable: true },
    { key: "studentCount", header: "Students", sortable: true, align: "center" },
    { key: "avgAttendance", header: "Avg Attendance", sortable: true, align: "center" },
    { key: "avgGrade", header: "Avg Grade", sortable: true, align: "center" },
    { key: "feeCollection", header: "Fee Collection", align: "center" },
  ];

  const classRows: ClassPerformanceRow[] = (enrollmentReport?.byGradeLevel ?? []).map(
    (gl: any, i: number) => ({
      id: gl.gradeLevelId ?? String(i),
      className: gl.gradeLevelName ?? `Grade ${i + 1}`,
      gradeLevel: gl.gradeLevelName ?? "—",
      studentCount: gl.studentCount ?? 0,
      avgAttendance: "—",
      avgGrade: "—",
      feeCollection: "—",
    })
  );

  if (isLoading || enrollLoading) return <LoadingState message="Loading school reports..." />;
  if (error) return <ErrorState message="Failed to load school reports" onRetry={refetch} />;

  const summaryCards = [
    {
      title: "Total Enrolled",
      value: overview?.counts?.students ?? 0,
      icon: <GraduationCap className="h-6 w-6 text-green-600" />,
      bg: "bg-green-50 dark:bg-green-900/20",
    },
    {
      title: "Attendance Rate",
      value: `${overview?.attendance?.rate ?? 0}%`,
      icon: <TrendingUp className="h-6 w-6 text-blue-600" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      title: "Staff Count",
      value: overview?.counts?.teachers ?? 0,
      icon: <Users className="h-6 w-6 text-violet-600" />,
      bg: "bg-violet-50 dark:bg-violet-900/20",
    },
    {
      title: "Fee Collected",
      value: `ETB ${(overview?.finance?.collectedAmount ?? 0).toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6 text-amber-600" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Reports"
        description="Enrollment, attendance, academic performance, and finance summary"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <div
            key={card.title}
            className={`${card.bg} rounded-lg border border-gray-200 dark:border-gray-700 p-4 flex items-center gap-4`}
          >
            <div className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm">{card.icon}</div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{card.title}</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Class-Level Performance
        </h2>
        {classRows.length === 0 ? (
          <EmptyState title="No class data" description="Class performance data will appear here" illustration="document" />
        ) : (
          <DataTable
            data={classRows}
            columns={columns}
            keyExtractor={(r) => r.id}
            emptyMessage="No class data available"
          />
        )}
      </div>
    </div>
  );
}
