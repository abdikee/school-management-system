import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState("PRESENT");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [notes, setNotes] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["hr-staff-attendance"],
    queryFn: () => attendanceApi.getStaffAttendances({ take: 100 }),
  });
  const { data: employeesData } = useQuery({
    queryKey: ["attendance", "staff", "employees"],
    queryFn: () => attendanceApi.getStaffEmployees(),
  });
  const recordMutation = useMutation({
    mutationFn: () => attendanceApi.recordStaffAttendance({
      employeeId,
      date,
      status,
      checkIn: checkIn ? new Date(checkIn).toISOString() : undefined,
      checkOut: checkOut ? new Date(checkOut).toISOString() : undefined,
      notes: notes || undefined,
    }),
    onSuccess: () => {
      toast.success("Staff attendance recorded");
      queryClient.invalidateQueries({ queryKey: ["hr-staff-attendance"] });
      setDialogOpen(false);
      setEmployeeId("");
      setCheckIn("");
      setCheckOut("");
      setNotes("");
    },
    onError: (mutationError: any) => {
      toast.error(mutationError?.response?.data?.message || "Failed to record staff attendance");
    },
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
        action={<Button onClick={() => setDialogOpen(true)}>Record attendance</Button>}
      />
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record staff attendance</DialogTitle>
            <DialogDescription>Record a staff member's attendance for a date.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              recordMutation.mutate();
            }}
          >
            <label className="block space-y-1 text-sm font-medium">
              Employee
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                required
              >
                <option value="">Select an employee</option>
                {(employeesData?.data ?? []).map((employee: any) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.firstName} {employee.lastName} ({employee.employeeNumber})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Date
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              Status
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EXCUSED">Excused</option>
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium">
                Check-in
                <Input type="datetime-local" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Check-out
                <Input type="datetime-local" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} />
              </label>
            </div>
            <label className="block space-y-1 text-sm font-medium">
              Notes
              <Input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!employeeId || recordMutation.isPending}>
                {recordMutation.isPending ? "Saving..." : "Record"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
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