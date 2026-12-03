import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examinationApi, academicApi } from '@/services/api';
import { Examination, ExamSchedule, ExamMark, MarkEntryRequest, BulkMarkEntryRequest, ExamAttendanceStatus, MarkStatus, ClassSubject, PaginatedResponse, Student } from '@/types/api';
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
import { Plus, Search, Save, Send, Edit, Trash2, ChevronLeft, ChevronRight, Download, Upload, FileText, Clock, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

interface MarksEntryFilters {
  examinationId?: string;
  scheduleId?: string;
  studentId?: string;
  status?: MarkStatus;
  page?: number;
  limit?: number;
}

interface MarkEntryRow {
  id: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  status: ExamAttendanceStatus;
  score: number | null;
  markStatus: MarkStatus | 'MISSING';
  feedback: string;
  isDraft: boolean;
}

const markStatusColors: Record<MarkStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  RETURNED: 'bg-orange-100 text-orange-800',
  APPROVED: 'bg-green-100 text-green-800',
  PUBLISHED: 'bg-purple-100 text-purple-800',
  CORRECTED: 'bg-indigo-100 text-indigo-800',
};

const attendanceStatusColors: Record<ExamAttendanceStatus, string> = {
  PRESENT: 'bg-green-100 text-green-800',
  ABSENT: 'bg-red-100 text-red-800',
  EXEMPT: 'bg-yellow-100 text-yellow-800',
  INCOMPLETE: 'bg-gray-100 text-gray-800',
};

const markEntrySchema = z.object({
  studentId: z.string().min(1, 'Student is required'),
  score: z.number().min(0, 'Score must be non-negative').nullable(),
  status: z.nativeEnum(ExamAttendanceStatus),
  feedback: z.string().optional(),
  isDraft: z.boolean().default(true),
});

type MarkEntryFormData = z.infer<typeof markEntrySchema>;

