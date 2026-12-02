import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { academicApi, examinationApi } from '@/services/api';
import { Examination, ExaminationStatus, ExaminationType, PaginatedResponse, AcademicYear, Semester, GradeLevel, Stream } from '@/types/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { Plus, Search, Calendar, Eye, Edit, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

interface ExaminationFilters {
  academicYearId?: string;
  semesterId?: string;
  gradeLevelId?: string;
  streamId?: string;
  status?: ExaminationStatus;
  type?: ExaminationType;
  search?: string;
  page?: number;
  limit?: number;
}

interface ExaminationFormData {
  name: string;
  code: string;
  type: ExaminationType;
  academicYearId: string;
  semesterId: string;
  gradeLevelId?: string;
  streamId?: string;
  startDate: string;
  endDate: string;
  description?: string;
  instructions?: string;
}

const statusColors: Record<ExaminationStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  SCHEDULED: 'bg-blue-100 text-blue-800',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
  ARCHIVED: 'bg-purple-100 text-purple-800',
};

const typeColors: Record<ExaminationType, string> = {
  MIDTERM: 'bg-blue-100 text-blue-800',
  FINAL: 'bg-indigo-100 text-indigo-800',
  PRACTICAL: 'bg-green-100 text-green-800',
  MAKEUP: 'bg-orange-100 text-orange-800',
  EXTERNAL: 'bg-purple-100 text-purple-800',
};

