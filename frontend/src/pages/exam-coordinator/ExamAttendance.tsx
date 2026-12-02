import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examinationApi, academicApi } from '@/services/api';
import { ExamAttendance, ExamAttendanceStatus, Examination, ExamSchedule, ClassSubject, Student, PaginatedResponse } from '@/types/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '@/components/feedback/Feedback';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';
import { Search, Save, ChevronLeft, ChevronRight, UserCheck, UserX, UserMinus, Download, Upload, Clock } from 'lucide-react';
import { toast } from 'sonner';

interface ExamAttendanceFilters {
  examinationId?: string;
  scheduleId?: string;
  studentId?: string;
  classId?: string;
  status?: ExamAttendanceStatus;
  page?: number;
  limit?: number;
}

interface AttendanceRow {
  id: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  status: ExamAttendanceStatus;
  checkInTime: string;
  checkOutTime: string;
  recordedBy: string;
}

const attendanceStatusColors: Record<ExamAttendanceStatus, string> = {
  PRESENT: 'bg-green-100 text-green-800',
  ABSENT: 'bg-red-100 text-red-800',
  EXEMPT: 'bg-yellow-100 text-yellow-800',
  INCOMPLETE: 'bg-gray-100 text-gray-800',
};

const statusIcons: Record<ExamAttendanceStatus, React.ReactNode> = {
  PRESENT: <UserCheck className="h-4 w-4 text-green-600" />,
  ABSENT: <UserX className="h-4 w-4 text-red-600" />,
  EXEMPT: <UserMinus className="h-4 w-4 text-yellow-600" />,
  INCOMPLETE: <Clock className="h-4 w-4 text-gray-600" />,
};

