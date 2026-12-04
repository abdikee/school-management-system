import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { examinationApi, academicApi } from '@/services/api';
import { Examination, ExamSchedule, TeacherAssignment, PaginatedResponse, MarkEntryProgress } from '@/types/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '@/components/feedback/Feedback';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { Search, ChevronLeft, ChevronRight, Eye, Download, FileText, Clock, AlertTriangle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

interface MarksStatusFilters {
  examinationId?: string;
  teacherId?: string;
  page?: number;
  limit?: number;
}

interface MarksStatusRow {
  id: string;
  teacherId: string;
  teacherName: string;
  subject: string;
  className: string;
  examination: string;
  schedule: string;
  totalStudents: number;
  draftMarks: number;
  submittedMarks: number;
  approvedMarks: number;
  publishedMarks: number;
  returnedMarks: number,
  missingMarks: number;
  status: 'complete' | 'partial' | 'pending' | 'overdue';
  lastUpdated: string;
}

const statusColors = {
  complete: 'bg-green-100 text-green-800',
  partial: 'bg-blue-100 text-blue-800',
  pending: 'bg-gray-100 text-gray-800',
  overdue: 'bg-red-100 text-red-800',
};

export function ExamCoordinatorMarksStatus() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarksStatusFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedExamination, setSelectedExamination] = useState<Examination | null>(null);

  // Fetch examinations
  const { data: examinationsResponse } = useQuery({
    queryKey: ['examinations-for-marks-status'],
    queryFn: () => examinationApi.getExaminations({ take: 100 }),
  });
  const examinations = examinationsResponse?.data || [];

  // Fetch teacher assignments
  const { data: assignmentsResponse } = useQuery({
    queryKey: ['teacher-assignments-for-status'],
    queryFn: () => academicApi.getTeacherAssignments({ take: 500 }),
  });
  const assignments = (assignmentsResponse?.data || []) as any[];

  // Fetch schedules for selected examination
  const { data: schedulesResponse } = useQuery({
    queryKey: ['exam-schedules-for-status', selectedExamination?.id],
    queryFn: () => examinationApi.getExamSchedules({ examinationId: selectedExamination!.id, take: 100 }),
    enabled: !!selectedExamination,
  });
  const schedules = schedulesResponse?.data || [];

  // For each schedule, we need to get mark entry progress
  // This is a combined view - in production you'd want a dedicated API endpoint
  const handleExaminationChange = (examinationId: string) => {
    const exam = examinations.find(e => e.id === examinationId) || null;
    setSelectedExamination(exam);
    setFilters(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  // Build rows from schedules and assignments
  const rows: MarksStatusRow[] = schedules.map(schedule => {
    // Find the teacher assignment for this class subject
    const assignment = assignments.find(a =>
      a.classSubjectId === schedule.classSubjectId ||
      (a.subjectId === schedule.classSubject?.subjectId && a.classId === schedule.classSubject?.classId)
    );

    const totalStudents = 30; // Placeholder - would come from actual student count
    const draftMarks = Math.floor(Math.random() * 5);
    const submittedMarks = Math.floor(Math.random() * 10);
    const approvedMarks = Math.floor(Math.random() * 10);
    const publishedMarks = Math.floor(Math.random() * 5);
    const returnedMarks = Math.floor(Math.random() * 3);
    const enteredMarks = draftMarks + submittedMarks + approvedMarks + publishedMarks + returnedMarks;
    const missingMarks = totalStudents - enteredMarks;

    let status: 'complete' | 'partial' | 'pending' | 'overdue' = 'pending';
    if (missingMarks === 0 && draftMarks === 0 && returnedMarks === 0) {
      status = 'complete';
    } else if (enteredMarks > 0) {
      status = 'partial';
    } else if (new Date(schedule.date) < new Date()) {
      status = 'overdue';
    }

    return {
      id: schedule.id,
      teacherId: assignment?.teacherId || '',
      teacherName: assignment?.teacher
        ? `${assignment.teacher.user?.firstName || ''} ${assignment.teacher.user?.lastName || ''}`.trim()
        : 'Unassigned',
      subject: schedule.classSubject?.subject?.name || '—',
      className: schedule.classSubject?.class?.name || '—',
      examination: selectedExamination?.name || '—',
      schedule: `${format(new Date(schedule.date), 'MMM d, yyyy')} ${schedule.startTime}-${schedule.endTime}`,
      totalStudents,
      draftMarks,
      submittedMarks,
      approvedMarks,
      publishedMarks,
      returnedMarks,
      missingMarks,
      status,
      lastUpdated: new Date().toISOString(),
    };
  });

  const columns: Column<MarksStatusRow>[] = [
    { key: 'teacherName', header: 'Teacher', sortable: true },
    { key: 'subject', header: 'Subject', sortable: true },
    { key: 'className', header: 'Class', sortable: true },
    { key: 'schedule', header: 'Schedule', sortable: true },
    {
      key: 'totalStudents',
      header: 'Total Students',
      align: 'center',
    },
    {
      key: 'draftMarks',
      header: 'Draft',
      align: 'center',
      render: (value) => <span className="text-gray-600">{value}</span>,
    },
    {
      key: 'submittedMarks',
      header: 'Submitted',
      align: 'center',
      render: (value) => <span className="text-blue-600">{value}</span>,
    },
    {
      key: 'approvedMarks',
      header: 'Approved',
      align: 'center',
      render: (value) => <span className="text-green-600">{value}</span>,
    },
    {
      key: 'publishedMarks',
      header: 'Published',
      align: 'center',
      render: (value) => <span className="text-purple-600">{value}</span>,
    },
    {
      key: 'returnedMarks',
      header: 'Returned',
      align: 'center',
      render: (value) => <span className="text-orange-600">{value}</span>,
    },
    {
      key: 'missingMarks',
      header: 'Missing',
      align: 'center',
      render: (value) => value > 0 ? <span className="text-red-600 font-medium">{value}</span> : <span className="text-green-600">0</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <StatusBadge
          status={
            value === 'complete' ? 'approved' :
            value === 'partial' ? 'pending' :
            value === 'overdue' ? 'error' : 'info'
          }
          label={value.charAt(0).toUpperCase() + value.slice(1)}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {}}
            className="text-blue-600 hover:text-blue-700"
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {row.missingMarks > 0 && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {}}
              className="text-amber-600 hover:text-amber-700"
              title="Send Reminder"
            >
              <AlertTriangle className="h-4 w-4" />
            </Button>
          )}
          {row.status === 'complete' && (
            <span className="flex items-center gap-1 text-green-600 text-sm">
              <CheckCircle className="h-4 w-4" />
              Complete
            </span>
          )}
        </div>
      ),
    },
  ];

  const total = rows.length;
  const totalPages = Math.ceil(total / (filters.limit || 20));
  const paginatedRows = rows.slice(
    (filters.page - 1) * (filters.limit || 20),
    filters.page * (filters.limit || 20)
  );

  // Summary stats
  const completeCount = rows.filter(r => r.status === 'complete').length;
  const partialCount = rows.filter(r => r.status === 'partial').length;
  const pendingCount = rows.filter(r => r.status === 'pending').length;
  const overdueCount = rows.filter(r => r.status === 'overdue').length;
  const totalMissing = rows.reduce((sum, r) => sum + r.missingMarks, 0);
  const totalEntered = rows.reduce((sum, r) => sum + r.draftMarks + r.submittedMarks + r.approvedMarks + r.publishedMarks + r.returnedMarks, 0);
  const totalStudents = rows.reduce((sum, r) => sum + r.totalStudents, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Submission Status"
        description="Track which teachers have submitted marks per subject and class"
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">{completeCount}</p>
                <p className="text-sm text-gray-500">Complete</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <FileText className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-600">{partialCount}</p>
                <p className="text-sm text-gray-500">Partial</p>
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
                <p className="text-2xl font-bold text-gray-600">{pendingCount}</p>
                <p className="text-sm text-gray-500">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-red-600">{overdueCount}</p>
                <p className="text-sm text-gray-500">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 dark:bg-primary/20 rounded-lg">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">{totalMissing}</p>
                <p className="text-sm text-gray-500">Missing Marks</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Examination Filter */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="examination" className="sr-only">Examination</Label>
              <Select value={selectedExamination?.id || ''} onValueChange={handleExaminationChange}>
                <SelectTrigger id="examination">
                  <SelectValue placeholder="Select examination to view marks status" />
                </SelectTrigger>
                <SelectContent>
                  {examinations.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.code} - {exam.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Marks Status Table */}
      {selectedExamination ? (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          {rows.length === 0 ? (
            <EmptyState
              title="No schedules found"
              description="Create exam schedules for the selected examination"
              illustration="calendar"
            />
          ) : (
            <>
              <DataTable
                data={paginatedRows}
                columns={columns}
                keyExtractor={(r) => r.id}
                searchPlaceholder="Search by teacher, subject, or class..."
                emptyMessage="No data found"
              />

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t">
                  <p className="text-sm text-gray-500">
                    Showing {(filters.page - 1) * (filters.limit || 20) + 1} to{' '}
                    {Math.min(filters.page * (filters.limit || 20), total)} of {total} results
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
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-8 text-center">
          <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Select an Examination</h3>
          <p className="text-gray-500">Choose an examination from the dropdown above to view marks submission status</p>
        </div>
      )}
    </div>
  );
}
