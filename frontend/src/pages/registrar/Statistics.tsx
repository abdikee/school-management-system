import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { reportsApi } from "@/services/api";
import { Users, UserPlus, ArrowRightLeft, LogOut } from "lucide-react";

interface GradeEnrollmentRow {
  id: string;
  grade: string;
  total: number;
  male: number;
  female: number;
  newThisYear: number;
}

export function RegistrarStatistics() {
  const { data: enrollment, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-statistics"],
    queryFn: () => reportsApi.getEnrollmentReport(),
  });

  const columns: Column<GradeEnrollmentRow>[] = [
    { key: "grade", header: "Grade Level", sortable: true },
    { key: "total", header: "Total Students", sortable: true, align: "center" },
    { key: "male", header: "Male", align: "center" },
    { key: "female", header: "Female", align: "center" },
    { key: "newThisYear", header: "New This Year", align: "center" },
  ];

  const gradeRows: GradeEnrollmentRow[] = (enrollment?.byGradeLevel ?? []).map(
    (gl: any, i: number) => ({
      id: gl.gradeLevelId ?? String(i),
      grade: gl.gradeLevelName ?? `Grade ${i + 1}`,
      total: gl.studentCount ?? 0,
      male: gl.maleCount ?? 0,
      female: gl.femaleCount ?? 0,
      newThisYear: 0,
    })
  );

  const totalEnrolled = enrollment?.totalStudents ?? 0;

  const statCards = [
    {
      title: "Total Enrolled",
      value: totalEnrolled,
      icon: <Users className="h-6 w-6 text-green-600" />,
      bg: "bg-green-50 dark:bg-green-900/20",
    },
    {
      title: "New This Year",
      value: 0,
      icon: <UserPlus className="h-6 w-6 text-blue-600" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      title: "Transfers In/Out",
      value: 0,
      icon: <ArrowRightLeft className="h-6 w-6 text-amber-600" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
    {
      title: "Withdrawals",
      value: 0,
      icon: <LogOut className="h-6 w-6 text-red-600" />,
      bg: "bg-red-50 dark:bg-red-900/20",
    },
  ];

  if (isLoading) return <LoadingState message="Loading enrollment statistics..." />;
  if (error) return <ErrorState message="Failed to load statistics" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollment Statistics"
        description="Overview of enrollment figures across all grades"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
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
          Enrollment by Grade
        </h2>
        {gradeRows.length === 0 ? (
          <EmptyState title="No enrollment data" description="Enrollment data will appear here" illustration="users" />
        ) : (
          <DataTable
            data={gradeRows}
            columns={columns}
            keyExtractor={(r) => r.id}
            emptyMessage="No enrollment data"
          />
        )}
      </div>
    </div>
  );
}
