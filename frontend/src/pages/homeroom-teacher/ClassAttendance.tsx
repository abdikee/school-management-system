import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { attendanceApi } from "@/services/api";

interface AttendanceRow {
  id: string;
  date: string;
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: string;
}

export function HomeroomClassAttendance() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["homeroom-class-attendance"],
    queryFn: () => attendanceApi.getAttendanceSessions({ take: 100 }),
  });

  const columns: Column<AttendanceRow>[] = [
    { key: "date", header: "Date", sortable: true },
    { key: "total", header: "Total Students", align: "center" },
    { key: "present", header: "Present", align: "center" },
    { key: "absent", header: "Absent", align: "center" },
    { key: "late", header: "Late", align: "center" },
    { key: "rate", header: "Rate", align: "center" },
  ];

  const records = Array.isArray((data as any)?.data) ? (data as any).data : Array.isArray(data) ? data : [];

  const rows: AttendanceRow[] = records.map((s: any) => {
    const present = s.presentCount ?? 0;
    const absent = s.absentCount ?? 0;
    const late = s.lateCount ?? 0;
    const total = present + absent + late;
    return {
      id: s.id,
      date: s.date ? new Date(s.date).toLocaleDateString() : "—",
      total,
      present,
      absent,
      late,
      rate: total > 0 ? `${Math.round((present / total) * 100)}%` : "—",
    };
  });

  if (isLoading) return <LoadingState message="Loading attendance..." />;
  if (error) return <ErrorState message="Failed to load attendance records" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Class Attendance"
        description="Daily attendance records for your homeroom class"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="Class attendance records will appear here"
          illustration="calendar"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No attendance records found"
        />
      )}
    </div>
  );
}
