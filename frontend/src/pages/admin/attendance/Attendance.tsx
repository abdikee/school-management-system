"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { attendanceApi, academicApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, Calendar, Users, Clock, CheckCircle, XCircle, MinusCircle, AlertCircle, Loader2, Download, Settings } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/useToast";
import { Class, Student, UserRole, AttendanceStatus } from "@/types/api";
import { useAttendanceRecords, useCreateAttendanceSession, useBulkRecordAttendance, useAttendanceSessions, useAttendanceClassReport, useAttendanceStudentReport, useAttendanceStats, useLowAttendanceAlerts, useAttendanceSettings, useUpdateAttendanceSettings, useRecordStaffAttendance, useStaffAttendances, useUpdateStaffAttendance, useDeleteStaffAttendance, useAttendanceLeaveRequests, useCreateAttendanceLeaveRequest, useMyAttendanceLeaveRequests, useCloseAttendanceSession, useLockAttendanceSession, useReopenAttendanceSession, useCorrections, useReviewCorrection, useRequestCorrection, useReviewAttendanceLeaveRequest } from "@/hooks/useAttendance";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/context/AuthContext";

interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  date: string;
  status: AttendanceStatus;
  recordedBy: string;
  period?: string;
  note?: string;
}

interface StaffAttendanceRow {
  id: string;
  employeeName: string;
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  notes: string;
}

interface LeaveRequestRow {
  id: string;
  employeeName: string;
  type: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: string;
  reason: string;
  rejectionReason: string;
}

interface CorrectionRow {
  id: string;
  studentName: string;
  className: string;
  date: string;
  previousStatus: string;
  requestedStatus: string;
  reason: string;
  status: string;
  requestedBy: string;
  reviewedBy: string;
  reviewedAt: string;
  reviewNotes: string;
}

