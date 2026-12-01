import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { academicApi } from "@/services/api";
import { cn } from "@/lib/utils";

interface MarksRow {
  id: string;
  className: string;
  teacher: string;
  subjects: number;
  submitted: number;
  total: number;
  percentage: number;
}

export function AcademicDirectorMarksMonitoring() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["academic-director-marks-monitoring"],
    queryFn: () => academicApi.getClasses({ take: 100 }),
  });

  const columns: Column<MarksRow>[] = [
    { key: "className", header: "Class", sortable: true },
    { key: "teacher", header: "Homeroom Teacher", sortable: true },
    { key: "subjects", header: "Total Subjects", align: "center" },
    { key: "submitted", header: "Submitted", align: "center" },
    { key: "total", header: "Total Marks", align: "center" },
    {
      key: "percentage",
      header: "Completion %",
      align: "center",
      render: (value) => {
        const pct = Number(value);
        return (
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 min-w-[60px]">
              <div
                className={cn(
                  "h-2 rounded-full",
                  pct >= 100
                    ? "bg-green-500"
                    : pct >= 50
                    ? "bg-amber-400"
                    : "bg-red-400"
                )}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
            <span className="text-xs font-medium">{pct}%</span>
          </div>
        );
      },
    },
  ];

  const rows: MarksRow[] = (data?.data ?? []).map((cls: any) => ({
    id: cls.id,
    className: cls.name ?? "—",
    teacher: cls.homeroomTeacher
      ? `${cls.homeroomTeacher.user?.firstName ?? ""} ${cls.homeroomTeacher.user?.lastName ?? ""}`.trim()
      : "—",
    subjects: cls._count?.classSubjects ?? 0,
    submitted: 0,
    total: cls._count?.classSubjects ?? 0,
    percentage: 0,
  }));

  if (isLoading) return <LoadingState message="Loading marks status..." />;
  if (error) return <ErrorState message="Failed to load marks monitoring data" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Monitoring"
        description="Track marks submission progress per class"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No class data"
          description="Marks submission status per class will appear here"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No data available"
        />
      )}
    </div>
  );
}
