import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { attendanceApi } from "@/services/api";

interface StaffAttendanceRow {
  id: string;
  staffName: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: string;
}

export function HRAttendance() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["hr-staff-attendance"],
    queryFn: () => attendanceApi.getStaffAttendances({ take: 100 }),
  });

  const columns: Column<StaffAttendanceRow>[] = [
    { key: "staffName", header: "Staff Name", sortable: true },
    { key: "date", header: "Date", sortable: true },
    { key: "checkIn", header: "Check-In", align: "center" },
    { key: "checkOut", header: "Check-Out", align: "center" },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "present" ? "active" : value === "absent" ? "error" : value === "late" ? "warning" : "default"}
          label={value}
        />
      ),
    },
  ];

  const records = Array.isArray((data as any)?.data) ? (data as any).data : [];

  const rows: StaffAttendanceRow[] = records.map((s: any) => ({
    id: s.id,
    staffName: s.employee
      ? `${s.employee.user?.firstName ?? ""} ${s.employee.user?.lastName ?? ""}`.trim()
      : "—",
    date: s.date ? new Date(s.date).toLocaleDateString() : "—",
    checkIn: s.checkIn || "—",
    checkOut: s.checkOut || "—",
    status: s.status?.toLowerCase() || "—",
  }));

  if (isLoading) return <LoadingState message="Loading staff attendance..." />;
  if (error) return <ErrorState message="Failed to load staff attendance" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Attendance"
        description="Daily attendance records for all staff members"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="Staff attendance records will appear here"
          illustration="calendar"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search staff..."
          emptyMessage="No records found"
        />
      )}
    </div>
  );
}