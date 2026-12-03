import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, Download, FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { assignmentsApi } from "@/services/api";
import type { StudentAssignmentAttachment, StudentAssignmentRecord } from "@/types/api";
import { formatDate, formatDateTime } from "@/lib/utils";

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function AttachmentButton({
  attachment,
  onDownload,
}: {
  attachment: StudentAssignmentAttachment;
  onDownload: () => Promise<void>;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="justify-start gap-2"
      onClick={() => { void onDownload().catch(() => toast.error("Unable to download this file.")); }}
    >
      <Download className="h-4 w-4" />
      <span className="max-w-56 truncate">{attachment.originalName}</span>
    </Button>
  );
}

function AssignmentCard({ assignment }: { assignment: StudentAssignmentRecord }) {
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | undefined>();
  const [fileInputKey, setFileInputKey] = useState(0);
  const submission = assignment.submissions?.[0];
  const canSubmit = !submission || submission.status === "RETURNED";
  const submitMutation = useMutation({
    mutationFn: () => assignmentsApi.submit(assignment.id, content, file),
    onSuccess: async () => {
      toast.success("Assignment submitted.");
      setContent("");
      setFile(undefined);
      setFileInputKey((key) => key + 1);
      await queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
    onError: () => toast.error("Submission failed. Check your work and try again."),
  });

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">{assignment.title}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {assignment.classSubject.subject.name} · {assignment.maxPoints} formative points
          </p>
        </div>
        <Badge variant={submission?.status === "GRADED" ? "default" : submission ? "secondary" : "outline"}>
          {submission?.status ?? "Not submitted"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {assignment.instructions && (
          <p className="whitespace-pre-wrap text-sm text-foreground/90">{assignment.instructions}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-4 w-4" /> Due {formatDate(assignment.dueAt)}
          </span>
          {submission && (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Submitted {formatDateTime(submission.submittedAt)}
            </span>
          )}
          {submission?.isLate && <Badge variant="destructive">Submitted late</Badge>}
        </div>

        {assignment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {assignment.attachments.map((attachment) => (
              <AttachmentButton
                key={attachment.id}
                attachment={attachment}
                onDownload={async () => saveBlob(
                  await assignmentsApi.downloadAssignmentFile(assignment.id, attachment.id),
                  attachment.originalName,
                )}
              />
            ))}
          </div>
        )}

        {submission && (
          <div className="rounded-xl bg-muted/50 p-4">
            {submission.content && <p className="whitespace-pre-wrap text-sm">{submission.content}</p>}
            {submission.pointsAwarded !== null && (
              <p className="mt-2 font-semibold">{submission.pointsAwarded} / {assignment.maxPoints} points</p>
            )}
            {submission.feedback && <p className="mt-2 text-sm text-muted-foreground">Teacher feedback: {submission.feedback}</p>}
            {submission.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {submission.attachments.map((attachment) => (
                  <AttachmentButton
                    key={attachment.id}
                    attachment={attachment}
                    onDownload={async () => saveBlob(
                      await assignmentsApi.downloadSubmissionFile(assignment.id, submission.id, attachment.id),
                      attachment.originalName,
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {canSubmit && (
          <div className="space-y-3 border-t border-border/70 pt-4">
            <Label htmlFor={`submission-${assignment.id}`}>Your work</Label>
            <Textarea
              id={`submission-${assignment.id}`}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Write your response or attach a PDF or image."
              maxLength={10000}
              rows={4}
            />
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <Label htmlFor={`file-${assignment.id}`} className="text-xs text-muted-foreground">Attachment (PDF, PNG, JPEG; max 5 MB)</Label>
                <input
                  key={fileInputKey}
                  id={`file-${assignment.id}`}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  onChange={(event) => setFile(event.target.files?.[0])}
                  className="mt-1 block w-full max-w-sm text-sm file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-emerald-800"
                />
              </div>
              <Button
                type="button"
                onClick={() => submitMutation.mutate()}
                disabled={submitMutation.isPending || (!content.trim() && !file)}
              >
                <Upload className="mr-2 h-4 w-4" />
                {submitMutation.isPending ? "Submitting..." : submission ? "Resubmit work" : "Submit work"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Late work is accepted and marked as late.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StudentAssignments() {
  const { data: assignments, isLoading, isError, refetch } = useQuery({
    queryKey: ["student-assignments"],
    queryFn: () => assignmentsApi.getStudentAssignments(),
  });

  if (isLoading) return <LoadingState message="Loading assignments..." />;
  if (isError || !assignments) {
    return (
      <ErrorState
        title="Assignments unavailable"
        message="Unable to load your assignments. Please try again."
        onRetry={() => { void refetch(); }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Assignments" description="Review instructions, submit your work, and read teacher feedback." />
      {assignments.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-10 w-10 text-muted-foreground" />}
          title="No assignments yet"
          description="Published assignments from your teachers will appear here."
          illustration="document"
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((assignment) => <AssignmentCard key={assignment.id} assignment={assignment} />)}
        </div>
      )}
    </div>
  );
}
