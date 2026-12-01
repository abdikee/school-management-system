import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { reportsApi } from "@/services/api";
import { Users, BookOpen, TrendingUp, Award } from "lucide-react";

interface DeptMetricRow {
  id: string;
  metric: string;
  value: string;
  note: string;
}

export function DepartmentHeadDeptReports() {
  const { data: gradeSummary, isLoading, error, refetch } = useQuery({
    queryKey: ["dept-head-reports"],
    queryFn: () => reportsApi.getGradeSummary(),
  });

  const { data: workload } = useQuery({
    queryKey: ["dept-teacher-workload"],
    queryFn: () => reportsApi.getTeacherWorkloadReport(),
  });

  const columns: Column<DeptMetricRow>[] = [
    { key: "metric", header: "Metric", sortable: true },
    { key: "value", header: "Value", align: "center" },
    { key: "note", header: "Note" },
  ];

  const metricRows: DeptMetricRow[] = [
    {
      id: "avg",
      metric: "Department Average Grade",
      value: (gradeSummary as any)?.average != null
        ? String(((gradeSummary as any).average as number).toFixed(1))
        : "—",
      note: "Across all subjects",
    },
    {
      id: "pass",
      metric: "Pass Rate",
      value: (gradeSummary as any)?.passRate != null
        ? `${((gradeSummary as any).passRate as number).toFixed(1)}%`
        : "—",
      note: "Students scoring ≥50%",
    },
    {
      id: "teachers",
      metric: "Teachers",
      value: String((workload as any)?.total ?? "—"),
      note: "Active in department",
    },
    {
      id: "subjects",
      metric: "Subjects",
      value: String(((gradeSummary as any)?.bySubject ?? []).length || "—"),
      note: "Active subjects",
    },
  ];

  const statCards = [
    {
      title: "Avg Grade",
      value: (gradeSummary as any)?.average != null ? ((gradeSummary as any).average as number).toFixed(1) : "—",
      icon: <Award className="h-6 w-6 text-green-600" />,
      bg: "bg-green-50 dark:bg-green-900/20",
    },
    {
      title: "Pass Rate",
      value: (gradeSummary as any)?.passRate != null ? `${((gradeSummary as any).passRate as number).toFixed(1)}%` : "—",
      icon: <TrendingUp className="h-6 w-6 text-blue-600" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      title: "Teachers",
      value: (workload as any)?.total ?? "—",
      icon: <Users className="h-6 w-6 text-violet-600" />,
      bg: "bg-violet-50 dark:bg-violet-900/20",
    },
    {
      title: "Subjects",
      value: ((gradeSummary as any)?.bySubject ?? []).length,
      icon: <BookOpen className="h-6 w-6 text-amber-600" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
  ];

  if (isLoading) return <LoadingState message="Loading department reports..." />;
  if (error) return <ErrorState message="Failed to load department reports" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Reports"
        description="Summary metrics for this department"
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
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Key Metrics</h2>
        {metricRows.length === 0 ? (
          <EmptyState title="No metrics" description="Department metrics will appear here" illustration="document" />
        ) : (
          <DataTable
            data={metricRows}
            columns={columns}
            keyExtractor={(r) => r.id}
            searchable={false}
            emptyMessage="No metrics available"
          />
        )}
      </div>
    </div>
  );
}