export function ExamCoordinatorMarksEntry() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarksEntryFilters>({
    page: 1,
    limit: 50,
  });
  const [selectedExamination, setSelectedExamination] = useState<Examination | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ExamSchedule | null>(null);
  const [isMarkEntryDialogOpen, setIsMarkEntryDialogOpen] = useState(false);
  const [editingMark, setEditingMark] = useState<ExamMark | null>(null);
  const [bulkEntryMode, setBulkEntryMode] = useState(false);
  const [bulkMarks, setBulkMarks] = useState<Record<string, MarkEntryFormData>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOnlyDrafts, setShowOnlyDrafts] = useState(false);

  // Fetch examinations
  const { data: examinationsResponse, isLoading: examinationsLoading } = useQuery({
    queryKey: ['examinations-for-marks'],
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

  // Fetch mark entry progress
  const { data: progressData } = useQuery({
    queryKey: ['mark-entry-progress', selectedExamination?.id],
    queryFn: () => examinationApi.getMarkEntryProgress(selectedExamination!.id),
    enabled: !!selectedExamination,
  });

  const { data: examAttendanceResponse, isLoading: examAttendanceLoading } = useQuery({
    queryKey: ['exam-attendance-for-mark-entry', selectedExamination?.id, selectedSchedule?.id],
    queryFn: () => examinationApi.getExamAttendances(selectedExamination!.id, { scheduleId: selectedSchedule!.id, take: 200 }),
    enabled: !!selectedExamination && !!selectedSchedule,
  });

  // Fetch marks for selected schedule
  const { data: marksResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['exam-marks', filters],
    queryFn: async () => {
      if (!selectedSchedule) return { data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 0 } };
      return examinationApi.getExamMarks(selectedSchedule.id, {
        skip: (filters.page - 1) * (filters.limit || 50),
        take: filters.limit || 50,
        studentId: filters.studentId,
        status: filters.status,
      });
    },
    enabled: !!selectedSchedule,
  });

  // Enter single mark mutation
  const enterMarkMutation = useMutation({
    mutationFn: ({ scheduleId, data }: { scheduleId: string; data: MarkEntryRequest }) =>
      examinationApi.enterMark(selectedExamination!.id, scheduleId, data),
    onSuccess: () => {
      toast.success('Mark saved successfully');
      queryClient.invalidateQueries({ queryKey: ['exam-marks'] });
      queryClient.invalidateQueries({ queryKey: ['mark-entry-progress'] });
      setIsMarkEntryDialogOpen(false);
      setEditingMark(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save mark');
    },
  });

  // Bulk enter marks mutation
  const bulkEnterMarksMutation = useMutation({
    mutationFn: ({ scheduleId, data }: { scheduleId: string; data: BulkMarkEntryRequest }) =>
      examinationApi.bulkEnterMarks(selectedExamination!.id, scheduleId, data),
    onSuccess: (result) => {
      toast.success(`${result.count} marks saved successfully`);
      queryClient.invalidateQueries({ queryKey: ['exam-marks'] });
      queryClient.invalidateQueries({ queryKey: ['mark-entry-progress'] });
      setBulkEntryMode(false);
      setBulkMarks({});
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to save marks');
    },
  });

  // Submit marks for review mutation
  const submitMarksMutation = useMutation({
    mutationFn: (scheduleId: string) => examinationApi.submitMarksForReview(selectedExamination!.id, scheduleId),
    onSuccess: (result) => {
      toast.success(`${result.count} marks submitted for review`);
      queryClient.invalidateQueries({ queryKey: ['exam-marks'] });
      queryClient.invalidateQueries({ queryKey: ['mark-entry-progress'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to submit marks for review');
    },
  });

  const handleExaminationChange = (examinationId: string) => {
    const exam = examinations.find(e => e.id === examinationId) || null;
    setSelectedExamination(exam);
    setSelectedSchedule(null);
    setBulkMarks({});
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handleScheduleChange = (scheduleId: string) => {
    const schedule = schedules.find(s => s.id === scheduleId) || null;
    setSelectedSchedule(schedule);
    setBulkMarks({});
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const handleStudentSearch = (search: string) => {
    setFilters(prev => ({ ...prev, search, page: 1 }));
  };

  const handleStatusFilterChange = (status: MarkStatus | undefined) => {
    setFilters(prev => ({ ...prev, status, page: 1 }));
  };

  const openMarkEntryDialog = (mark?: ExamMark) => {
    if (mark) {
      setEditingMark(mark);
      markEntryForm.reset({
        studentId: mark.studentId,
        score: mark.score,
        status: mark.status as ExamAttendanceStatus,
        feedback: mark.feedback || '',
        isDraft: mark.markStatus === 'DRAFT' || mark.markStatus === 'RETURNED',
      });
    } else {
      setEditingMark(null);
      markEntryForm.reset({
        studentId: '',
        score: null,
        status: 'PRESENT',
        feedback: '',
        isDraft: true,
      });
    }
    setIsMarkEntryDialogOpen(true);
  };

  const handleMarkSubmit = (data: MarkEntryFormData) => {
    if (!selectedSchedule || !selectedExamination) return;
    const attendance = examAttendances.find((record) => record.studentId === data.studentId);
    if (!attendance) {
      toast.error('Record examination attendance before entering this mark');
      return;
    }
    if (attendance.status !== data.status) {
      toast.error(`This student's recorded attendance is ${attendance.status}. Update it in Examination Attendance first.`);
      return;
    }

    const markData: MarkEntryRequest = {
      studentId: data.studentId,
      score: data.score ?? undefined,
      status: data.status,
      feedback: data.feedback,
      isDraft: data.isDraft,
    };

    enterMarkMutation.mutate({ scheduleId: selectedSchedule.id, data: markData });
  };

  const handleBulkSave = () => {
    if (!selectedSchedule || !selectedExamination) return;
    const missingAttendance = Object.keys(bulkMarks).some((studentId) => !examAttendances.some((record) => record.studentId === studentId));
    if (missingAttendance) {
      toast.error('Record examination attendance for every listed student before saving marks');
      return;
    }

    const marks = Object.entries(bulkMarks).map(([studentId, mark]) => ({
      studentId,
      score: mark.score ?? undefined,
      status: mark.status,
      feedback: mark.feedback,
      isDraft: mark.isDraft,
    }));

    if (marks.length === 0) {
      toast.error('No marks to save');
      return;
    }

    bulkEnterMarksMutation.mutate({ scheduleId: selectedSchedule.id, data: { marks } });
  };

  const handleBulkSubmit = () => {
    if (!selectedSchedule) return;
    if (window.confirm('Submit all draft marks for review? This action cannot be undone.')) {
      submitMarksMutation.mutate(selectedSchedule.id);
    }
  };

  const updateBulkMark = (studentId: string, field: keyof MarkEntryFormData, value: any) => {
    setBulkMarks(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const marks = marksResponse?.data || [];
  const total = marksResponse?.meta?.total || 0;
  const totalPages = Math.ceil(total / (filters.limit || 50));

  // Forms
  const markEntryForm = useForm<MarkEntryFormData>({
    resolver: zodResolver(markEntrySchema),
    defaultValues: {
      studentId: '',
      score: null,
      status: 'PRESENT',
      feedback: '',
      isDraft: true,
    },
  });

  // Students for the selected schedule (from class subject)
  const { data: studentsResponse } = useQuery({
    queryKey: ['students-for-schedule', selectedSchedule?.classSubjectId],
    queryFn: async () => {
      if (!selectedSchedule?.classSubjectId) return { data: [] };
      // We need to get students from the class of the classSubject
      // This is a workaround - ideally there would be a direct API
      return academicApi.getUsers({
        role: 'STUDENT',
        classId: selectedSchedule.classSubject?.classId,
        take: 200,
      });
    },
    enabled: !!selectedSchedule?.classSubjectId,
  });
  const students = (studentsResponse?.data || []) as Student[];
  const examAttendances = examAttendanceResponse?.data || [];

  useEffect(() => {
    if (!bulkEntryMode || examAttendanceLoading || !examAttendanceResponse) return;
    setBulkMarks((current) => {
      const next = { ...current };
      for (const student of students) {
        if (next[student.id]) continue;
        const existingMark = marks.find((mark) => mark.studentId === student.id);
        const attendance = examAttendances.find((record) => record.studentId === student.id);
        next[student.id] = {
          studentId: student.id,
          score: existingMark?.score ?? null,
          status: attendance?.status || existingMark?.status || 'PRESENT',
          feedback: existingMark?.feedback || '',
          isDraft: !existingMark || existingMark.markStatus === 'DRAFT' || existingMark.markStatus === 'RETURNED',
        };
      }
      return next;
    });
  }, [bulkEntryMode, examAttendanceLoading, examAttendanceResponse, students, marks, examAttendances]);

  const columns: Column<MarkEntryRow>[] = [
    { key: 'studentIdNumber', header: 'Student ID', sortable: true },
    { key: 'studentName', header: 'Student Name', sortable: true },
    {
      key: 'status',
      header: 'Attendance',
      render: (value) => (
        <StatusBadge
          status={
            value === 'PRESENT' ? 'active' :
            value === 'ABSENT' ? 'error' :
            value === 'EXEMPT' ? 'warning' : 'default'
          }
          label={value}
        />
      ),
    },
    {
      key: 'score',
      header: 'Score',
      align: 'center',
      render: (value) => value !== null ? value.toString() : (
        <span className="text-gray-400">—</span>
      ),
    },
    {
      key: 'markStatus',
      header: 'Mark Status',
      render: (value) => (
        <StatusBadge
          status={
            value === 'DRAFT' ? 'draft' :
            value === 'SUBMITTED' ? 'pending' :
            value === 'RETURNED' ? 'warning' :
            value === 'APPROVED' ? 'approved' :
            value === 'PUBLISHED' ? 'published' : 'default'
          }
          label={value}
        />
      ),
    },
    { key: 'feedback', header: 'Feedback' },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          {row.markStatus === 'DRAFT' || row.markStatus === 'RETURNED' ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                const mark = marks.find(m => m.studentId === row.studentId);
                if (mark) openMarkEntryDialog(mark);
              }}
              className="text-blue-600 hover:text-blue-700"
              title="Edit mark"
            >
              <Edit className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="ghost" size="icon" disabled className="text-gray-300" title="Mark locked">
              <FileText className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const rows: MarkEntryRow[] = marks.map((mark) => ({
    id: mark.id,
    studentId: mark.studentId,
    studentName: mark.student
      ? `${mark.student.user?.firstName || ''} ${mark.student.user?.lastName || ''}`.trim()
      : '—',
    studentIdNumber: mark.student?.studentId || '—',
    status: mark.status,
    score: mark.score,
    markStatus: mark.markStatus || 'MISSING',
    feedback: mark.feedback || '—',
    isDraft: mark.markStatus === 'DRAFT',
  }));

  // Filter rows if showOnlyDrafts
  const displayRows = showOnlyDrafts ? rows.filter(r => r.markStatus === 'DRAFT' || r.markStatus === 'RETURNED') : rows;

  // Progress stats
  const draftCount = rows.filter(r => r.markStatus === 'DRAFT').length;
  const submittedCount = rows.filter(r => r.markStatus === 'SUBMITTED').length;
  const approvedCount = rows.filter(r => r.markStatus === 'APPROVED').length;
  const returnedCount = rows.filter(r => r.markStatus === 'RETURNED').length;
  const publishedCount = rows.filter(r => r.markStatus === 'PUBLISHED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Entry"
        description="Enter and manage examination marks with draft/save/submit workflow"
      />

      {/* Examination & Schedule Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Examination & Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="RETURNED">Returned</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="CORRECTED">Corrected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Progress Bar */}
          {selectedExamination && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Mark Entry Progress</span>
                <span>{progressData?.progress || 0}%</span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progressData?.progress || 0}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-gray-600 dark:text-gray-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400" /> Draft: {draftCount}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Submitted: {submittedCount}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Approved: {approvedCount}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Published: {publishedCount}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Returned: {returnedCount}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Marks Entry Table */}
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
                onClick={() => setBulkEntryMode(!bulkEntryMode)}
                disabled={displayRows.length === 0}
              >
                {bulkEntryMode ? <XCircle className="h-4 w-4 mr-1" /> : <Edit className="h-4 w-4 mr-1" />}
                {bulkEntryMode ? 'Exit Bulk Edit' : 'Bulk Edit'}
              </Button>
              {bulkEntryMode && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleBulkSave}
                    disabled={bulkEnterMarksMutation.isPending}
                  >
                    <Save className="h-4 w-4 mr-1" />
                    Save All as Draft
                  </Button>
                  {draftCount > 0 && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleBulkSubmit}
                      disabled={submitMarksMutation.isPending}
                    >
                      <Send className="h-4 w-4 mr-1" />
                      Submit All for Review
                    </Button>
                  )}
                </>
              )}
              {!bulkEntryMode && draftCount > 0 && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleBulkSubmit}
                  disabled={submitMarksMutation.isPending}
                >
                  <Send className="h-4 w-4 mr-1" />
                  Submit Draft Marks for Review
                </Button>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-64 text-red-500">
                Failed to load marks
              </div>
            ) : displayRows.length === 0 && (!bulkEntryMode || students.length === 0) ? (
              <EmptyState
                title="No marks found"
                description={bulkEntryMode ? "No students to edit" : "Marks will appear here once entered"}
                illustration="document"
              />
            ) : (
              <>
                {bulkEntryMode && students.length > 0 && (
                  <div className="p-4 border-b bg-blue-50 dark:bg-blue-900/20">
                    <div className="grid grid-cols-7 gap-4 text-sm font-medium text-gray-600 dark:text-gray-400 px-4">
                      <span>Student ID</span>
                      <span>Student Name</span>
                      <span>Attendance</span>
                      <span>Score</span>
                      <span>Status</span>
                      <span>Feedback</span>
                      <span>Draft</span>
                    </div>
                    {students.map((student) => {
                      const existingMark = marks.find(m => m.studentId === student.id);
                      const bulkMark = bulkMarks[student.id] || {
                        studentId: student.id, score: null,
                        status: (examAttendances.find((record) => record.studentId === student.id)?.status || 'PRESENT') as ExamAttendanceStatus,
                        feedback: '', isDraft: true,
                      };

                      return (
                        <div key={student.id} className="grid grid-cols-7 gap-4 items-center p-3 px-4 border-b last:border-0">
                          <span className="text-sm font-mono">{student.studentId}</span>
                          <span className="text-sm">
                            {student.user?.firstName} {student.user?.lastName}
                          </span>
                          <Select
                            value={bulkMark.status}
                            disabled
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.values(ExamAttendanceStatus).map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            type="number"
                            min="0"
                            step="0.5"
                            value={bulkMark.score ?? ''}
                            onChange={(e) => updateBulkMark(student.id, 'score', e.target.value ? parseFloat(e.target.value) : null)}
                            placeholder="Score"
                            className="w-24"
                          />
                          <StatusBadge
                            status={
                              bulkMark.isDraft ? 'draft' :
                              existingMark?.markStatus === 'SUBMITTED' ? 'pending' :
                              existingMark?.markStatus === 'APPROVED' ? 'approved' :
                              existingMark?.markStatus === 'PUBLISHED' ? 'published' : 'default'
                            }
                            label={existingMark?.markStatus || 'MISSING'}
                          />
                          <Input
                            value={bulkMark.feedback}
                            onChange={(e) => updateBulkMark(student.id, 'feedback', e.target.value)}
                            placeholder="Feedback"
                            className="w-full"
                          />
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={bulkMark.isDraft}
                              onChange={(e) => updateBulkMark(student.id, 'isDraft', e.target.checked)}
                              className="rounded border-gray-300"
                            />
                            <span className="text-sm">Draft</span>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!bulkEntryMode && (
                  <DataTable
                    data={displayRows}
                    columns={columns}
                    keyExtractor={(r) => r.id}
                    searchPlaceholder="Search students..."
                    emptyMessage="No marks found"
                    showSearch={!showOnlyDrafts}
                    onSearchChange={handleStudentSearch}
                  />
                )}

                {/* Pagination */}
                {!bulkEntryMode && totalPages > 1 && (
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

      {/* Mark Entry Dialog */}
      <Dialog open={isMarkEntryDialogOpen} onOpenChange={setIsMarkEntryDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingMark ? 'Edit Mark' : 'Enter Mark'}</DialogTitle>
            <DialogDescription>
              {editingMark
                ? 'Update the mark details below.'
                : 'Fill in the details to enter a new mark.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={markEntryForm.handleSubmit(handleMarkSubmit)}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="studentId">Student *</Label>
                <Select
                  {...markEntryForm.register('studentId')}
                  value={markEntryForm.watch('studentId')}
                  onValueChange={(value) => markEntryForm.setValue('studentId', value)}
                  disabled={!!editingMark}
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
                {markEntryForm.formState.errors.studentId && (
                  <p className="text-sm text-red-500">{markEntryForm.formState.errors.studentId.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="score">Score</Label>
                  <Input
                    id="score"
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g., 85.5"
                    {...markEntryForm.register('score', {
                      valueAsNumber: true,
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Attendance Status *</Label>
                  <Select
                    {...markEntryForm.register('status')}
                    value={markEntryForm.watch('status')}
                    onValueChange={(value) => markEntryForm.setValue('status', value as ExamAttendanceStatus)}
                  >
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(ExamAttendanceStatus).map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="feedback">Feedback</Label>
                <Input
                  id="feedback"
                  {...markEntryForm.register('feedback')}
                  placeholder="Optional feedback"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="isDraft">Save as Draft</Label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    {...markEntryForm.register('isDraft')}
                    checked={markEntryForm.watch('isDraft')}
                    onChange={(e) => markEntryForm.setValue('isDraft', e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm">
                    {markEntryForm.watch('isDraft') ? 'Save as draft (can edit later)' : 'Submit directly for review'}
                  </span>
                </label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsMarkEntryDialogOpen(false); setEditingMark(null); markEntryForm.reset(); }}>
                Cancel
              </Button>
              <Button type="submit" disabled={markEntryForm.formState.isSubmitting || enterMarkMutation.isPending}>
                {markEntryForm.formState.isSubmitting || enterMarkMutation.isPending ? 'Saving...' : editingMark ? 'Update' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