export function ExamCoordinatorExamAttendance() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ExamAttendanceFilters>({
    page: 1,
    limit: 50,
  });
  const [selectedExamination, setSelectedExamination] = useState<Examination | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ExamSchedule | null>(null);
  const [isAttendanceDialogOpen, setIsAttendanceDialogOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<ExamAttendance | null>(null);
  const [bulkAttendanceMode, setBulkAttendanceMode] = useState(false);
  const [bulkAttendance, setBulkAttendance] = useState<Record<string, { status: ExamAttendanceStatus; checkInTime: string; checkOutTime: string }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch examinations
  const { data: examinationsResponse } = useQuery({
    queryKey: ['examinations-for-attendance'],
    queryFn: () => examinationApi.getExaminations({ take: 100 }),
  });
  const examinations = examinationsResponse?.data || [];

  // Fetch schedules for selected examination
  const { data: schedulesResponse, isLoading: schedulesLoading } = useQuery({
    queryKey: ['exam-schedules', selectedExamination?.id],
    queryFn: () => examinationApi.getExamSchedules({ examinationId: selectedExamination!.id, take: 100 }),
    enabled: !!selectedExamination,
  });
  const schedules = schedulesResponse?.data || [];

  // Fetch exam attendance for selected schedule
  const { data: attendanceResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['exam-attendance', filters],
    queryFn: async () => {
      if (!selectedExamination || !selectedSchedule) return { data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 0 } };
      return examinationApi.getExamAttendances(selectedExamination.id, {
        skip: (filters.page - 1) * (filters.limit || 50),
        take: filters.limit || 50,
        scheduleId: selectedSchedule.id,
        studentId: filters.studentId,
        classId: filters.classId,
        status: filters.status,
      });
    },
    enabled: !!selectedExamination && !!selectedSchedule,
  });

  // Record single attendance mutation
  const recordAttendanceMutation = useMutation({
    mutationFn: (data: { examinationId: string; scheduleId: string; studentId: string; classId: string; status: ExamAttendanceStatus; checkInTime?: string; checkOutTime?: string }) =>
      examinationApi.recordExamAttendance(data.examinationId, data.scheduleId, data),
    onSuccess: () => {
      toast.success('Attendance recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['exam-attendance'] });
      setIsAttendanceDialogOpen(false);
      setEditingAttendance(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to record attendance');
    },
  });

  // Bulk record attendance mutation
  const bulkRecordAttendanceMutation = useMutation({
    mutationFn: (data: { examinationId: string; scheduleId: string; attendances: Array<{ studentId: string; classId: string; status: ExamAttendanceStatus; checkInTime?: string; checkOutTime?: string }> }) =>
      examinationApi.bulkRecordExamAttendance(data.examinationId, data.scheduleId, data),
    onSuccess: (result) => {
      toast.success(`${result.length} attendance records saved successfully`);
      queryClient.invalidateQueries({ queryKey: ['exam-attendance'] });
      setBulkAttendanceMode(false);
      setBulkAttendance({});
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to record attendance');
    },
  });

  const handleExaminationChange = (examinationId: string) => {
    const exam = examinations.find(e => e.id === examinationId) || null;
    setSelectedExamination(exam);
    setSelectedSchedule(null);
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handleScheduleChange = (scheduleId: string) => {
    const schedule = schedules.find(s => s.id === scheduleId) || null;
    setSelectedSchedule(schedule);
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const handleStudentSearch = (search: string) => {
    setFilters(prev => ({ ...prev, search, page: 1 }));
  };

  const handleStatusFilterChange = (status: ExamAttendanceStatus | undefined) => {
    setFilters(prev => ({ ...prev, status, page: 1 }));
  };

  const openAttendanceDialog = (attendance?: ExamAttendance) => {
    if (attendance) {
      setEditingAttendance(attendance);
      attendanceForm.setValues({
        studentId: attendance.studentId,
        status: attendance.status,
        checkInTime: attendance.checkInTime || '',
        checkOutTime: attendance.checkOutTime || '',
      });
    } else {
      setEditingAttendance(null);
      attendanceForm.reset({
        studentId: '',
        status: 'PRESENT',
        checkInTime: '',
        checkOutTime: '',
      });
    }
    setIsAttendanceDialogOpen(true);
  };

  const handleAttendanceSubmit = (data: { studentId: string; status: ExamAttendanceStatus; checkInTime: string; checkOutTime: string }) => {
    if (!selectedSchedule || !selectedExamination || !selectedSchedule.classSubject?.classId) return;

    recordAttendanceMutation.mutate({
      examinationId: selectedExamination.id,
      scheduleId: selectedSchedule.id,
      studentId: data.studentId,
      classId: selectedSchedule.classSubject.classId,
      status: data.status,
      checkInTime: data.checkInTime || undefined,
      checkOutTime: data.checkOutTime || undefined,
    });
  };

  const handleBulkSave = () => {
    if (!selectedSchedule || !selectedExamination || !selectedSchedule.classSubject?.classId) return;

    const attendances = Object.entries(bulkAttendance).map(([studentId, att]) => ({
      studentId,
      classId: selectedSchedule.classSubject!.classId,
      status: att.status,
      checkInTime: att.checkInTime || undefined,
      checkOutTime: att.checkOutTime || undefined,
    }));

    if (attendances.length === 0) {
      toast.error('No attendance records to save');
      return;
    }

    bulkRecordAttendanceMutation.mutate({
      examinationId: selectedExamination.id,
      scheduleId: selectedSchedule.id,
      attendances,
    });
  };

  const updateBulkAttendance = (studentId: string, field: 'status' | 'checkInTime' | 'checkOutTime', value: string) => {
    setBulkAttendance(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  // Students for the selected schedule
  const { data: studentsResponse } = useQuery({
    queryKey: ['students-for-attendance', selectedSchedule?.classSubjectId],
    queryFn: async () => {
      if (!selectedSchedule?.classSubjectId) return { data: [] };
      return academicApi.getUsers({
        role: 'STUDENT',
        classId: selectedSchedule.classSubject?.classId,
        take: 200,
      });
    },
    enabled: !!selectedSchedule?.classSubjectId,
  });
  const students = (studentsResponse?.data || []) as Student[];

  // Existing attendance records
  const attendanceRecords = attendanceResponse?.data || [];
  const total = attendanceResponse?.meta?.total || 0;
  const totalPages = Math.ceil(total / (filters.limit || 50));

  // Forms
  const attendanceForm = React.useForm({
    defaultValues: {
      studentId: '',
      status: 'PRESENT' as ExamAttendanceStatus,
      checkInTime: '',
      checkOutTime: '',
    },
  });

  const columns: Column<AttendanceRow>[] = [
    { key: 'studentIdNumber', header: 'Student ID', sortable: true },
    { key: 'studentName', header: 'Student Name', sortable: true },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <div className="flex items-center gap-2">
          {statusIcons[value]}
          <StatusBadge
            status={
              value === 'PRESENT' ? 'active' :
              value === 'ABSENT' ? 'error' :
              value === 'EXEMPT' ? 'warning' : 'default'
            }
            label={value}
          />
        </div>
      ),
    },
    {
      key: 'checkInTime',
      header: 'Check In',
      render: (value) => value || '—',
    },
    {
      key: 'checkOutTime',
      header: 'Check Out',
      render: (value) => value || '—',
    },
    { key: 'recordedBy', header: 'Recorded By', sortable: true },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              const att = attendanceRecords.find(a => a.studentId === row.studentId);
              if (att) openAttendanceDialog(att);
            }}
            className="text-blue-600 hover:text-blue-700"
            title="Edit attendance"
          >
            <UserCheck className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const rows: AttendanceRow[] = attendanceRecords.map((record) => ({
    id: record.id,
    studentId: record.studentId,
    studentName: record.student
      ? `${record.student.user?.firstName || ''} ${record.student.user?.lastName || ''}`.trim()
      : '—',
    studentIdNumber: record.student?.studentId || '—',
    status: record.status,
    checkInTime: record.checkInTime ? format(new Date(`1970-01-01T${record.checkInTime}`), 'HH:mm') : '',
    checkOutTime: record.checkOutTime ? format(new Date(`1970-01-01T${record.checkOutTime}`), 'HH:mm') : '',
    recordedBy: record.recordedBy
      ? `${record.recordedBy.firstName} ${record.recordedBy.lastName}`.trim()
      : '—',
  }));

  // Stats
  const presentCount = rows.filter(r => r.status === 'PRESENT').length;
  const absentCount = rows.filter(r => r.status === 'ABSENT').length;
  const exemptCount = rows.filter(r => r.status === 'EXEMPT').length;
  const incompleteCount = rows.filter(r => r.status === 'INCOMPLETE').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Attendance"
        description="Record and manage student attendance during examinations"
      />

      {/* Examination & Schedule Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Examination & Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="examination">Examination *</Label>
              <Select value={selectedExamination?.id || ''} onValueChange={handleExaminationChange}>
                <SelectTrigger id="examination">
                  <SelectValue placeholder="Select examination" />
                </SelectTrigger>
                <SelectContent>
                  {examinations.map((exam: Examination) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.code} - {exam.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="schedule">Schedule *</Label>
              <Select value={selectedSchedule?.id || ''} onValueChange={handleScheduleChange} disabled={schedulesLoading || !selectedExamination}>
                <SelectTrigger id="schedule">
                  <SelectValue placeholder="Select schedule" />
                </SelectTrigger>
                <SelectContent>
                  {schedules.map((schedule: ExamSchedule) => (
                    <SelectItem key={schedule.id} value={schedule.id}>
                      {schedule.classSubject?.subject?.name || '—'} - {schedule.classSubject?.class?.name || '—'} ({format(new Date(schedule.date), 'MMM d, yyyy')})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="statusFilter">Filter by Status</Label>
              <Select value={filters.status || ''} onValueChange={handleStatusFilterChange}>
                <SelectTrigger id="statusFilter">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Statuses</SelectItem>
                  <SelectItem value="PRESENT">Present</SelectItem>
                  <SelectItem value="ABSENT">Absent</SelectItem>
                  <SelectItem value="EXEMPT">Exempt</SelectItem>
                  <SelectItem value="INCOMPLETE">Incomplete</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      {selectedSchedule && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-semibold">
                {selectedSchedule.classSubject?.subject?.name} - {selectedSchedule.classSubject?.class?.name}
              </h3>
              <span className="text-sm text-gray-500">
                {format(new Date(selectedSchedule.date), 'MMM d, yyyy')} | {selectedSchedule.startTime} - {selectedSchedule.endTime}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkAttendanceMode(!bulkAttendanceMode)}
                disabled={students.length === 0}
              >
                {bulkAttendanceMode ? <XCircle className="h-4 w-4 mr-1" /> : <UserCheck className="h-4 w-4 mr-1" />}
                {bulkAttendanceMode ? 'Exit Bulk Edit' : 'Bulk Edit'}
              </Button>
              {!bulkAttendanceMode && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => openAttendanceDialog()}
                >
                  <UserCheck className="h-4 w-4 mr-1" />
                  Record Attendance
                </Button>
              )}
              {bulkAttendanceMode && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleBulkSave}
                  disabled={bulkRecordAttendanceMutation.isPending}
                >
                  <Save className="h-4 w-4 mr-1" />
                  Save All
                </Button>
              )}
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                    <UserCheck className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-600">{presentCount}</p>
                    <p className="text-sm text-gray-500">Present</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                    <UserX className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">{absentCount}</p>
                    <p className="text-sm text-gray-500">Absent</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                    <UserMinus className="h-5 w-5 text-yellow-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-yellow-600">{exemptCount}</p>
                    <p className="text-sm text-gray-500">Exempt</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                    <Clock className="h-5 w-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-600">{incompleteCount}</p>
                    <p className="text-sm text-gray-500">Incomplete</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-64 text-red-500">
                Failed to load attendance
              </div>
            ) : students.length === 0 ? (
              <EmptyState
                title="No students in this class"
                description="No students found for the selected schedule"
                illustration="users"
              />
            ) : (
              <>
                {bulkAttendanceMode && (
                  <div className="p-4 border-b bg-blue-50 dark:bg-blue-900/20">
                    <div className="grid grid-cols-6 gap-4 text-sm font-medium text-gray-600 dark:text-gray-400 px-4">
                      <span>Student ID</span>
                      <span>Student Name</span>
                      <span>Status</span>
                      <span>Check In</span>
                      <span>Check Out</span>
                      <span>Actions</span>
                    </div>
                    {students.map((student) => {
                      const existingAttendance = attendanceRecords.find(a => a.studentId === student.id);
                      const bulkAtt = bulkAttendance[student.id] || {
                        status: existingAttendance?.status || 'PRESENT' as ExamAttendanceStatus,
                        checkInTime: existingAttendance?.checkInTime || '',
                        checkOutTime: existingAttendance?.checkOutTime || '',
                      };

                      if (!bulkAttendance[student.id]) {
                        setBulkAttendance(prev => ({
                          ...prev,
                          [student.id]: bulkAtt,
                        }));
                      }

                      return (
                        <div key={student.id} className="grid grid-cols-6 gap-4 items-center p-3 px-4 border-b last:border-0">
                          <span className="text-sm font-mono">{student.studentId}</span>
                          <span className="text-sm">
                            {student.user?.firstName} {student.user?.lastName}
                          </span>
                          <Select
                            value={bulkAtt.status}
                            onValueChange={(value) => updateBulkAttendance(student.id, 'status', value)}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.values(ExamAttendanceStatus).map((status) => (
                                <SelectItem key={status} value={status}>
                                  <div className="flex items-center gap-2">
                                    {statusIcons[status]}
                                    <span>{status}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            type="time"
                            value={bulkAtt.checkInTime}
                            onChange={(e) => updateBulkAttendance(student.id, 'checkInTime', e.target.value)}
                            placeholder="HH:MM"
                            className="w-28"
                          />
                          <Input
                            type="time"
                            value={bulkAtt.checkOutTime}
                            onChange={(e) => updateBulkAttendance(student.id, 'checkOutTime', e.target.value)}
                            placeholder="HH:MM"
                            className="w-28"
                          />
                          <StatusBadge
                            status={
                              existingAttendance ? 'active' : 'default'
                            }
                            label={existingAttendance ? 'Recorded' : 'New'}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {!bulkAttendanceMode && (
                  <DataTable
                    data={rows}
                    columns={columns}
                    keyExtractor={(r) => r.id}
                    searchPlaceholder="Search students..."
                    emptyMessage="No attendance records found"
                    showSearch={true}
                    onSearchChange={handleStudentSearch}
                  />
                )}

                {/* Pagination */}
                {!bulkAttendanceMode && totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t">
                    <p className="text-sm text-gray-500">
                      Showing {(filters.page - 1) * (filters.limit || 50) + 1} to{' '}
                      {Math.min(filters.page * (filters.limit || 50), total)} of {total} results
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(filters.page - 1)}
                        disabled={filters.page === 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="px-3 text-sm">
                        Page {filters.page} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePageChange(filters.page + 1)}
                        disabled={filters.page === totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Attendance Dialog */}
      <Dialog open={isAttendanceDialogOpen} onOpenChange={setIsAttendanceDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAttendance ? 'Edit Attendance' : 'Record Attendance'}</DialogTitle>
            <DialogDescription>
              {editingAttendance
                ? 'Update the attendance details below.'
                : 'Fill in the details to record attendance.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={attendanceForm.handleSubmit(handleAttendanceSubmit)}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="studentId">Student *</Label>
                <Select
                  {...attendanceForm.register('studentId')}
                  value={attendanceForm.watch('studentId')}
                  onValueChange={(value) => attendanceForm.setValue('studentId', value)}
                  disabled={!!editingAttendance}
                >
                  <SelectTrigger id="studentId">
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((student: Student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.studentId} - {student.user?.firstName} {student.user?.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Attendance Status *</Label>
                <Select
                  {...attendanceForm.register('status')}
                  value={attendanceForm.watch('status')}
                  onValueChange={(value) => attendanceForm.setValue('status', value as ExamAttendanceStatus)}
                >
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(ExamAttendanceStatus).map((status) => (
                      <SelectItem key={status} value={status}>
                        <div className="flex items-center gap-2">
                          {statusIcons[status]}
                          <span>{status}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="checkInTime">Check In Time</Label>
                  <Input
                    id="checkInTime"
                    type="time"
                    {...attendanceForm.register('checkInTime')}
                    placeholder="HH:MM"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="checkOutTime">Check Out Time</Label>
                  <Input
                    id="checkOutTime"
                    type="time"
                    {...attendanceForm.register('checkOutTime')}
                    placeholder="HH:MM"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsAttendanceDialogOpen(false); setEditingAttendance(null); attendanceForm.reset(); }}>
                Cancel
              </Button>
              <Button type="submit" disabled={attendanceForm.formState.isSubmitting || recordAttendanceMutation.isPending}>
                {attendanceForm.formState.isSubmitting || recordAttendanceMutation.isPending ? 'Saving...' : editingAttendance ? 'Update' : 'Record'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}