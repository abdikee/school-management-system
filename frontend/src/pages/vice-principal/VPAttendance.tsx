import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { attendanceApi } from "@/services/api";

interface ClassAttendanceRow {
  id: string;
  className: string;
  teacher: string;
  present: number;
  absent: number;
  rate: string;
}

export function VPAttendance() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["vp-attendance-overview"],
    queryFn: () => attendanceApi.getAttendanceSessions({ take: 100 }),
  });

  const columns: Column<ClassAttendanceRow>[] = [
    { key: "className", header: "Class", sortable: true },
    { key: "teacher", header: "Teacher", sortable: true },
    { key: "present", header: "Present", align: "center" },
    { key: "absent", header: "Absent", align: "center" },
    { key: "rate", header: "Attendance Rate", align: "center" },
  ];

  const records = Array.isArray((data as any)?.data) ? (data as any).data : [];

  const rows: ClassAttendanceRow[] = records.map((s: any) => {
    const present = s.presentCount ?? 0;
    const absent = s.absentCount ?? 0;
    const total = present + absent;
    return {
      id: s.id,
      className: s.class?.name ?? s.classSubject?.class?.name ?? "—",
      teacher: s.teacher
        ? `${s.teacher.user?.firstName ?? ""} ${s.teacher.user?.lastName ?? ""}`.trim()
        : "—",
      present,
      absent,
      rate: total > 0 ? `${Math.round((present / total) * 100)}%` : "—",
    };
  });

  if (isLoading) return <LoadingState message="Loading attendance overview..." />;
  if (error) return <ErrorState message="Failed to load attendance data" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Overview"
        description="School-wide attendance summary for today"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No attendance data for today"
          description="Class attendance sessions will appear here"
          illustration="calendar"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No attendance data"
        />
      )}
    </div>
  );
}