const statusColors = {
  PRESENT: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  ABSENT: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  LATE: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  EXCUSED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const statusIcons = {
  PRESENT: <CheckCircle className="h-4 w-4" />,
  ABSENT: <XCircle className="h-4 w-4" />,
  LATE: <Clock className="h-4 w-4" />,
  EXCUSED: <MinusCircle className="h-4 w-4" />,
};

const columns: Column<AttendanceRecord>[] = [
  { key: "date", header: "Date", sortable: true },
  { key: "studentName", header: "Student" },
  { key: "className", header: "Class" },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value as keyof typeof statusColors]}`}>
        {statusIcons[value as keyof typeof statusIcons]}
        {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
      </span>
    ),
  },
  { key: "period", header: "Period" },
  { key: "recordedBy", header: "Recorded By" },
  { key: "note", header: "Note" },
];

export function AdminAttendancePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [correctionRecord, setCorrectionRecord] = useState<AttendanceRecord | null>(null);
  const [requestedStatus, setRequestedStatus] = useState<AttendanceStatus>("PRESENT");
  const [correctionReason, setCorrectionReason] = useState("");
  const [activeTab, setActiveTab] = useState("records");
  const [reopenSessionId, setReopenSessionId] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [reportPeriod, setReportPeriod] = useState<"daily" | "monthly" | "semester">("daily");
  const [reportDate, setReportDate] = useState(new Date().toISOString().slice(0, 10));
  const [semesterStart, setSemesterStart] = useState("");
  const [semesterEnd, setSemesterEnd] = useState("");
  const [formData, setFormData] = useState({
    studentId: "",
    classId: "",
    date: new Date().toISOString().split("T")[0],
    status: "PRESENT" as AttendanceStatus,
    period: "1st Period",
    note: "",
  });
  const schoolId = useAuthStore((state) => state.user?.schoolId ?? "");
  const [attendanceThreshold, setAttendanceThreshold] = useState(75);

  // ============================================
  // DATA FETCHING
  // ============================================
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ["admin-classes"],
    queryFn: () => academicApi.getClasses({ take: 100 }),
  });

  const { data: sessionsData, isLoading: sessionsLoading } = useAttendanceSessions({
    skip: 0,
    take: 10,
    classId: classFilter !== "all" ? classFilter : undefined,
    dateFrom: dateFilter || undefined,
  });

  const { data: attendanceData, isLoading: attendanceLoading } = useAttendanceRecords({
    skip: 0,
    take: 50,
    classId: classFilter !== "all" ? classFilter : undefined,
    date: dateFilter || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const monthParts = reportDate.split("-").map(Number);
  const monthEndDay = new Date(monthParts[0], monthParts[1], 0).getDate();
  const reportDateFrom = reportPeriod === "daily"
    ? reportDate
    : reportPeriod === "monthly"
      ? `${reportDate.slice(0, 7)}-01`
      : semesterStart || undefined;
  const reportDateTo = reportPeriod === "daily"
    ? reportDate
    : reportPeriod === "monthly"
      ? `${reportDate.slice(0, 7)}-${String(monthEndDay).padStart(2, "0")}`
      : semesterEnd || undefined;
  const reportReady = reportPeriod !== "semester" ||
    Boolean(semesterStart && semesterEnd && semesterStart <= semesterEnd);

  const { data: classReportData } = useAttendanceClassReport(
    reportReady && classFilter !== "all" ? classFilter : "",
    {
    dateFrom: reportDateFrom,
    dateTo: reportDateTo,
    },
  );

  const { data: statsData } = useAttendanceStats({
    classId: classFilter !== "all" ? classFilter : undefined,
    dateFrom: reportDateFrom,
    dateTo: reportDateTo,
  });

  const { data: lowAttendanceData } = useLowAttendanceAlerts({
    classId: classFilter !== "all" ? classFilter : undefined,
    dateFrom: reportDateFrom,
    dateTo: reportDateTo,
  });

  const { data: settingsData } = useAttendanceSettings(schoolId);
  const updateSettingsMutation = useUpdateAttendanceSettings();
  const settings = settingsData?.data;

  useEffect(() => {
    if (settings?.lowAttendanceThreshold !== undefined) {
      setAttendanceThreshold(settings.lowAttendanceThreshold);
    }
  }, [settings?.lowAttendanceThreshold]);

  const updateAttendanceSetting = (data: {
    subjectAttendanceEnabled?: boolean;
    notifyParentOnAbsence?: boolean;
    notifyParentOnLate?: boolean;
    lowAttendanceThreshold?: number;
    autoLockOnClose?: boolean;
  }) => {
    if (!schoolId) {
      toast("School is not assigned to this account");
      return;
    }
    updateSettingsMutation.mutate({
      schoolId,
      data,
    });
  };

  // ============================================
  // MUTATIONS
  // ============================================
  const createSessionMutation = useCreateAttendanceSession();
  const bulkRecordMutation = useBulkRecordAttendance();
  const closeSessionMutation = useCloseAttendanceSession();
  const lockSessionMutation = useLockAttendanceSession();
  const reopenSessionMutation = useReopenAttendanceSession();
  const requestCorrectionMutation = useRequestCorrection();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRecord) {
      // Update would need a separate mutation - for now just toast
      toast("Attendance updated", { description: `Record for ${formData.studentId} has been updated.` });
    } else {
      bulkRecordMutation.mutate({
        classId: formData.classId,
        subjectId: undefined,
        date: formData.date,
        records: [{
          studentId: formData.studentId,
          status: formData.status,
          checkInTime: undefined,
          checkOutTime: undefined,
          notes: formData.note,
        }],
        recordedById: "", // Will be filled by backend from current user
      });
      toast("Attendance recorded", { description: `Attendance for ${formData.studentId} has been recorded.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ studentId: "", classId: "", date: new Date().toISOString().split("T")[0], status: "PRESENT", period: "1st Period", note: "" });
    setEditingRecord(null);
  };

  const handleEdit = (record: AttendanceRecord) => {
    setCorrectionRecord(record);
    setRequestedStatus(record.status === "PRESENT" ? "ABSENT" : "PRESENT");
    setCorrectionReason("");
  };

  const stats = [
    { label: "Present", value: statsData?.data?.present || classReportData?.data?.summary?.present || 0, color: "text-green-600", icon: <CheckCircle className="h-5 w-5" /> },
    { label: "Absent", value: statsData?.data?.absent || classReportData?.data?.summary?.absent || 0, color: "text-red-600", icon: <XCircle className="h-5 w-5" /> },
    { label: "Late", value: statsData?.data?.late || classReportData?.data?.summary?.late || 0, color: "text-amber-600", icon: <Clock className="h-5 w-5" /> },
    { label: "Excused", value: statsData?.data?.excused || classReportData?.data?.summary?.excused || 0, color: "text-blue-600", icon: <MinusCircle className="h-5 w-5" /> },
  ];

  const filteredAttendance = (attendanceData?.data || []).map((a: any) => ({
    id: a.id,
    studentId: a.studentId,
    studentName: a.student?.user ? `${a.student.user.firstName} ${a.student.user.lastName}` : "Unknown",
    className: a.class?.name || "Unknown",
    date: formatDate(a.date),
    status: a.status,
    recordedBy: a.recordedBy?.user ? `${a.recordedBy.user.firstName} ${a.recordedBy.user.lastName}` : "Unknown",
    period: a.session?.subject ? `${a.session.subject.name} (${a.session.startTime}-${a.session.endTime})` : a.period,
    note: a.notes,
  })).filter((a: AttendanceRecord) => {
    const matchesSearch = a.studentName.toLowerCase().includes(search.toLowerCase());
    const matchesDate = !dateFilter || a.date === dateFilter;
    const matchesClass = classFilter === "all" || a.className === classFilter;
    const matchesStatus = statusFilter === "all" || a.status === statusFilter;
    return matchesSearch && matchesDate && matchesClass && matchesStatus;
  });

  const renderTabContent = () => {
    switch (activeTab) {
      case "records":
        return renderRecordsTab();
      case "reports":
        return renderReportsTab();
      case "sessions":
        return renderSessionsTab();
      case "staff":
        return renderStaffTab();
      case "leave":
        return renderLeaveTab();
      case "corrections":
        return renderCorrectionsTab();
      case "settings":
        return renderSettingsTab();
    }
  };

  const renderSessionsTab = () => (
    <div className="space-y-6">
      <PageHeader title="Attendance Sessions" description="Review, lock, and authorize reopening of attendance sessions" />
      {sessionsLoading ? (
        <p role="status">Loading attendance sessions...</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Teacher</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Lock</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(sessionsData?.data ?? []).map((session: any) => (
                <TableRow key={session.id}>
                  <TableCell>{formatDate(session.date)}</TableCell>
                  <TableCell>{session.class?.name ?? "—"}</TableCell>
                  <TableCell>{session.subject?.name ?? "General"}</TableCell>
                  <TableCell>
                    {session.teacher?.user
                      ? `${session.teacher.user.firstName} ${session.teacher.user.lastName}`
                      : "—"}
                  </TableCell>
                  <TableCell>{session.status}</TableCell>
                  <TableCell>{session.isLocked ? "Locked" : "Unlocked"}</TableCell>
                  <TableCell>
                    {session.status === "OPEN" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={closeSessionMutation.isPending}
                        onClick={() => closeSessionMutation.mutate(session.id)}
                      >
                        Close
                      </Button>
                    )}
                    {session.status === "CLOSED" && !session.isLocked && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={lockSessionMutation.isPending}
                        onClick={() => lockSessionMutation.mutate(session.id)}
                      >
                        Lock
                      </Button>
                    )}
                    {session.status === "CLOSED" && session.isLocked && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReopenSessionId(session.id)}
                      >
                        Reopen
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!(sessionsData?.data ?? []).length && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No attendance sessions found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
      <Dialog
        open={Boolean(reopenSessionId)}
        onOpenChange={(open) => {
          if (!open) {
            setReopenSessionId("");
            setReopenReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen attendance session</DialogTitle>
            <DialogDescription>Provide a reason. The action will be recorded in the audit history.</DialogDescription>
          </DialogHeader>
          <Label htmlFor="reopen-reason">Reason</Label>
          <Input
            id="reopen-reason"
            value={reopenReason}
            onChange={(event) => setReopenReason(event.target.value)}
            maxLength={500}
            required
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReopenSessionId("");
                setReopenReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={!reopenReason.trim() || reopenSessionMutation.isPending}
              onClick={() => {
                reopenSessionMutation.mutate(
                  { id: reopenSessionId, reason: reopenReason.trim() },
                  {
                    onSuccess: () => {
                      toast("Attendance session reopened");
                      setReopenSessionId("");
                      setReopenReason("");
                    },
                    onError: () => toast("Failed to reopen attendance session"),
                  },
                );
              }}
            >
              Reopen session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderRecordsTab = () => (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Records"
        description="Monitor and manage student attendance records"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Record Attendance
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingRecord ? "Edit Attendance" : "Record Attendance"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Student"
                    name="studentId"
                    value={formData.studentId}
                    onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                    required
                    placeholder="Student ID"
                  />
                  <FormField
                    label="Class"
                    name="classId"
                    type="select"
                    value={formData.classId}
                    onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                    required
                    options={classesData?.data?.map((c: Class) => ({ value: c.id, label: c.name })) || []}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Date"
                    name="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                  <FormField
                    label="Period"
                    name="period"
                    type="select"
                    value={formData.period}
                    onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                    required
                    options={[
                      { value: "1st Period", label: "1st Period" },
                      { value: "2nd Period", label: "2nd Period" },
                      { value: "3rd Period", label: "3rd Period" },
                      { value: "4th Period", label: "4th Period" },
                      { value: "5th Period", label: "5th Period" },
                      { value: "6th Period", label: "6th Period" },
                    ]}
                  />
                </div>
                <FormField
                  label="Status"
                  name="status"
                  type="select"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as AttendanceStatus })}
                  required
                  options={[
                    { value: "PRESENT", label: "Present" },
                    { value: "ABSENT", label: "Absent" },
                    { value: "LATE", label: "Late" },
                    { value: "EXCUSED", label: "Excused" },
                  ]}
                />
                <FormField
                  label="Note"
                  name="note"
                  type="textarea"
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  placeholder="Optional note"
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={bulkRecordMutation.isPending}>
                    {bulkRecordMutation.isPending ? "Saving..." : (editingRecord ? "Update" : "Record")}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-4">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-gray-100 dark:bg-gray-800 ${stat.color}`}>
                {stat.icon}
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search attendance..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-40"
            />
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classesData?.data?.map((c: Class) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="PRESENT">Present</SelectItem>
                <SelectItem value="ABSENT">Absent</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="EXCUSED">Excused</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredAttendance}
          columns={columns}
          keyExtractor={(row) => row.id}
          actions={(row) => (
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                aria-label={`Request correction for ${row.studentName}`}
                onClick={() => handleEdit(row)}
              >
                <Edit className="h-4 w-4" />
                <span className="ml-1">Correction</span>
              </Button>
            </div>
          )}
          pagination={{
            page: 1,
            pageSize: 10,
            total: filteredAttendance.length,
            onPageChange: () => {},
            onPageSizeChange: () => {},
            pageSizeOptions: [10, 25, 50, 100],
          }}
          emptyMessage="No attendance records found"
          loading={attendanceLoading}
        />
      </div>
    </div>
  );

  const renderReportsTab = () => (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Reports"
        description="View attendance summaries and analytics"
        action={
          <div className="flex gap-2">
            <Button variant="outline" className="flex items-center gap-2" disabled={!classFilter || classFilter === "all"}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
        <div className="w-48">
          <label className="mb-1 block text-sm font-medium">Report period</label>
          <Select value={reportPeriod} onValueChange={(value) => setReportPeriod(value as typeof reportPeriod)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="semester">Semester date range</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {reportPeriod !== "semester" ? (
          <div className="w-48">
            <label className="mb-1 block text-sm font-medium">{reportPeriod === "daily" ? "Date" : "Month"}</label>
            <Input
              type={reportPeriod === "daily" ? "date" : "month"}
              value={reportPeriod === "daily" ? reportDate : reportDate.slice(0, 7)}
              onChange={(event) => {
                const next = event.target.value;
                if (next) setReportDate(reportPeriod === "daily" ? next : `${next}-01`);
              }}
            />
          </div>
        ) : (
          <>
            <div className="w-48">
              <label className="mb-1 block text-sm font-medium">Semester start</label>
              <Input type="date" value={semesterStart} onChange={(event) => setSemesterStart(event.target.value)} />
            </div>
            <div className="w-48">
              <label className="mb-1 block text-sm font-medium">Semester end</label>
              <Input type="date" value={semesterEnd} onChange={(event) => setSemesterEnd(event.target.value)} />
            </div>
          </>
        )}
      </div>

      {classFilter && classFilter !== "all" && classReportData?.data && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Class Attendance Summary</h3>
          <div className="grid gap-4 md:grid-cols-5">
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
              <p className="text-sm text-green-700 dark:text-green-300">Present</p>
              <p className="text-3xl font-bold text-green-600">{classReportData.data.summary.present}</p>
            </div>
            <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
              <p className="text-sm text-red-700 dark:text-red-300">Absent</p>
              <p className="text-3xl font-bold text-red-600">{classReportData.data.summary.absent}</p>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg">
              <p className="text-sm text-amber-700 dark:text-amber-300">Late</p>
              <p className="text-3xl font-bold text-amber-600">{classReportData.data.summary.late}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
              <p className="text-sm text-blue-700 dark:text-blue-300">Excused</p>
              <p className="text-3xl font-bold text-blue-600">{classReportData.data.summary.excused}</p>
            </div>
            <div className="bg-primary/10 p-4 rounded-lg">
              <p className="text-sm text-primary">Attendance Rate</p>
              <p className="text-3xl font-bold text-primary">{classReportData.data.summary.attendanceRate.toFixed(1)}%</p>
            </div>
          </div>
        </div>
      )}

      {reportPeriod === "semester" && !reportReady && (
        <p role="alert" className="text-sm text-destructive">
          Select a valid semester start and end date.
        </p>
      )}

      {classReportData?.data?.studentSummaries?.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Present</TableHead>
                <TableHead>Absent</TableHead>
                <TableHead>Late</TableHead>
                <TableHead>Excused</TableHead>
                <TableHead>Attendance Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classReportData.data.studentSummaries.map((summary: any) => (
                <TableRow key={summary.student.id}>
                  <TableCell>
                    {summary.student.user?.firstName} {summary.student.user?.lastName}
                  </TableCell>
                  <TableCell>{summary.present}</TableCell>
                  <TableCell>{summary.absent}</TableCell>
                  <TableCell>{summary.late}</TableCell>
                  <TableCell>{summary.excused}</TableCell>
                  <TableCell>{summary.attendanceRate.toFixed(1)}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {(lowAttendanceData?.data?.alerts ?? []).length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Low Attendance Alerts</h3>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Attendance Rate</TableHead>
                  <TableHead>Total Sessions</TableHead>
                  <TableHead>Absent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowAttendanceData.data.alerts.map((alert: any) => (
                  <TableRow key={alert.student.id}>
                    <TableCell className="font-medium">{alert.student.user?.firstName} {alert.student.user?.lastName}</TableCell>
                    <TableCell>{alert.student.class?.name}</TableCell>
                    <TableCell className="text-red-600 font-medium">{alert.attendanceRate.toFixed(1)}%</TableCell>
                    <TableCell>{alert.totalRecords}</TableCell>
                    <TableCell>{alert.absent}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );

  const renderStaffTab = () => {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [staffSearch, setStaffSearch] = useState("");
    const [staffDateFilter, setStaffDateFilter] = useState("");
    const [staffEmployeeFilter, setStaffEmployeeFilter] = useState("");
    const [staffStatusFilter, setStaffStatusFilter] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState<any>(null);
    const [formData, setFormData] = useState({
      employeeId: "",
      date: new Date().toISOString().split("T")[0],
      status: "PRESENT",
      checkIn: "",
      checkOut: "",
      notes: "",
    });

    const { data: staffData, isLoading: staffLoading } = useStaffAttendances({
      skip: (page - 1) * pageSize,
      take: pageSize,
      date: staffDateFilter || undefined,
      status: staffStatusFilter || undefined,
      employeeId: staffEmployeeFilter || undefined,
    });

    const { data: employeesData } = useQuery({
      queryKey: ["employees"],
      queryFn: () => attendanceApi.getStaffEmployees(),
    });

    const recordStaffMutation = useRecordStaffAttendance();
    const updateStaffMutation = useUpdateStaffAttendance();
    const deleteStaffMutation = useDeleteStaffAttendance();

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (editingStaff) {
        updateStaffMutation.mutate({
          id: editingStaff.id,
          data: {
            status: formData.status,
            checkIn: formData.checkIn || undefined,
            checkOut: formData.checkOut || undefined,
            notes: formData.notes || undefined,
          },
        });
        toast("Staff attendance updated");
      } else {
        recordStaffMutation.mutate({
          employeeId: formData.employeeId,
          date: formData.date,
          status: formData.status,
          checkIn: formData.checkIn || undefined,
          checkOut: formData.checkOut || undefined,
          notes: formData.notes || undefined,
        });
        toast("Staff attendance recorded");
      }
      setIsDialogOpen(false);
      resetForm();
    };

    const resetForm = () => {
      setFormData({ employeeId: "", date: new Date().toISOString().split("T")[0], status: "PRESENT", checkIn: "", checkOut: "", notes: "" });
      setEditingStaff(null);
    };

    const handleEdit = (record: any) => {
      setEditingStaff(record);
      setFormData({
        employeeId: record.employeeId,
        date: formatDate(record.date),
        status: record.status,
        checkIn: record.checkIn ? new Date(record.checkIn).toISOString().slice(0, 16) : "",
        checkOut: record.checkOut ? new Date(record.checkOut).toISOString().slice(0, 16) : "",
        notes: record.notes || "",
      });
      setIsDialogOpen(true);
    };

    const handleDelete = (id: string) => {
      if (confirm("Are you sure you want to delete this record?")) {
        deleteStaffMutation.mutate(id);
        toast("Record deleted");
      }
    };

    return (
      <div className="space-y-6">
        <PageHeader
          title="Staff Attendance"
          description="Manage staff attendance records"
          action={
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Record Staff Attendance
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editingStaff ? "Edit Staff Attendance" : "Record Staff Attendance"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <FormField
                    label="Employee"
                    name="employeeId"
                    type="select"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    required
                    options={employeesData?.data?.map((e: any) => ({ value: e.id, label: `${e.firstName} ${e.lastName} (${e.email})` })) || []}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Date"
                      name="date"
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      required
                    />
                    <FormField
                      label="Status"
                      name="status"
                      type="select"
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      required
                      options={[
                        { value: "PRESENT", label: "Present" },
                        { value: "ABSENT", label: "Absent" },
                        { value: "LATE", label: "Late" },
                        { value: "EXCUSED", label: "Excused" },
                      ]}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Check In"
                      name="checkIn"
                      type="datetime-local"
                      value={formData.checkIn}
                      onChange={(e) => setFormData({ ...formData, checkIn: e.target.value })}
                    />
                    <FormField
                      label="Check Out"
                      name="checkOut"
                      type="datetime-local"
                      value={formData.checkOut}
                      onChange={(e) => setFormData({ ...formData, checkOut: e.target.value })}
                    />
                  </div>
                  <FormField
                    label="Notes"
                    name="notes"
                    type="textarea"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Optional notes"
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={recordStaffMutation.isPending || updateStaffMutation.isPending}>
                      {(recordStaffMutation.isPending || updateStaffMutation.isPending) ? "Saving..." : (editingStaff ? "Update" : "Record")}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          }
        />

        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search staff..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <Input
                type="date"
                value={staffDateFilter}
                onChange={(e) => setStaffDateFilter(e.target.value)}
                className="w-40"
              />
              <Select value={staffEmployeeFilter} onValueChange={setStaffEmployeeFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Employees</SelectItem>
                  {employeesData?.data?.map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>{e.firstName} {e.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={staffStatusFilter} onValueChange={setStaffStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Status</SelectItem>
                  <SelectItem value="PRESENT">Present</SelectItem>
                  <SelectItem value="ABSENT">Absent</SelectItem>
                  <SelectItem value="LATE">Late</SelectItem>
                  <SelectItem value="EXCUSED">Excused</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DataTable<StaffAttendanceRow>
            data={(staffData?.data || []).map((s: any): StaffAttendanceRow => ({
              id: s.id,
              employeeName: s.employee?.user ? `${s.employee.user.firstName} ${s.employee.user.lastName}` : "Unknown",
              employeeId: s.employee?.employeeNumber || "",
              date: formatDate(s.date),
              status: s.status,
              checkIn: s.checkIn ? formatDate(s.checkIn) : "",
              checkOut: s.checkOut ? formatDate(s.checkOut) : "",
              notes: s.notes || "",
            }))}
            columns={[
              { key: "date", header: "Date", sortable: true },
              { key: "employeeName", header: "Employee" },
              { key: "employeeId", header: "Employee ID" },
              {
                key: "status",
                header: "Status",
                render: (value) => (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value as keyof typeof statusColors]}`}>
                    {statusIcons[value as keyof typeof statusIcons]}
                    {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
                  </span>
                ),
              },
              { key: "checkIn", header: "Check In" },
              { key: "checkOut", header: "Check Out" },
              { key: "notes", header: "Notes" },
            ]}
            keyExtractor={(row) => row.id}
            actions={(row) => (
              <div className="flex items-center justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => handleEdit(row)}>
                  <Edit className="h-4 w-4" />
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(row.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            )}
            pagination={{
              page,
              pageSize,
              total: staffData?.meta?.total || 0,
              onPageChange: setPage,
              onPageSizeChange: setPageSize,
              pageSizeOptions: [10, 25, 50, 100],
            }}
            emptyMessage="No staff attendance records found"
            loading={staffLoading}
          />
        </div>
      </div>
    );
  };

  const renderLeaveTab = () => {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [leaveSearch, setLeaveSearch] = useState("");
    const [leaveStatusFilter, setLeaveStatusFilter] = useState("");
    const [leaveTypeFilter, setLeaveTypeFilter] = useState("");
    const [leaveDateFromFilter, setLeaveDateFromFilter] = useState("");
    const [leaveDateToFilter, setLeaveDateToFilter] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingLeave, setEditingLeave] = useState<any>(null);
    const [formData, setFormData] = useState({
      employeeId: "",
      type: "ANNUAL",
      startDate: new Date().toISOString().split("T")[0],
      endDate: new Date().toISOString().split("T")[0],
      reason: "",
    });

    const { data: leaveData, isLoading: leaveLoading } = useAttendanceLeaveRequests({
      skip: (page - 1) * pageSize,
      take: pageSize,
      status: leaveStatusFilter || undefined,
      type: leaveTypeFilter || undefined,
      dateFrom: leaveDateFromFilter || undefined,
      dateTo: leaveDateToFilter || undefined,
    });

    const { data: employeesData } = useQuery({
      queryKey: ["employees"],
      queryFn: () => attendanceApi.getStaffEmployees(),
    });

    const createLeaveMutation = useCreateAttendanceLeaveRequest();
    const reviewLeaveMutation = useReviewAttendanceLeaveRequest();

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      createLeaveMutation.mutate({
        employeeId: formData.employeeId,
        type: formData.type,
        startDate: formData.startDate,
        endDate: formData.endDate,
        reason: formData.reason,
      });
      toast("Leave request created");
      setIsDialogOpen(false);
      resetForm();
    };

    const resetForm = () => {
      setFormData({ employeeId: "", type: "ANNUAL", startDate: new Date().toISOString().split("T")[0], endDate: new Date().toISOString().split("T")[0], reason: "" });
      setEditingLeave(null);
    };

    const handleReview = (id: string, status: "APPROVED" | "REJECTED", rejectionReason?: string) => {
      reviewLeaveMutation.mutate({ id, status, rejectionReason });
      toast(status === "APPROVED" ? "Leave request approved" : "Leave request rejected");
    };

    const leaveTypes = [
      { value: "ANNUAL", label: "Annual Leave" },
      { value: "SICK", label: "Sick Leave" },
      { value: "MATERNITY", label: "Maternity Leave" },
      { value: "PATERNITY", label: "Paternity Leave" },
      { value: "UNPAID", label: "Unpaid Leave" },
      { value: "OTHER", label: "Other" },
    ];

    const statusColors: Record<string, string> = {
      PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
      APPROVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    };

    return (
      <div className="space-y-6">
        <PageHeader
          title="Leave Requests"
          description="Review and manage staff leave requests"
          action={
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Leave Request
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Create Leave Request</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <FormField
                    label="Employee"
                    name="employeeId"
                    type="select"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    required
                    options={employeesData?.data?.map((e: any) => ({ value: e.id, label: `${e.firstName} ${e.lastName} (${e.email})` })) || []}
                  />
                  <FormField
                    label="Leave Type"
                    name="type"
                    type="select"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    required
                    options={leaveTypes}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Start Date"
                      name="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      required
                    />
                    <FormField
                      label="End Date"
                      name="endDate"
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      required
                    />
                  </div>
                  <FormField
                    label="Reason"
                    name="reason"
                    type="textarea"
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    required
                    placeholder="Reason for leave"
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createLeaveMutation.isPending}>
                      {createLeaveMutation.isPending ? "Creating..." : "Create"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          }
        />

        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search leave requests..."
                  value={leaveSearch}
                  onChange={(e) => setLeaveSearch(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <Input
                  type="date"
                  value={leaveDateFromFilter}
                  onChange={(e) => setLeaveDateFromFilter(e.target.value)}
                  className="w-40"
                  placeholder="From"
                />
                <Input
                  type="date"
                  value={leaveDateToFilter}
                  onChange={(e) => setLeaveDateToFilter(e.target.value)}
                  className="w-40"
                  placeholder="To"
                />
              </div>
              <Select value={leaveStatusFilter} onValueChange={setLeaveStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Status</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                </SelectContent>
              </Select>
              <Select value={leaveTypeFilter} onValueChange={setLeaveTypeFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Types</SelectItem>
                  {leaveTypes.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DataTable<LeaveRequestRow>
            data={(leaveData?.data || []).map((l: any): LeaveRequestRow => ({
              id: l.id,
              employeeName: l.employee?.user ? `${l.employee.user.firstName} ${l.employee.user.lastName}` : "Unknown",
              type: leaveTypes.find(t => t.value === l.type)?.label || l.type,
              startDate: formatDate(l.startDate),
              endDate: formatDate(l.endDate),
              totalDays: l.totalDays,
              status: l.status,
              reason: l.reason,
              rejectionReason: l.rejectionReason || "",
            }))}
            columns={[
              { key: "employeeName", header: "Employee" },
              { key: "type", header: "Type" },
              { key: "startDate", header: "Start Date", sortable: true },
              { key: "endDate", header: "End Date" },
              { key: "totalDays", header: "Days" },
              {
                key: "status",
                header: "Status",
                render: (value) => (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value] || "bg-gray-100 text-gray-800"}`}>
                    {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
                  </span>
                ),
              },
              { key: "reason", header: "Reason" },
            ]}
            keyExtractor={(row) => row.id}
            actions={(row) => (
              <div className="flex items-center justify-end gap-2">
                {row.status === "PENDING" && (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => handleReview(row.id, "APPROVED")}>
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => {
                      const reason = prompt("Rejection reason:");
                      if (reason) handleReview(row.id, "REJECTED", reason);
                    }}>
                      <XCircle className="h-4 w-4 text-red-600" />
                    </Button>
                  </>
                )}
              </div>
            )}
            pagination={{
              page,
              pageSize,
              total: leaveData?.meta?.total || 0,
              onPageChange: setPage,
              onPageSizeChange: setPageSize,
              pageSizeOptions: [10, 25, 50, 100],
            }}
            emptyMessage="No leave requests found"
            loading={leaveLoading}
          />
        </div>
      </div>
    );
  };

  const renderCorrectionsTab = () => {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [correctionSearch, setCorrectionSearch] = useState("");
    const [correctionStatusFilter, setCorrectionStatusFilter] = useState("");
    const [correctionDateFromFilter, setCorrectionDateFromFilter] = useState("");
    const [correctionDateToFilter, setCorrectionDateToFilter] = useState("");

    const { data: correctionsData, isLoading: correctionsLoading } = useCorrections({
      skip: (page - 1) * pageSize,
      take: pageSize,
      status: correctionStatusFilter || undefined,
      dateFrom: correctionDateFromFilter || undefined,
      dateTo: correctionDateToFilter || undefined,
    });

    const reviewCorrectionMutation = useReviewCorrection();

    const handleReview = (id: string, status: "APPROVED" | "REJECTED", reviewNotes?: string) => {
      reviewCorrectionMutation.mutate({ id, status, reviewNotes });
      toast(status === "APPROVED" ? "Correction approved" : "Correction rejected");
    };

    const statusColors: Record<string, string> = {
      PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
      APPROVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    };

    const statusOptions = [
      { value: "PRESENT", label: "Present" },
      { value: "ABSENT", label: "Absent" },
      { value: "LATE", label: "Late" },
      { value: "EXCUSED", label: "Excused" },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Attendance Corrections"
          description="Review and approve attendance correction requests"
        />

        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
            <div className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search corrections..."
                  value={correctionSearch}
                  onChange={(e) => setCorrectionSearch(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                <Input
                  type="date"
                  value={correctionDateFromFilter}
                  onChange={(e) => setCorrectionDateFromFilter(e.target.value)}
                  className="w-40"
                  placeholder="From"
                />
                <Input
                  type="date"
                  value={correctionDateToFilter}
                  onChange={(e) => setCorrectionDateToFilter(e.target.value)}
                  className="w-40"
                  placeholder="To"
                />
              </div>
              <Select value={correctionStatusFilter} onValueChange={setCorrectionStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Status</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DataTable<CorrectionRow>
            data={(correctionsData?.data || []).map((c: any): CorrectionRow => ({
              id: c.id,
              studentName: c.student?.user ? `${c.student.user.firstName} ${c.student.user.lastName}` : "Unknown",
              className: c.class?.name || "Unknown",
              date: formatDate(c.attendance?.date || c.createdAt),
              previousStatus: statusOptions.find(s => s.value === c.previousStatus)?.label || c.previousStatus,
              requestedStatus: statusOptions.find(s => s.value === c.requestedStatus)?.label || c.requestedStatus,
              reason: c.reason,
              status: c.status,
              requestedBy: c.requestedBy?.user ? `${c.requestedBy.user.firstName} ${c.requestedBy.user.lastName}` : "Unknown",
              reviewedBy: c.reviewedBy?.user ? `${c.reviewedBy.user.firstName} ${c.reviewedBy.user.lastName}` : "N/A",
              reviewedAt: c.reviewedAt ? formatDate(c.reviewedAt) : "N/A",
              reviewNotes: c.reviewNotes || "",
            }))}
            columns={[
              { key: "date", header: "Date", sortable: true },
              { key: "studentName", header: "Student" },
              { key: "className", header: "Class" },
              {
                key: "previousStatus",
                header: "Previous Status",
                render: (value) => (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value] || "bg-gray-100 text-gray-800"}`}>
                    {statusIcons[value as keyof typeof statusIcons] || value}
                    {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
                  </span>
                ),
              },
              {
                key: "requestedStatus",
                header: "Requested Status",
                render: (value) => (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value] || "bg-gray-100 text-gray-800"}`}>
                    {statusIcons[value as keyof typeof statusIcons] || value}
                    {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
                  </span>
                ),
              },
              { key: "reason", header: "Reason" },
              {
                key: "status",
                header: "Status",
                render: (value) => (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value] || "bg-gray-100 text-gray-800"}`}>
                    {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
                  </span>
                ),
              },
              { key: "requestedBy", header: "Requested By" },
              { key: "reviewedBy", header: "Reviewed By" },
              { key: "reviewedAt", header: "Reviewed At" },
            ]}
            keyExtractor={(row) => row.id}
            actions={(row) => (
              <div className="flex items-center justify-end gap-2">
                {row.status === "PENDING" && (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => {
                      const notes = prompt("Review notes (optional):");
                      handleReview(row.id, "APPROVED", notes || undefined);
                    }}>
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => {
                      const notes = prompt("Rejection reason:");
                      if (notes) handleReview(row.id, "REJECTED", notes);
                    }}>
                      <XCircle className="h-4 w-4 text-red-600" />
                    </Button>
                  </>
                )}
              </div>
            )}
            pagination={{
              page,
              pageSize,
              total: correctionsData?.meta?.total || 0,
              onPageChange: setPage,
              onPageSizeChange: setPageSize,
              pageSizeOptions: [10, 25, 50, 100],
            }}
            emptyMessage="No attendance corrections found"
            loading={correctionsLoading}
          />
        </div>
      </div>
    );
  };

  const renderSettingsTab = () => (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Settings"
        description="Configure attendance policies and notifications"
      />
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Subject-based Attendance</p>
              <p className="text-sm text-gray-500">Enable attendance tracking per subject/class period</p>
            </div>
            <Button
              variant="outline"
              onClick={() => updateAttendanceSetting({ subjectAttendanceEnabled: !settings?.subjectAttendanceEnabled })}
              disabled={updateSettingsMutation.isPending || !schoolId}
            >
              {settings?.subjectAttendanceEnabled ? "Enabled" : "Disabled"}
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Parent Notification on Absence</p>
              <p className="text-sm text-gray-500">Automatically notify parents when student is marked absent</p>
            </div>
            <Button
              variant="outline"
              onClick={() => updateAttendanceSetting({ notifyParentOnAbsence: !settings?.notifyParentOnAbsence })}
              disabled={updateSettingsMutation.isPending || !schoolId}
            >
              {settings?.notifyParentOnAbsence ? "Enabled" : "Disabled"}
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Parent Notification on Late</p>
              <p className="text-sm text-gray-500">Notify parents when student is marked late</p>
            </div>
            <Button
              variant="outline"
              onClick={() => updateAttendanceSetting({ notifyParentOnLate: !settings?.notifyParentOnLate })}
              disabled={updateSettingsMutation.isPending || !schoolId}
            >
              {settings?.notifyParentOnLate ? "Enabled" : "Disabled"}
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Low Attendance Threshold</p>
              <p className="text-sm text-gray-500">Percentage below which students are flagged</p>
            </div>
            <Input
              type="number"
              min={0}
              max={100}
              value={attendanceThreshold}
              onChange={(event) => setAttendanceThreshold(Number(event.target.value))}
              onBlur={() => {
                if (attendanceThreshold < 0 || attendanceThreshold > 100) {
                  toast("Threshold must be between 0 and 100");
                  setAttendanceThreshold(settings?.lowAttendanceThreshold ?? 75);
                  return;
                }
                updateAttendanceSetting({ lowAttendanceThreshold: attendanceThreshold });
              }}
              className="w-24"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Auto-lock on Session Close</p>
              <p className="text-sm text-gray-500">Automatically lock attendance sessions when closed</p>
            </div>
            <Button
              variant="outline"
              onClick={() => updateAttendanceSetting({ autoLockOnClose: !settings?.autoLockOnClose })}
              disabled={updateSettingsMutation.isPending || !schoolId}
            >
              {settings?.autoLockOnClose ? "Enabled" : "Disabled"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="records">Records</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="staff">Staff Attendance</TabsTrigger>
          <TabsTrigger value="leave">Leave Requests</TabsTrigger>
          <TabsTrigger value="corrections">Corrections</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {renderTabContent()}
      </Tabs>
      <Dialog
        open={Boolean(correctionRecord)}
        onOpenChange={(open) => {
          if (!open) {
            setCorrectionRecord(null);
            setCorrectionReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request attendance correction</DialogTitle>
            <DialogDescription>
              {correctionRecord
                ? `Current status for ${correctionRecord.studentName}: ${correctionRecord.status.toLowerCase()}.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <label className="block space-y-1 text-sm font-medium">
            Requested status
            <Select value={requestedStatus} onValueChange={(value) => setRequestedStatus(value as AttendanceStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PRESENT">Present</SelectItem>
                <SelectItem value="ABSENT">Absent</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="EXCUSED">Excused</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="block space-y-1 text-sm font-medium">
            Reason
            <Input
              value={correctionReason}
              onChange={(event) => setCorrectionReason(event.target.value)}
              maxLength={500}
              required
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCorrectionRecord(null)}>Cancel</Button>
            <Button
              disabled={!correctionRecord || !correctionReason.trim() || requestCorrectionMutation.isPending}
              onClick={() => {
                if (!correctionRecord) return;
                requestCorrectionMutation.mutate(
                  {
                    attendanceId: correctionRecord.id,
                    data: { requestedStatus, reason: correctionReason.trim() },
                  },
                  {
                    onSuccess: () => {
                      toast("Correction request submitted");
                      setCorrectionRecord(null);
                      setCorrectionReason("");
                    },
                    onError: () => toast("Failed to submit correction request"),
                  },
                );
              }}
            >
              Submit request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}