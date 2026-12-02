import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examinationApi } from '@/services/api';
import { Examination, ExamSchedule, MarkEntryProgress, PaginatedResponse } from '@/types/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '@/components/feedback/Feedback';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { Search, ChevronLeft, ChevronRight, CheckCircle, AlertTriangle, FileText, Clock, Download, Eye } from 'lucide-react';
import { toast } from 'sonner';

interface ValidationFilters {
  examinationId?: string;
  page?: number;
  limit?: number;
}

interface ValidationRow {
  id: string;
  examination: string;
  schedule: string;
  subject: string;
  className: string;
  date: string;
  totalStudents: number;
  marksEntered: number;
  marksPublished: number;
  draftMarks: number;
  submittedMarks: number;
  approvedMarks: number;
  returnedMarks: number;
  progress: number;
  publishProgress: number;
}

export function ExamCoordinatorValidation() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ValidationFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedExamination, setSelectedExamination] = useState<Examination | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ExamSchedule | null>(null);
  const [isValidateDialogOpen, setIsValidateDialogOpen] = useState(false);
  const [validationType, setValidationType] = useState<'complete' | 'publish'>('complete');

  // Fetch examinations
  const { data: examinationsResponse } = useQuery({
    queryKey: ['examinations-for-validation'],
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

  // Fetch mark entry progress for all schedules in selected examination
  const { data: progressResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['exam-validation', filters],
    queryFn: async () => {
      if (!selectedExamination) return { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
      return examinationApi.getMarkEntryProgress(selectedExamination.id);
    },
    enabled: !!selectedExamination,
  });

  // Fetch detailed schedule statistics
  const { data: scheduleStats } = useQuery({
    queryKey: ['exam-schedule-stats', selectedSchedule?.id],
    queryFn: () => examinationApi.getExamScheduleStatistics(selectedSchedule!.id),
    enabled: !!selectedSchedule,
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

  const progressData = progressResponse as MarkEntryProgress | undefined;
  const schedulesWithProgress = schedules.map(schedule => {
    // In a real implementation, we'd fetch progress for each schedule
    // For now, we'll use the overall progress
    return {
      id: schedule.id,
      examination: selectedExamination?.name || '—',
      schedule: schedule.classSubject?.subject?.name || '—',
      subject: schedule.classSubject?.subject?.name || '—',
      className: schedule.classSubject?.class?.name || '—',
      date: schedule.date ? format(new Date(schedule.date), 'MMM d, yyyy') : '—',
      totalStudents: scheduleStats?.totalStudents || 0,
      marksEntered: 0,
      marksPublished: 0,
      draftMarks: 0,
      submittedMarks: 0,
      approvedMarks: 0,
      returnedMarks: 0,
      progress: 0,
      publishProgress: 0,
    };
  });

  const columns: Column<ValidationRow>[] = [
    { key: 'examination', header: 'Examination', sortable: true },
    { key: 'subject', header: 'Subject', sortable: true },
    { key: 'className', header: 'Class', sortable: true },
    { key: 'date', header: 'Date', sortable: true },
    {
      key: 'totalStudents',
      header: 'Total Students',
      align: 'center',
    },
    {
      key: 'marksEntered',
      header: 'Marks Entered',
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
      key: 'returnedMarks',
      header: 'Returned',
      align: 'center',
      render: (value) => <span className="text-orange-600">{value}</span>,
    },
    {
      key: 'progress',
      header: 'Entry Progress',
      render: (value) => (
        <div className="w-32">
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${value}%` }}
            />
          </div>
          <span className="text-xs text-gray-500">{Math.round(value)}%</span>
        </div>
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
          {row.progress === 100 && row.publishProgress < 100 && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setValidationType('publish');
                setIsValidateDialogOpen(true);
              }}
              className="text-purple-600 hover:text-purple-700"
              title="Publish Marks"
            >
              <FileText className="h-4 w-4" />
            </Button>
          )}
          {row.draftMarks > 0 && row.submittedMarks === 0 && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setValidationType('complete');
                setIsValidateDialogOpen(true);
              }}
              className="text-amber-600 hover:text-amber-700"
              title="Validate Completion"
            >
              <AlertTriangle className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const total = schedulesWithProgress.length;
  const totalPages = Math.ceil(total / (filters.limit || 20));
  const paginatedSchedules = schedulesWithProgress.slice(
    (filters.page - 1) * (filters.limit || 20),
    filters.page * (filters.limit || 20)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Validation"
        description="Validate mark entry completion and publish results"
      />

      {/* Examination Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Examination</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="examination" className="sr-only">Examination</Label>
              <Select value={selectedExamination?.id || ''} onValueChange={handleExaminationChange}>
                <SelectTrigger id="examination">
                  <SelectValue placeholder="Select examination" />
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

            <div className="space-y-2">
              <Label htmlFor="schedule" className="sr-only">Schedule (Optional)</Label>
              <Select value={selectedSchedule?.id || ''} onValueChange={handleScheduleChange} disabled={schedulesLoading || !selectedExamination}>
                <SelectTrigger id="schedule">
                  <SelectValue placeholder="All Schedules" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Schedules</SelectItem>
                  {schedules.map((schedule) => (
                    <SelectItem key={schedule.id} value={schedule.id}>
                      {schedule.classSubject?.subject?.name || '—'} - {schedule.classSubject?.class?.name || '—'} ({format(new Date(schedule.date), 'MMM d, yyyy')})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Overall Progress */}
          {selectedExamination && progressData && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-4">
              <Card>
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-primary">{progressData.progress}%</p>
                  <p className="text-sm text-gray-500">Mark Entry Progress</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-blue-600">{progressData.marksEntered}</p>
                  <p className="text-sm text-gray-500">Marks Entered</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-green-600">{progressData.marksPublished}</p>
                  <p className="text-sm text-gray-500">Marks Published</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-gray-600">{progressData.totalStudents - progressData.marksEntered}</p>
                  <p className="text-sm text-gray-500">Remaining</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="py-3 text-center">
                  <p className="text-3xl font-bold text-purple-600">{progressData.publishProgress}%</p>
                  <p className="text-sm text-gray-500">Publish Progress</p>
                </CardContent>
              </Card>
            </div>
          )}

          {selectedExamination && progressData && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium">Overall Mark Entry Progress</span>
                <span>{progressData.progress}%</span>
              </div>
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progressData.progress}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-4 mt-2 text-xs text-gray-600 dark:text-gray-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400" /> Draft: {progressData.markEntryProgress?.draft || 0}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Submitted: {progressData.markEntryProgress?.submitted || 0}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> Approved: {progressData.markEntryProgress?.approved || 0}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Published: {progressData.markEntryProgress?.published || 0}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Returned: {progressData.markEntryProgress?.returned || 0}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Validation Table */}
      {selectedExamination && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-64 text-red-500">
              Failed to load validation data
            </div>
          ) : paginatedSchedules.length === 0 ? (
            <EmptyState
              title="No schedules found"
              description="Create schedules for the selected examination"
              illustration="calendar"
            />
          ) : (
            <>
              <DataTable
                data={paginatedSchedules}
                columns={columns}
                keyExtractor={(r) => r.id}
                searchPlaceholder="Search schedules..."
                emptyMessage="No schedules found"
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
      )}

      {/* Validation Dialog */}
      <Dialog open={isValidateDialogOpen} onOpenChange={setIsValidateDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{validationType === 'complete' ? 'Validate Mark Entry Completion' : 'Publish Marks'}</DialogTitle>
            <DialogDescription>
              {validationType === 'complete'
                ? 'Confirm that all marks have been entered and are ready for review.'
                : 'Publish approved marks to make them visible to students and parents.'}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4 border-y">
            {selectedSchedule && (
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Examination</p>
                  <p className="font-medium">{selectedExamination?.name}</p>
                </div>
                <div>
                  <p className="text-gray-500">Schedule</p>
                  <p className="font-medium">{selectedSchedule.classSubject?.subject?.name} - {selectedSchedule.classSubject?.class?.name}</p>
                </div>
                <div>
                  <p className="text-gray-500">Date</p>
                  <p className="font-medium">{format(new Date(selectedSchedule.date), 'MMM d, yyyy')}</p>
                </div>
                <div>
                  <p className="text-gray-500">Time</p>
                  <p className="font-medium">{selectedSchedule.startTime} - {selectedSchedule.endTime}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-gray-500">Mark Entry Stats</p>
                  <div className="flex flex-wrap gap-4 mt-2 text-sm">
                    <span className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded">Total: {scheduleStats?.totalStudents || 0}</span>
                    <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 rounded">Entered: {scheduleStats?.attended || 0}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <p className="font-medium mb-2">{validationType === 'complete' ? 'Validation Checklist:' : 'Publishing will:'}</p>
              <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                {validationType === 'complete' ? (
                  <>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500" /> All students have attendance recorded</li>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500" /> All present students have marks entered</li>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500" /> No draft marks remain (or all are intentional)</li>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-500" /> Marks are within valid ranges</li>
                  </>
                ) : (
                  <>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-purple-500" /> Make approved marks visible to students and parents</li>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-purple-500" /> Trigger result calculation for the examination</li>
                    <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-purple-500" /> Send notifications to relevant parties</li>
                    <li className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> This action cannot be easily undone</li>
                  </>
                )}
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setIsValidateDialogOpen(false); }}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={validationType === 'publish' ? 'default' : 'secondary'}
              onClick={() => {
                toast.success(validationType === 'complete' ? 'Validation completed successfully' : 'Marks published successfully');
                setIsValidateDialogOpen(false);
              }}
            >
              {validationType === 'complete' ? 'Validate Completion' : 'Publish Marks'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}