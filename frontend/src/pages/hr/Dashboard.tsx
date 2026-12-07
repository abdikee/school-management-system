import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Calendar, ClipboardList, DollarSign, Users, UserCheck } from "lucide-react";
import { attendanceApi } from "@/services/api";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

function leaveVariant(s: string): "pending" | "active" | "error" | "inactive" {
  const u = s.toUpperCase();
  if (u === "PENDING") return "pending";
  if (u === "APPROVED") return "active";
  if (u === "REJECTED") return "error";
  return "inactive";
}

function attendanceVariant(s: string): "active" | "error" | "warning" | "info" {
  if (s === "PRESENT") return "active";
  if (s === "ABSENT") return "error";
  if (s === "LATE") return "warning";
  return "info";
}

export function HRDashboard() {
  const today = new Date().toISOString().slice(0, 10);

  const todayAtt = useQuery({
    queryKey: ["hr-staff-attendance-today", today],
    queryFn: () => attendanceApi.getStaffAttendances({ date: today, take: 100 }),
    staleTime: 60_000,
  });
  const employees = useQuery({
    queryKey: ["hr-staff-employees"],
    queryFn: () => attendanceApi.getStaffEmployees(),
    staleTime: 120_000,
  });
  const pendingLeave = useQuery({
    queryKey: ["hr-leave-pending"],
    queryFn: () => attendanceApi.getLeaveRequests({ status: "PENDING", take: 10 }),
    staleTime: 60_000,
  });
  const recentLeave = useQuery({
    queryKey: ["hr-leave-recent"],
    queryFn: () => attendanceApi.getLeaveRequests({ take: 10 }),
    staleTime: 60_000,
  });

  if (todayAtt.isLoading && employees.isLoading) return <LoadingState message="Loading HR dashboard…" />;
  if (todayAtt.error && employees.error) return <ErrorState message="Could not load HR data." onRetry={() => { void todayAtt.refetch(); void employees.refetch(); }} />;

  const staffList: any[] = Array.isArray(employees.data) ? employees.data : (employees.data as any)?.data ?? [];
  const totalEmployees = (employees.data as any)?.meta?.total ?? (employees.data as any)?.total ?? staffList.length;
  const attList: any[] = (todayAtt.data as any)?.data ?? (Array.isArray(todayAtt.data) ? todayAtt.data : []);
  const pendingLeaveList: any[] = (pendingLeave.data as any)?.data ?? (Array.isArray(pendingLeave.data) ? pendingLeave.data : []);
  const recentLeaveList: any[] = (recentLeave.data as any)?.data ?? (Array.isArray(recentLeave.data) ? recentLeave.data : []);
  const totalPendingLeave = (pendingLeave.data as any)?.meta?.total ?? pendingLeaveList.length;

  const present = attList.filter((a) => a.status === "PRESENT").length;
  const absent = attList.filter((a) => a.status === "ABSENT").length;
  const late = attList.filter((a) => a.status === "LATE").length;
  const attendanceRate = attList.length > 0 ? Math.round((present / attList.length) * 100) : null;

  const attPie = [
    { name: "Present", value: present },
    { name: "Absent", value: absent },
    { name: "Late", value: late },
    { name: "Excused", value: attList.filter((a) => a.status === "EXCUSED").length },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Human Resources"
        name="HR Dashboard"
        subtitle="Employee management, attendance, and leave"
        accentColor="from-cyan-700"
        onRefresh={() => { void todayAtt.refetch(); void pendingLeave.refetch(); void recentLeave.refetch(); }}
        isRefreshing={todayAtt.isFetching}
        icon={<Users className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Total employees" value={totalEmployees} icon={<Users className="h-5 w-5" />} color="emerald" />
        <MetricCard
          title="Present today"
          value={attList.length > 0 ? `${present} / ${attList.length}` : "No records"}
          subtitle={attendanceRate !== null ? `${attendanceRate}% attendance` : ""}
          icon={<UserCheck className="h-5 w-5" />}
          color="sky"
        />
        <MetricCard title="Pending leave" value={totalPendingLeave} subtitle="Awaiting review" icon={<Calendar className="h-5 w-5" />} color={totalPendingLeave > 0 ? "amber" : "emerald"} />
        <MetricCard title="Attendance rate" value={attendanceRate !== null ? `${attendanceRate}%` : "—"} subtitle="Today" icon={<ClipboardList className="h-5 w-5" />} color={attendanceRate !== null && attendanceRate >= 80 ? "emerald" : "rose"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Attendance pie */}
        <SectionCard title="Today's attendance breakdown" className="xl:col-span-2">
          {attPie.length === 0 ? (
            <EmptyList message="No attendance recorded today." />
          ) : (
            <>
              <PieChartComponent data={attPie} height={200} innerRadius={45} outerRadius={85} colors={["#16a34a", "#ef4444", "#f59e0b", "#0ea5e9"]} />
              {attendanceRate !== null && <ProgressBar value={attendanceRate} color="emerald" label={`${attendanceRate}% present`} className="mt-3" />}
            </>
          )}
        </SectionCard>

        {/* Today's list */}
        <SectionCard title="Staff attendance today" action={<Link to="/hr/attendance" className="text-sm font-medium text-cyan-600 hover:underline dark:text-cyan-400">Record</Link>} className="xl:col-span-3">
          {attList.length === 0 ? (
            <EmptyList message="No attendance recorded yet." />
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {attList.slice(0, 8).map((rec: any) => (
                <li key={rec.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-100 text-cyan-700 text-xs font-bold dark:bg-cyan-900/30 dark:text-cyan-300">
                      {(rec.employee?.user?.firstName ?? "?")[0]}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                        {rec.employee?.user?.firstName ?? "Staff"} {rec.employee?.user?.lastName ?? ""}
                      </p>
                      {rec.checkIn && <p className="text-xs text-slate-400">In: {rec.checkIn}{rec.checkOut ? ` · Out: ${rec.checkOut}` : ""}</p>}
                    </div>
                  </div>
                  <StatusBadge status={attendanceVariant(rec.status)} label={rec.status} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Pending leave */}
        <SectionCard title="Pending leave requests" action={<Link to="/hr/leave" className="text-sm font-medium text-cyan-600 hover:underline dark:text-cyan-400">All requests</Link>}>
          {pendingLeaveList.length === 0 ? (
            <EmptyList message="No pending leave requests." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingLeaveList.map((req: any) => (
                <li key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {req.employee?.user?.firstName ?? "Employee"} {req.employee?.user?.lastName ?? ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {req.type?.replace(/_/g, " ") ?? "Leave"} ·{" "}
                      <time dateTime={req.startDate}>{new Date(req.startDate).toLocaleDateString()}</time>–
                      <time dateTime={req.endDate}>{new Date(req.endDate).toLocaleDateString()}</time>
                    </p>
                  </div>
                  <StatusBadge status={leaveVariant(req.status)} label={req.status} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recent leave history */}
        <SectionCard title="Leave history" action={<Link to="/hr/leave" className="text-sm font-medium text-cyan-600 hover:underline dark:text-cyan-400">View all</Link>}>
          {recentLeaveList.length === 0 ? (
            <EmptyList message="No leave history." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentLeaveList.map((req: any) => (
                <li key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {req.employee?.user?.firstName ?? "Employee"} {req.employee?.user?.lastName ?? ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {req.type?.replace(/_/g, " ") ?? "Leave"} · <time dateTime={req.startDate}>{new Date(req.startDate).toLocaleDateString()}</time>
                    </p>
                  </div>
                  <StatusBadge status={leaveVariant(req.status)} label={req.status} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <QuickActionGrid
        actions={[
          { label: "Employees", description: "Manage staff records", href: "/hr/employees", icon: <Users className="h-5 w-5" />, color: "emerald" },
          { label: "Attendance", description: "Record & review", href: "/hr/attendance", icon: <ClipboardList className="h-5 w-5" />, color: "sky" },
          { label: "Leave", description: "Approve requests", href: "/hr/leave", icon: <Calendar className="h-5 w-5" />, color: "amber" },
          { label: "Payroll", description: "Salary management", href: "/hr/payroll", icon: <DollarSign className="h-5 w-5" />, color: "violet" },
        ]}
      />
    </div>
  );
}
