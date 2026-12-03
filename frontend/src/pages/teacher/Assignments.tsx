import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, FileText, Plus, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { assignmentsApi } from "@/services/api";
import type { StudentAssignmentRecord, StudentAssignmentSubmission, TeachingSubjectRecord } from "@/types/api";
import { formatDate, formatDateTime } from "@/lib/utils";

const EMPTY_FORM = {
  title: "",
  instructions: "",
  classSubjectId: "",
  dueAt: "",
  maxPoints: 10,
};

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SubmissionReview({
  assignment,
  submission,
}: {
  assignment: StudentAssignmentRecord;
  submission: StudentAssignmentSubmission;
}) {
  const queryClient = useQueryClient();
  const [points, setPoints] = useState(submission.pointsAwarded ?? 0);
  const [feedback, setFeedback] = useState(submission.feedback ?? "");
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["teacher-assignment-submissions", assignment.id] });
    await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
  };
  const gradeMutation = useMutation({
    mutationFn: () => assignmentsApi.gradeSubmission(assignment.id, submission.id, points, feedback),
    onSuccess: async () => { toast.success("Formative feedback saved."); await refresh(); },
    onError: () => toast.error("Unable to grade this submission."),
  });
  const returnMutation = useMutation({
    mutationFn: () => assignmentsApi.returnSubmission(assignment.id, submission.id, feedback),
    onSuccess: async () => { toast.success("Work returned for revision."); await refresh(); },
    onError: () => toast.error("Unable to return this submission."),
  });
  const canReview = submission.status === "SUBMITTED";

  return (
    <div className="space-y-3 rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{submission.student?.user.firstName} {submission.student?.user.lastName}</p>
          <p className="text-xs text-muted-foreground">{submission.student?.studentId} · {formatDateTime(submission.submittedAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          {submission.isLate && <Badge variant="destructive">Late</Badge>}
          <Badge variant={submission.status === "GRADED" ? "default" : "secondary"}>{submission.status}</Badge>
        </div>
      </div>
      {submission.content && <p className="whitespace-pre-wrap text-sm">{submission.content}</p>}
      {submission.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {submission.attachments.map((attachment) => (
            <Button
              key={attachment.id}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => assignmentsApi.downloadSubmissionFile(assignment.id, submission.id, attachment.id)
                .then((blob) => saveBlob(blob, attachment.originalName))
                .catch(() => toast.error("Unable to download this submission."))}
            >
              <Download className="mr-2 h-4 w-4" />{attachment.originalName}
            </Button>
          ))}
        </div>
      )}
      {!canReview ? (
        <p className="text-sm text-muted-foreground">
          {submission.pointsAwarded !== null ? `${submission.pointsAwarded} / ${assignment.maxPoints} points` : "Awaiting resubmission"}
          {submission.feedback ? ` · ${submission.feedback}` : ""}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-[140px_1fr_auto] md:items-end">
          <div className="space-y-1">
            <Label htmlFor={`points-${submission.id}`}>Formative points</Label>
            <Input
              id={`points-${submission.id}`}
              type="number"
              min={0}
              max={assignment.maxPoints}
              step="0.1"
              value={points}
              onChange={(event) => setPoints(Number(event.target.value))}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`feedback-${submission.id}`}>Feedback</Label>
            <Textarea
              id={`feedback-${submission.id}`}
              rows={2}
              maxLength={5000}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={returnMutation.isPending || !feedback.trim()}
              onClick={() => returnMutation.mutate()}
            >
              Return
            </Button>
            <Button
              type="button"
              disabled={gradeMutation.isPending || points < 0 || points > assignment.maxPoints}
              onClick={() => gradeMutation.mutate()}
            >
              <Check className="mr-2 h-4 w-4" /> Grade
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TeacherAssignmentCard({
  assignment,
  onChanged,
}: {
  assignment: StudentAssignmentRecord;
  onChanged: () => Promise<void>;
}) {
  const [showSubmissions, setShowSubmissions] = useState(false);
  const [attachment, setAttachment] = useState<File | undefined>();
  const [attachmentInputKey, setAttachmentInputKey] = useState(0);
  const isDraft = assignment.status === "DRAFT";
  const submissionsQuery = useQuery({
    queryKey: ["teacher-assignment-submissions", assignment.id],
    queryFn: () => assignmentsApi.getSubmissions(assignment.id),
    enabled: showSubmissions,
  });
  const publishMutation = useMutation({
    mutationFn: () => assignmentsApi.publish(assignment.id),
    onSuccess: async () => { toast.success("Assignment published."); await onChanged(); },
    onError: () => toast.error("Unable to publish assignment."),
  });
  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!attachment) throw new Error("Choose an attachment first");
      return assignmentsApi.uploadAssignmentFile(assignment.id, attachment);
    },
    onSuccess: async () => {
      toast.success("Attachment uploaded.");
      setAttachment(undefined);
      setAttachmentInputKey((key) => key + 1);
      await onChanged();
    },
    onError: () => toast.error("Unable to upload the attachment."),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">{assignment.title}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {assignment.classSubject.class?.name} · {assignment.classSubject.subject.name}
            {" · "}Due {formatDate(assignment.dueAt)} · {assignment.maxPoints} formative points
          </p>
        </div>
        <Badge variant={isDraft ? "secondary" : "default"}>{assignment.status}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {assignment.instructions && <p className="whitespace-pre-wrap text-sm">{assignment.instructions}</p>}
        {assignment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {assignment.attachments.map((item) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => assignmentsApi.downloadAssignmentFile(assignment.id, item.id)
                  .then((blob) => saveBlob(blob, item.originalName))
                  .catch(() => toast.error("Unable to download this file."))}
              >
                <Download className="mr-2 h-4 w-4" />{item.originalName}
              </Button>
            ))}
          </div>
        )}
        {isDraft && (
          <div className="flex flex-wrap items-end gap-3 border-t border-border/70 pt-4">
            <div className="min-w-0 flex-1 space-y-1">
              <Label htmlFor={`attachment-${assignment.id}`}>Assignment attachment (PDF, PNG, JPEG; max 5 MB)</Label>
              <Input
                key={attachmentInputKey}
                id={`attachment-${assignment.id}`}
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={(event) => setAttachment(event.target.files?.[0])}
              />
            </div>
            <Button type="button" variant="outline" disabled={!attachment || uploadMutation.isPending} onClick={() => uploadMutation.mutate()}>
              <Upload className="mr-2 h-4 w-4" />Upload file
            </Button>
            <Button type="button" disabled={publishMutation.isPending} onClick={() => publishMutation.mutate()}>
              <Send className="mr-2 h-4 w-4" />Publish
            </Button>
          </div>
        )}
        <div className="border-t border-border/70 pt-4">
          <Button type="button" variant="outline" onClick={() => setShowSubmissions((value) => !value)}>
            {showSubmissions ? "Hide submissions" : `Review submissions (${assignment._count?.submissions ?? 0})`}
          </Button>
          {showSubmissions && (
            <div className="mt-4 space-y-3">
              {submissionsQuery.isLoading ? <LoadingState size="sm" message="Loading submissions..." /> : null}
              {submissionsQuery.isError ? (
                <ErrorState message="Unable to load submissions." onRetry={() => { void submissionsQuery.refetch(); }} />
              ) : null}
              {submissionsQuery.data?.length === 0 && <p className="text-sm text-muted-foreground">No student submissions yet.</p>}
              {submissionsQuery.data?.map((submission) => (
                <SubmissionReview key={submission.id} assignment={assignment} submission={submission} />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function TeacherAssignments() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [attachment, setAttachment] = useState<File | undefined>();
  const [createAttachmentInputKey, setCreateAttachmentInputKey] = useState(0);
  const subjectsQuery = useQuery({
    queryKey: ["assignment-teaching-subjects"],
    queryFn: () => assignmentsApi.getTeachingSubjects(),
  });
  const assignmentsQuery = useQuery({
    queryKey: ["teacher-assignments"],
    queryFn: () => assignmentsApi.getTeachingAssignments(),
  });
  const refreshAssignments = async () => {
    await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
  };
  const createMutation = useMutation({
    mutationFn: async () => {
      const created = await assignmentsApi.create({
        ...form,
        dueAt: new Date(form.dueAt).toISOString(),
        maxPoints: Number(form.maxPoints),
      });
      if (attachment) {
        try {
          await assignmentsApi.uploadAssignmentFile(created.id, attachment);
        } catch (error) {
          await refreshAssignments();
          throw error;
        }
      }
      return created;
    },
    onSuccess: async () => {
      toast.success("Draft assignment created.");
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      setAttachment(undefined);
      setCreateAttachmentInputKey((key) => key + 1);
      await refreshAssignments();
    },
    onError: () => toast.error("Unable to create the assignment. If it was created before an upload failed, check the draft list."),
  });

  if (subjectsQuery.isLoading || assignmentsQuery.isLoading) return <LoadingState message="Loading your assignments..." />;
  if (subjectsQuery.isError || assignmentsQuery.isError || !subjectsQuery.data || !assignmentsQuery.data) {
    return (
      <ErrorState
        title="Assignments unavailable"
        message="Unable to load your teaching assignments. Please try again."
        onRetry={() => { void subjectsQuery.refetch(); void assignmentsQuery.refetch(); }}
      />
    );
  }

  const subjects: TeachingSubjectRecord[] = subjectsQuery.data;
  const assignments: StudentAssignmentRecord[] = assignmentsQuery.data;
  const handleCreate = () => {
    if (!form.title.trim() || !form.classSubjectId || !form.dueAt || form.maxPoints <= 0) {
      toast.error("Complete the title, class subject, due date, and points.");
      return;
    }
    if (new Date(form.dueAt).getTime() <= Date.now()) {
      toast.error("Due date must be in the future.");
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Create class work, publish instructions, and review student submissions."
        action={<Button onClick={() => setDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Create assignment</Button>}
      />
      {assignments.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-10 w-10 text-muted-foreground" />}
          title="No assignments yet"
          description="Create a draft for one of your assigned class subjects."
          action={{ label: "Create assignment", onClick: () => setDialogOpen(true) }}
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((assignment) => (
            <TeacherAssignmentCard key={assignment.id} assignment={assignment} onChanged={refreshAssignments} />
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create assignment</DialogTitle>
            <DialogDescription>New assignments remain drafts until you publish them.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="assignment-title">Title</Label>
              <Input id="assignment-title" value={form.title} maxLength={160} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="assignment-subject">Assigned class subject</Label>
              <select
                id="assignment-subject"
                value={form.classSubjectId}
                onChange={(event) => setForm({ ...form, classSubjectId: event.target.value })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select a class and subject</option>
                {subjects.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.class.name} · {item.subject.name} ({item.class.academicYear.name})
                  </option>
                ))}
              </select>
              {subjects.length === 0 && <p className="text-sm text-amber-700">No assigned class subjects are available.</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="assignment-due">Due date and time</Label>
                <Input id="assignment-due" type="datetime-local" value={form.dueAt} onChange={(event) => setForm({ ...form, dueAt: event.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="assignment-points">Maximum formative points</Label>
                <Input id="assignment-points" type="number" min={0.01} max={100000} step="0.1" value={form.maxPoints} onChange={(event) => setForm({ ...form, maxPoints: Number(event.target.value) })} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="assignment-instructions">Instructions</Label>
              <Textarea id="assignment-instructions" rows={4} maxLength={5000} value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="assignment-attachment">Attachment (optional, PDF, PNG, JPEG; max 5 MB)</Label>
              <Input key={createAttachmentInputKey} id="assignment-attachment" type="file" accept="application/pdf,image/png,image/jpeg" onChange={(event) => setAttachment(event.target.files?.[0])} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="button" disabled={createMutation.isPending || subjects.length === 0} onClick={handleCreate}>
              {createMutation.isPending ? "Creating..." : "Create draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