export const Examinations: React.FC = () => {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ExaminationFilters>({
    page: 1,
    limit: 10,
    search: '',
  });
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingExamination, setEditingExamination] = useState<Examination | null>(null);
  const [formData, setFormData] = useState<ExaminationFormData>({
    name: '',
    code: '',
    type: 'MIDTERM',
    academicYearId: '',
    semesterId: '',
    gradeLevelId: '',
    streamId: '',
    startDate: '',
    endDate: '',
    description: '',
    instructions: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch academic years and semesters for dropdowns
  const { data: academicYearsResponse } = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => academicApi.getAcademicYears('', { skip: 0, take: 100 }),
  });
  const academicYears = academicYearsResponse?.data || [];

  const { data: semesters } = useQuery({
    queryKey: ['semesters', filters.academicYearId],
    queryFn: () => academicApi.getSemesters(filters.academicYearId!),
    enabled: !!filters.academicYearId,
  });

  const { data: gradeLevelsResponse } = useQuery({
    queryKey: ['grade-levels'],
    queryFn: () => academicApi.getGradeLevels('', { skip: 0, take: 100 }),
  });
  const gradeLevels = gradeLevelsResponse?.data || [];

  const { data: streamsResponse } = useQuery({
    queryKey: ['streams', filters.gradeLevelId],
    queryFn: () => academicApi.getStreams(filters.gradeLevelId!, { skip: 0, take: 100 }),
    enabled: !!filters.gradeLevelId,
  });
  const streams = streamsResponse?.data || [];

  // Fetch examinations
  const { data: examinationsResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['examinations', filters],
    queryFn: async () => {
      return examinationApi.getExaminations({
        skip: (filters.page - 1) * (filters.limit || 10),
        take: filters.limit || 10,
        academicYearId: filters.academicYearId,
        semesterId: filters.semesterId,
        gradeLevelId: filters.gradeLevelId,
        streamId: filters.streamId,
        status: filters.status,
        type: filters.type,
        search: filters.search,
      });
    },
  });

  // Create examination mutation
  const createMutation = useMutation({
    mutationFn: (data: ExaminationFormData) => examinationApi.createExamination(data),
    onSuccess: () => {
      toast.success('Examination created successfully');
      queryClient.invalidateQueries({ queryKey: ['examinations'] });
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create examination');
    },
  });

  // Update examination mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ExaminationFormData> }) => examinationApi.updateExamination(id, data),
    onSuccess: () => {
      toast.success('Examination updated successfully');
      queryClient.invalidateQueries({ queryKey: ['examinations'] });
      setIsEditDialogOpen(false);
      setEditingExamination(null);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update examination');
    },
  });

  // Delete examination mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => examinationApi.deleteExamination(id),
    onSuccess: () => {
      toast.success('Examination deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['examinations'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete examination');
    },
  });

  // Schedule examination mutation
  const scheduleMutation = useMutation({
    mutationFn: (id: string) => examinationApi.scheduleExamination(id),
    onSuccess: () => {
      toast.success('Examination scheduled successfully');
      queryClient.invalidateQueries({ queryKey: ['examinations'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to schedule examination');
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      type: 'MIDTERM',
      academicYearId: '',
      semesterId: '',
      gradeLevelId: '',
      streamId: '',
      startDate: '',
      endDate: '',
      description: '',
      instructions: '',
    });
  };

  const handleCreate = () => {
    setEditingExamination(null);
    resetForm();
    setIsCreateDialogOpen(true);
  };

  const handleEdit = (examination: Examination) => {
    setEditingExamination(examination);
    setFormData({
      name: examination.name,
      code: examination.code,
      type: examination.type,
      academicYearId: examination.academicYearId,
      semesterId: examination.semesterId,
      gradeLevelId: examination.gradeLevelId || '',
      streamId: examination.streamId || '',
      startDate: examination.startDate.split('T')[0],
      endDate: examination.endDate.split('T')[0],
      description: examination.description || '',
      instructions: examination.instructions || '',
    });
    setIsEditDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (editingExamination) {
      updateMutation.mutate({ id: editingExamination.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this examination? This action cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const handleSchedule = (id: string) => {
    if (window.confirm('Schedule this examination? This will change its status to SCHEDULED.')) {
      scheduleMutation.mutate(id);
    }
  };

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleSearchChange = (search: string) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  };

  const handleStatusChange = (status: ExaminationStatus | undefined) => {
    setFilters((prev) => ({ ...prev, status, page: 1 }));
  };

  const handleTypeChange = (type: ExaminationType | undefined) => {
    setFilters((prev) => ({ ...prev, type, page: 1 }));
  };

  const handleAcademicYearChange = (academicYearId: string) => {
    setFilters((prev) => ({ ...prev, academicYearId: academicYearId || undefined, semesterId: undefined, page: 1 }));
  };

  const handleSemesterChange = (semesterId: string) => {
    setFilters((prev) => ({ ...prev, semesterId: semesterId || undefined, page: 1 }));
  };

  const handleGradeLevelChange = (gradeLevelId: string) => {
    setFilters((prev) => ({ ...prev, gradeLevelId: gradeLevelId || undefined, streamId: undefined, page: 1 }));
  };

  const handleStreamChange = (streamId: string) => {
    setFilters((prev) => ({ ...prev, streamId: streamId || undefined, page: 1 }));
  };

  const examinations = examinationsResponse?.data || [];
  const total = examinationsResponse?.meta?.total || 0;
  const totalPages = Math.ceil(total / (filters.limit || 10));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Examinations</h1>
          <p className="text-gray-500">Manage examinations and schedules</p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Create Examination
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <Label htmlFor="search" className="sr-only">Search</Label>
              <Input
                id="search"
                placeholder="Search examinations..."
                value={filters.search || ''}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <Label htmlFor="academicYear" className="sr-only">Academic Year</Label>
              <Select value={filters.academicYearId || ''} onValueChange={handleAcademicYearChange}>
                <SelectTrigger id="academicYear">
                  <SelectValue placeholder="Academic Year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((year: AcademicYear) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="semester" className="sr-only">Semester</Label>
              <Select value={filters.semesterId || ''} onValueChange={handleSemesterChange} disabled={!filters.academicYearId}>
                <SelectTrigger id="semester">
                  <SelectValue placeholder="Semester" />
                </SelectTrigger>
                <SelectContent>
                  {semesters?.map((sem: Semester) => (
                    <SelectItem key={sem.id} value={sem.id}>
                      {sem.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="status" className="sr-only">Status</Label>
              <Select value={filters.status || ''} onValueChange={handleStatusChange}>
                <SelectTrigger id="status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Statuses</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="type" className="sr-only">Type</Label>
              <Select value={filters.type || ''} onValueChange={handleTypeChange}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Types</SelectItem>
                  <SelectItem value="MIDTERM">Midterm</SelectItem>
                  <SelectItem value="FINAL">Final</SelectItem>
                  <SelectItem value="PRACTICAL">Practical</SelectItem>
                  <SelectItem value="MAKEUP">Makeup</SelectItem>
                  <SelectItem value="EXTERNAL">External</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Examinations Table */}
      <Card>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-64 text-red-500">
              Failed to load examinations
            </div>
          ) : examinations.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-gray-500">
              No examinations found
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Academic Year</TableHead>
                      <TableHead>Semester</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-48">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {examinations.map((examination) => (
                      <TableRow key={examination.id}>
                        <TableCell className="font-mono font-medium">{examination.code}</TableCell>
                        <TableCell>{examination.name}</TableCell>
                        <TableCell>
                          <Badge className={typeColors[examination.type]}>
                            {examination.type}
                          </Badge>
                        </TableCell>
                        <TableCell>{examination.academicYear?.name}</TableCell>
                        <TableCell>{examination.semester?.name}</TableCell>
                        <TableCell>
                          {format(new Date(examination.startDate), 'MMM d, yyyy')} -{' '}
                          {format(new Date(examination.endDate), 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell>
                          <Badge className={statusColors[examination.status]}>
                            {examination.status.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(examination)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            {examination.status === 'DRAFT' && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => handleSchedule(examination.id)}>
                                  <Calendar className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => handleDelete(examination.id)} className="text-red-600 hover:text-red-700">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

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
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingExamination ? 'Edit Examination' : 'Create Examination'}</DialogTitle>
            <DialogDescription>
              {editingExamination
                ? 'Update the examination details below.'
                : 'Fill in the details to create a new examination.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Semester 1 Midterm Exams"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="code">Code *</Label>
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) => setFormData((prev) => ({ ...prev, code: e.target.value }))}
                    placeholder="e.g., MIDTERM-2024-S1"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Type *</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData((prev) => ({ ...prev, type: value as ExaminationType }))}>
                    <SelectTrigger id="type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MIDTERM">Midterm</SelectItem>
                      <SelectItem value="FINAL">Final</SelectItem>
                      <SelectItem value="PRACTICAL">Practical</SelectItem>
                      <SelectItem value="MAKEUP">Makeup</SelectItem>
                      <SelectItem value="EXTERNAL">External</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="academicYearId">Academic Year *</Label>
                  <Select value={formData.academicYearId} onValueChange={(value) => setFormData((prev) => ({ ...prev, academicYearId: value, semesterId: '' }))}>
                    <SelectTrigger id="academicYearId">
                      <SelectValue placeholder="Select academic year" />
                    </SelectTrigger>
                    <SelectContent>
                      {academicYears.map((year: AcademicYear) => (
                        <SelectItem key={year.id} value={year.id}>
                          {year.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="semesterId">Semester *</Label>
                  <Select value={formData.semesterId} onValueChange={(value) => setFormData((prev) => ({ ...prev, semesterId: value }))} disabled={!formData.academicYearId}>
                    <SelectTrigger id="semesterId">
                      <SelectValue placeholder="Select semester" />
                    </SelectTrigger>
                    <SelectContent>
                      {semesters?.map((sem: Semester) => (
                        <SelectItem key={sem.id} value={sem.id}>
                          {sem.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gradeLevelId">Grade Level</Label>
                  <Select value={formData.gradeLevelId} onValueChange={(value) => setFormData((prev) => ({ ...prev, gradeLevelId: value, streamId: '' }))}>
                    <SelectTrigger id="gradeLevelId">
                      <SelectValue placeholder="Select grade level (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Grades</SelectItem>
                      {gradeLevels.map((grade: GradeLevel) => (
                        <SelectItem key={grade.id} value={grade.id}>
                          {grade.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="streamId">Stream</Label>
                  <Select value={formData.streamId} onValueChange={(value) => setFormData((prev) => ({ ...prev, streamId: value }))} disabled={!formData.gradeLevelId}>
                    <SelectTrigger id="streamId">
                      <SelectValue placeholder="Select stream (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Streams</SelectItem>
                      {streams?.map((stream: Stream) => (
                        <SelectItem key={stream.id} value={stream.id}>
                          {stream.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, startDate: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date *</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, endDate: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="instructions">Instructions</Label>
                <Input
                  id="instructions"
                  value={formData.instructions}
                  onChange={(e) => setFormData((prev) => ({ ...prev, instructions: e.target.value }))}
                  placeholder="Optional instructions for the examination"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsCreateDialogOpen(false); setIsEditDialogOpen(false); resetForm(); }}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || createMutation.isPending || updateMutation.isPending}>
                {isSubmitting || createMutation.isPending || updateMutation.isPending ? 'Saving...' : editingExamination ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Examinations;