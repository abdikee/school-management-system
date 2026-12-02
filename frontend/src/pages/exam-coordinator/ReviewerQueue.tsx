import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examinationApi } from '@/services/api';
import { ReviewQueueItem, MarkStatus, PaginatedResponse, Examination, ExamSchedule, ExamMark } from '@/types/api';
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
import { Search, Eye, RefreshCw, ChevronLeft, ChevronRight, CheckCircle, XCircle, ArrowLeft, ArrowRight, History } from 'lucide-react';
import { toast } from 'sonner';

interface ReviewerQueueFilters {
  examinationId?: string;
  teacherId?: string;
  page?: number;
  limit?: number;
}

interface ReviewQueueRow {
  id: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  examination: string;
  schedule: string;
  subject: string;
  className: string;
  score: number;
  gradedBy: string;
  gradedAt: string;
  feedback: string;
  markStatus: MarkStatus;
}

const markStatusColors: Record<MarkStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  RETURNED: 'bg-orange-100 text-orange-800',
  APPROVED: 'bg-green-100 text-green-800',
  PUBLISHED: 'bg-purple-100 text-purple-800',
  CORRECTED: 'bg-indigo-100 text-indigo-800',
};

export function ExamCoordinatorReviewerQueue() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ReviewerQueueFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedItem, setSelectedItem] = useState<ReviewQueueItem | null>(null);
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<'APPROVE' | 'RETURN'>('APPROVE');
  const [reviewReason, setReviewReason] = useState('');
  const [reviewScore, setReviewScore] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'pending' | 'reviewed'>('pending');

  // Fetch examinations for filter
  const { data: examinationsResponse } = useQuery({
    queryKey: ['examinations-for-review'],
    queryFn: () => examinationApi.getExaminations({ take: 100 }),
  });
  const examinations = examinationsResponse?.data || [];

  // Fetch reviewer queue
  const { data: queueResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['reviewer-queue', filters, activeTab],
    queryFn: async () => {
      return examinationApi.getReviewerQueue({
        skip: (filters.page - 1) * (filters.limit || 20),
        take: filters.limit || 20,
        examinationId: filters.examinationId,
        teacherId: filters.teacherId,
      });
    },
  });

  // Review marks mutation
  const reviewMutation = useMutation({
    mutationFn: (data: { examinationId: string; scheduleId: string; action: 'APPROVE' | 'RETURN'; studentId?: string; reason?: string; newScore?: number }) =>
      examinationApi.reviewMarks(data.examinationId, data.scheduleId, { action: data.action, studentId: data.studentId, reason: data.reason }),
    onSuccess: (result) => {
      toast.success(`${result.count} mark(s) ${reviewAction === 'APPROVE' ? 'approved' : 'returned for correction'}`);
      queryClient.invalidateQueries({ queryKey: ['reviewer-queue'] });
      setIsReviewDialogOpen(false);
      setSelectedItem(null);
      setReviewReason('');
      setReviewScore(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || `Failed to ${reviewAction.toLowerCase()} marks`);
    },
  });

  const handleExaminationChange = (examinationId: string) => {
    setFilters(prev => ({ ...prev, examinationId: examinationId || undefined, page: 1 }));
  };

  const handlePageChange = (newPage: number) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const openReviewDialog = (item: ReviewQueueItem, action: 'APPROVE' | 'RETURN') => {
    setSelectedItem(item);
    setReviewAction(action);
    setIsReviewDialogOpen(true);
    if (action === 'RETURN') {
      setReviewScore(item.score);
    }
  };

  const handleReviewSubmit = () => {
    if (!selectedItem) return;

    const examinationId = selectedItem.examinationId || '';
    const scheduleId = selectedItem.classSubjectId || '';

    if (reviewAction === 'RETURN' && (!reviewReason.trim() || reviewScore === null)) {
      toast.error('Reason and adjusted score are required when returning for correction');
      return;
    }

    reviewMutation.mutate({
      examinationId,
      scheduleId,
      action: reviewAction,
      studentId: selectedItem.studentId,
      reason: reviewReason,
      newScore: reviewScore ?? undefined,
    });
  };

  const queue = queueResponse?.data || [];
  const total = queueResponse?.meta?.total || 0;
  const totalPages = Math.ceil(total / (filters.limit || 20));

  const columns: Column<ReviewQueueRow>[] = [
    { key: 'studentIdNumber', header: 'Student ID', sortable: true },
    { key: 'studentName', header: 'Student Name', sortable: true },
    { key: 'examination', header: 'Examination', sortable: true },
    { key: 'subject', header: 'Subject', sortable: true },
    { key: 'className', header: 'Class', sortable: true },
    {
      key: 'score',
      header: 'Score',
      align: 'center',
    },
    { key: 'gradedBy', header: 'Graded By', sortable: true },
    {
      key: 'gradedAt',
      header: 'Graded At',
      render: (value) => format(new Date(value), 'MMM d, yyyy HH:mm'),
    },
    {
      key: 'markStatus',
      header: 'Status',
      render: (value) => (
        <StatusBadge
          status={
            value === 'SUBMITTED' ? 'pending' :
            value === 'RETURNED' ? 'warning' :
            value === 'APPROVED' ? 'approved' : 'default'
          }
          label={value}
        />
      ),
    },
    { key: 'feedback', header: 'Teacher Feedback' },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openReviewDialog(row as unknown as ReviewQueueItem, 'APPROVE')}
            className="text-green-600 hover:text-green-700"
            title="Approve"
            disabled={row.markStatus !== 'SUBMITTED' && row.markStatus !== 'RETURNED'}
          >
            <CheckCircle className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => openReviewDialog(row as unknown as ReviewQueueItem, 'RETURN')}
            className="text-orange-600 hover:text-orange-700"
            title="Return for Correction"
            disabled={row.markStatus !== 'SUBMITTED' && row.markStatus !== 'RETURNED'}
          >
            <XCircle className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              // View mark history
            }}
            className="text-blue-600 hover:text-blue-700"
            title="View History"
          >
            <History className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const rows: ReviewQueueRow[] = queue.map((item) => ({
    id: item.id,
    studentId: item.studentId,
    studentName: item.student
      ? `${item.student.user?.firstName || ''} ${item.student.user?.lastName || ''}`.trim()
      : '—',
    studentIdNumber: item.student?.studentId || '—',
    examination: item.examination?.name || '—',
    schedule: item.schedule?.subject || '—',
    subject: item.classSubject?.subject?.name || '—',
    className: item.classSubject?.class?.name || '—',
    score: item.score,
    gradedBy: item.gradedBy
      ? `${item.gradedBy.firstName} ${item.gradedBy.lastName}`.trim()
      : '—',
    gradedAt: item.gradedAt || item.createdAt,
    feedback: item.feedback || '—',
    markStatus: item.markStatus,
  }));

  // Filter for pending vs reviewed
  const pendingRows = rows.filter(r => r.markStatus === 'SUBMITTED' || r.markStatus === 'RETURNED');
  const reviewedRows = rows.filter(r => r.markStatus === 'APPROVED' || r.markStatus === 'PUBLISHED');

  const displayRows = activeTab === 'pending' ? pendingRows : reviewedRows;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviewer Queue"
        description="Review and approve or return submitted marks"
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="examination" className="sr-only">Examination</Label>
              <Select value={filters.examinationId || ''} onValueChange={handleExaminationChange}>
                <SelectTrigger id="examination">
                  <SelectValue placeholder="All Examinations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Examinations</SelectItem>
                  {examinations.map((exam) => (
                    <SelectItem key={exam.id} value={exam.id}>
                      {exam.code} - {exam.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="teacher" className="sr-only">Teacher</Label>
              <Input
                id="teacher"
                placeholder="Teacher ID (optional)"
                value={filters.teacherId || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, teacherId: e.target.value || undefined, page: 1 }))}
                className="w-full"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="pending">
            Pending Review ({pendingRows.length})
          </TabsTrigger>
          <TabsTrigger value="reviewed">
            Reviewed ({reviewedRows.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : error ? (
              <div className="flex items-center justify-center h-64 text-red-500">
                Failed to load reviewer queue
              </div>
            ) : displayRows.length === 0 ? (
              <EmptyState
                title={activeTab === 'pending' ? "No marks pending review" : "No reviewed marks"}
                description={activeTab === 'pending' ? "Submitted marks awaiting review will appear here" : "Approved and published marks will appear here"}
                illustration="document"
              />
            ) : (
              <>
                <DataTable
                  data={displayRows}
                  columns={columns}
                  keyExtractor={(r) => r.id}
                  searchPlaceholder="Search review queue..."
                  emptyMessage="No items found"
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
        </TabsContent>

        <TabsContent value="reviewed" className="mt-4">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            {displayRows.length === 0 ? (
              <EmptyState
                title="No reviewed marks"
                description="Approved and published marks will appear here"
                illustration="document"
              />
            ) : (
              <DataTable
                data={displayRows}
                columns={columns.filter(c => c.key !== 'actions')}
                keyExtractor={(r) => r.id}
                searchPlaceholder="Search reviewed marks..."
                emptyMessage="No reviewed marks found"
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{reviewAction === 'APPROVE' ? 'Approve Mark' : 'Return Mark for Correction'}</DialogTitle>
            <DialogDescription>
              {reviewAction === 'APPROVE'
                ? `Approve the mark for ${selectedItem?.studentName || 'the student'}?`
                : `Return the mark for ${selectedItem?.studentName || 'the student'} for correction?`}
            </DialogDescription>
          </DialogHeader>
          {selectedItem && (
            <div className="py-4 space-y-4 border-y">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Student</p>
                  <p className="font-medium">{selectedItem.studentName}</p>
                </div>
                <div>
                  <p className="text-gray-500">Student ID</p>
                  <p className="font-medium">{selectedItem.studentIdNumber}</p>
                </div>
                <div>
                  <p className="text-gray-500">Subject</p>
                  <p className="font-medium">{selectedItem.subject}</p>
                </div>
                <div>
                  <p className="text-gray-500">Class</p>
                  <p className="font-medium">{selectedItem.className}</p>
                </div>
                <div>
                  <p className="text-gray-500">Current Score</p>
                  <p className="font-medium text-lg">{selectedItem.score}</p>
                </div>
                <div>
                  <p className="text-gray-500">Graded By</p>
                  <p className="font-medium">{selectedItem.gradedBy}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-gray-500">Teacher Feedback</p>
                  <p className="font-medium">{selectedItem.feedback || '—'}</p>
                </div>
              </div>

              {reviewAction === 'RETURN' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reviewScore">Adjusted Score *</Label>
                    <Input
                      id="reviewScore"
                      type="number"
                      min="0"
                      step="0.5"
                      value={reviewScore ?? ''}
                      onChange={(e) => setReviewScore(e.target.value ? parseFloat(e.target.value) : null)}
                      placeholder="Enter corrected score"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reviewReason">Reason for Return *</Label>
                    <Input
                      id="reviewReason"
                      value={reviewReason}
                      onChange={(e) => setReviewReason(e.target.value)}
                      placeholder="Explain why the mark is being returned for correction"
                      required
                    />
                  </div>
                </div>
              )}

              {reviewAction === 'APPROVE' && (
                <div className="space-y-2">
                  <Label htmlFor="approveReason">Approval Notes (Optional)</Label>
                  <Input
                    id="approveReason"
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    placeholder="Optional notes for approval"
                  />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setIsReviewDialogOpen(false); setSelectedItem(null); setReviewReason(''); setReviewScore(null); }}>
              Cancel
            </Button>
            <Button
              type="submit"
              onClick={handleReviewSubmit}
              disabled={reviewMutation.isPending}
              variant={reviewAction === 'APPROVE' ? 'default' : 'destructive'}
            >
              {reviewMutation.isPending ? 'Processing...' : reviewAction === 'APPROVE' ? 'Approve' : 'Return for Correction'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}