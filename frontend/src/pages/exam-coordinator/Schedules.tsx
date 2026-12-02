import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examinationApi, academicApi } from '@/services/api';
import { ExamSchedule, PaginatedResponse, Examination, ClassSubject, AcademicYear, Semester } from '@/types/api';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '@/components/feedback/Feedback';
import { DataTable, type Column } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { Plus, Search, Calendar, Eye, Edit, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

interface ScheduleFilters {
  examinationId?: string;
  classSubjectId?: string;
  date?: string;
  page?: number;
  limit?: number;
}

interface ScheduleFormData {
  examinationId: string;
  classSubjectId: string;
  date: string;
  startTime: string;
  endTime: string;
  room?: string;
  invigilatorId?: string;
  notes?: string;
}

interface ScheduleRow {
  id: string;
  examination: string;
  subject: string;
  grade: string;
  section: string;
  date: string;
  time: string;
  room: string;
  invigilator: string;
}

export function ExamCoordinatorSchedules() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ScheduleFilters>({
    page: 1,
    limit: 10,
  });
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ExamSchedule | null>(null);
  const [formData, setFormData] = useState<ScheduleFormData>({
    examinationId: '',
    classSubjectId: '',
    date: '',
    startTime: '',
    endTime: '',
    room: '',
    invigilatorId: '',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch examinations for dropdown
  const { data: examinationsResponse } = useQuery({
    queryKey: ['examinations-for-schedules'],
    queryFn: () => examinationApi.getExaminations({ take: 100 }),
  });
  const examinations = examinationsResponse?.data || [];

  // Fetch class subjects for dropdown
  const { data: classSubjectsResponse } = useQuery({
    queryKey: ['class-subjects'],
    queryFn: () => academicApi.getTeacherAssignments({ take: 500 }),
  });
  const classSubjects = (classSubjectsResponse?.data || []) as any[];

  // Fetch schedules
  const { data: schedulesResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['exam-coordinator-schedules', filters],
    queryFn: async () => {
      return examinationApi.getExamSchedules({
        skip: (filters.page - 1) * (filters.limit || 10),
        take: filters.limit || 10,
        examinationId: filters.examinationId,
        classSubjectId: filters.classSubjectId,
        date: filters.date,
      });
    },
  });

  // Create schedule mutation
  const createMutation = useMutation({
    mutationFn: (data: ScheduleFormData) => examinationApi.createExamSchedule(data),
    onSuccess: () => {
      toast.success('Exam schedule created successfully');
      queryClient.invalidateQueries({ queryKey: ['exam-coordinator-schedules'] });
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create exam schedule');
    },
  });

  // Update schedule mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ScheduleFormData> }) => examinationApi.updateExamSchedule(id, data),
    onSuccess: () => {
      toast.success('Exam schedule updated successfully');
      queryClient.invalidateQueries({ queryKey: ['exam-coordinator-schedules'] });
      setIsEditDialogOpen(false);
      setEditingSchedule(null);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update exam schedule');
    },
  });

  // Delete schedule mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => examinationApi.deleteExamSchedule(id),
    onSuccess: () => {
      toast.success('Exam schedule deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['exam-coordinator-schedules'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete exam schedule');
    },
  });

  const resetForm = () => {
    setFormData({
      examinationId: '',
      classSubjectId: '',
      date: '',
      startTime: '',
      endTime: '',
      room: '',
      invigilatorId: '',
      notes: '',
    });
  };

  const handleCreate = () => {
    setEditingSchedule(null);
    resetForm();
    setIsCreateDialogOpen(true);
  };

  const handleEdit = (schedule: ExamSchedule) => {
    setEditingSchedule(schedule);
    setFormData({
      examinationId: schedule.examinationId,
      classSubjectId: schedule.classSubjectId,
      date: schedule.date.split('T')[0],
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      room: schedule.room || '',
      invigilatorId: schedule.invigilatorId || '',
      notes: schedule.notes || '',
    });
    setIsEditDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (editingSchedule) {
      updateMutation.mutate({ id: editingSchedule.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this exam schedule? This action cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleExaminationChange = (examinationId: string) => {
    setFilters((prev) => ({ ...prev, examinationId: examinationId || undefined, page: 1 }));
  };

  const handleClassSubjectChange = (classSubjectId: string) => {
    setFilters((prev) => ({ ...prev, classSubjectId: classSubjectId || undefined, page: 1 }));
  };

  const handleDateChange = (date: string) => {
    setFilters((prev) => ({ ...prev, date: date || undefined, page: 1 }));
  };

  const schedules = schedulesResponse?.data || [];
  const total = schedulesResponse?.meta?.total || 0;
  const totalPages = Math.ceil(total / (filters.limit || 10));

  const columns: Column<ScheduleRow>[] = [
    {
      key: 'examination',
      header: 'Examination',
      sortable: true,
    },
    {
      key: 'subject',
      header: 'Subject',
      sortable: true,
    },
    {
      key: 'grade',
      header: 'Grade',
      sortable: true,
    },
    {
      key: 'section',
      header: 'Section',
      sortable: true,
    },
    {
      key: 'date',
      header: 'Date',
      sortable: true,
    },
    {
      key: 'time',
      header: 'Time',
    },
    {
      key: 'room',
      header: 'Room',
    },
    {
      key: 'invigilator',
      header: 'Invigilator',
      sortable: true,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => handleEdit(row as unknown as ExamSchedule)}>
            <Eye className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.id)} className="text-red-600 hover:text-red-700">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const rows: ScheduleRow[] = schedules.map((schedule) => ({
    id: schedule.id,
    examination: schedule.examination?.name || schedule.examination?.code || '—',
    subject: schedule.classSubject?.subject?.name || '—',
    grade: schedule.classSubject?.class?.gradeLevel?.name || '—',
    section: schedule.classSubject?.class?.name || '—',
    date: schedule.date ? format(new Date(schedule.date), 'MMM d, yyyy') : '—',
    time: `${schedule.startTime} - ${schedule.endTime}`,
    room: schedule.room || '—',
    invigilator: schedule.invigilator
      ? `${schedule.invigilator.firstName} ${schedule.invigilator.lastName}`.trim()
      : '—',
  }));

  if (isLoading) return <LoadingState message="Loading exam schedules..." />;
  if (error) return <ErrorState message="Failed to load exam schedules" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Schedules"
        description="View and manage examination timetable entries"
        action={
          <Button onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-2" /> Create Schedule
          </Button>
        }
      />

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="examination" className="sr-only">Examination</Label>
            <Select value={filters.examinationId || ''} onValueChange={handleExaminationChange}>
              <SelectTrigger id="examination">
                <SelectValue placeholder="All Examinations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Examinations</SelectItem>
                {examinations.map((exam: Examination) => (
                  <SelectItem key={exam.id} value={exam.id}>
                    {exam.code} - {exam.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="classSubject" className="sr-only">Class Subject</Label>
            <Select value={filters.classSubjectId || ''} onValueChange={handleClassSubjectChange}>
              <SelectTrigger id="classSubject">
                <SelectValue placeholder="All Class Subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Class Subjects</SelectItem>
                {classSubjects.map((cs: any) => (
                  <SelectItem key={cs.id} value={cs.id}>
                    {cs.classSubject?.subject?.name || cs.subject?.name || '—'} - {cs.classSubject?.class?.name || cs.class?.name || '—'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="date" className="sr-only">Date</Label>
            <Input
              id="date"
              type="date"
              value={filters.date || ''}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {/* Schedules Table */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-64 text-red-500">
            Failed to load exam schedules
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No exam schedules"
            description="Create a schedule to get started"
            illustration="calendar"
            action={{ label: "Create Schedule", onClick: handleCreate }}
          />
        ) : (
          <>
            <DataTable
              data={rows}
              columns={columns}
              keyExtractor={(r) => r.id}
              searchPlaceholder="Search schedules..."
              emptyMessage="No schedules found"
            />

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <p className="text-sm text-gray-500">
                  Showing {(filters.page - 1) * (filters.limit || 10) + 1} to{' '}
                  {Math.min(filters.page * (filters.limit || 10), total)} of {total} results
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

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateDialogOpen || isEditDialogOpen} onOpenChange={(open) => { if (!open) { setIsCreateDialogOpen(false); setIsEditDialogOpen(false); resetForm(); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSchedule ? 'Edit Exam Schedule' : 'Create Exam Schedule'}</DialogTitle>
            <DialogDescription>
              {editingSchedule
                ? 'Update the exam schedule details below.'
                : 'Fill in the details to create a new exam schedule.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="examinationId">Examination *</Label>
                <Select value={formData.examinationId} onValueChange={(value) => setFormData((prev) => ({ ...prev, examinationId: value }))}>
                  <SelectTrigger id="examinationId">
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
                <Label htmlFor="classSubjectId">Class Subject *</Label>
                <Select value={formData.classSubjectId} onValueChange={(value) => setFormData((prev) => ({ ...prev, classSubjectId: value }))}>
                  <SelectTrigger id="classSubjectId">
                    <SelectValue placeholder="Select class subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {classSubjects.map((cs: any) => (
                      <SelectItem key={cs.id} value={cs.id}>
                        {cs.classSubject?.subject?.name || cs.subject?.name || '—'} - {cs.classSubject?.class?.name || cs.class?.name || '—'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="date">Date *</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="room">Room</Label>
                  <Input
                    id="room"
                    value={formData.room}
                    onChange={(e) => setFormData((prev) => ({ ...prev, room: e.target.value }))}
                    placeholder="e.g., Room 101"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time *</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData((prev) => ({ ...prev, startTime: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time *</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData((prev) => ({ ...prev, endTime: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="invigilatorId">Invigilator</Label>
                <Input
                  id="invigilatorId"
                  value={formData.invigilatorId}
                  onChange={(e) => setFormData((prev) => ({ ...prev, invigilatorId: e.target.value }))}
                  placeholder="Teacher ID (optional)"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Input
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Optional notes"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsCreateDialogOpen(false); setIsEditDialogOpen(false); resetForm(); }}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || createMutation.isPending || updateMutation.isPending}>
                {isSubmitting || createMutation.isPending || updateMutation.isPending ? 'Saving...' : editingSchedule ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}