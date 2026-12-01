import { useQuery } from "@tanstack/react-query";
import { attendanceApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Clock, TrendingUp } from "lucide-react";
import type { AttendanceStatus } from "@/types/api";

interface AttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
  subject?: { name: string };
  session?: { startTime: string; endTime: string };
  teacher?: { user?: { firstName: string; lastName: string } };
}

const statusConfig: Record<AttendanceStatus, { label: string; variant: "default" | "destructive" | "secondary" | "outline" }> = {
  PRESENT: { label: "Present", variant: "default" },
  ABSENT: { label: "Absent", variant: "destructive" },
  LATE: { label: "Late", variant: "secondary" },
  EXCUSED: { label: "Excused", variant: "outline" },
};

const columns: Column<AttendanceRecord>[] = [
  {
    key: "date",
    header: "Date",
    sortable: true,
    accessor: (row) => new Date(row.date).toLocaleDateString(undefined, { dateStyle: "medium" }),
  },
  {
    key: "subject",
    header: "Subject",
    accessor: (row) => row.subject?.name ?? "—",
  },
  {
    key: "session",
    header: "Session",
    accessor: (row) =>
      row.session
        ? `${row.session.startTime} – ${row.session.endTime}`
        : "—",
  },
  {
    key: "status",
    header: "Status",
    sortable: true,
    accessor: (row) => {
      const cfg = statusConfig[row.status] ?? { label: row.status, variant: "secondary" as const };
      return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
    },
  },
  {
    key: "teacher",
    header: "Teacher",
    accessor: (row) => {
      const u = row.teacher?.user;
      return u ? `${u.firstName} ${u.lastName}` : "—";
    },
  },
];

export function StudentAttendance() {
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });

  const studentId = profile?.student?.id ?? (profile as any)?.data?.student?.id;

  const {
    data: attendanceData,
    isLoading: attendanceLoading,
    isError: attendanceError,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: ["student-attendance", studentId],
    queryFn: () =>
      attendanceApi.getAttendances({ studentId, take: 200 }),
    enabled: !!studentId,
  });

  const isLoading = profileLoading || (!!studentId && attendanceLoading);
  const isError = profileError || attendanceError;

  if (isLoading) return <LoadingState message="Loading attendance records..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load attendance records. Please try again."
        onRetry={() => { refetchProfile(); refetchAttendance(); }}
      />
    );
  }

  const records: AttendanceRecord[] =
    attendanceData?.data ?? attendanceData ?? [];

  // Summary stats
  const total = records.length;
  const present = records.filter((r) => r.status === "PRESENT").length;
  const absent = records.filter((r) => r.status === "ABSENT").length;
  const late = records.filter((r) => r.status === "LATE").length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Your attendance records across all subjects"
      />

      {/* Summary stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Sessions"
          value={total}
          icon={<Clock className="h-5 w-5 text-blue-600" />}
          color="blue"
        />
        <StatCard
          label="Present"
          value={present}
          icon={<CheckCircle className="h-5 w-5 text-green-600" />}
          color="green"
        />
        <StatCard
          label="Absent"
          value={absent}
          icon={<XCircle className="h-5 w-5 text-red-600" />}
          color="red"
        />
        <StatCard
          label="Attendance Rate"
          value={`${rate}%`}
          icon={<TrendingUp className="h-5 w-5 text-amber-600" />}
          color="amber"
        />
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="No attendance records"
          description="Your attendance records will appear here once teachers start marking attendance."
          illustration="calendar"
        />
      ) : (
        <DataTable<AttendanceRecord>
          data={records}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchable
          searchPlaceholder="Search by subject or status..."
          emptyMessage="No matching attendance records"
        />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: "blue" | "green" | "red" | "amber";
}) {
  const bg: Record<string, string> = {
    blue: "bg-blue-50 dark:bg-blue-900/20",
    green: "bg-green-50 dark:bg-green-900/20",
    red: "bg-red-50 dark:bg-red-900/20",
    amber: "bg-amber-50 dark:bg-amber-900/20",
  };
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-4">
        <div className={`rounded-lg p-2.5 ${bg[color]}`}>{icon}</div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
