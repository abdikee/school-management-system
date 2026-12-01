import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";

interface CommentEntry {
  studentId: string;
  name: string;
  comment: string;
}

export function HomeroomStudentComments() {
  const queryClient = useQueryClient();
  const [comments, setComments] = useState<Record<string, string>>({});

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["homeroom-student-comments"],
    queryFn: () => usersApi.getStudents({ take: 50 }),
  });

  const saveMutation = useMutation({
    mutationFn: async ({ studentId, comment }: { studentId: string; comment: string }) => {
      // placeholder — connect to comment API when available
      await new Promise((r) => setTimeout(r, 300));
    },
    onSuccess: (_data, variables) => {
      toast.success("Comment saved");
      setComments((prev) => ({ ...prev, [variables.studentId]: "" }));
    },
    onError: () => toast.error("Failed to save comment"),
  });

  if (isLoading) return <LoadingState message="Loading students..." />;
  if (error) return <ErrorState message="Failed to load students" onRetry={refetch} />;

  const students = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Comments"
        description="Add homeroom comments for each student"
      />
      {students.length === 0 ? (
        <EmptyState
          title="No students found"
          description="Students in your homeroom will appear here"
          illustration="users"
        />
      ) : (
        <div className="space-y-4">
          {students.map((s: any) => {
            const name = `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim();
            return (
              <div
                key={s.id}
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-4"
              >
                <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{name}</p>
                <textarea
                  className="w-full min-h-[80px] rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 resize-y"
                  placeholder="Add a comment about this student..."
                  value={comments[s.id] ?? ""}
                  onChange={(e) => setComments((prev) => ({ ...prev, [s.id]: e.target.value }))}
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    size="sm"
                    onClick={() =>
                      saveMutation.mutate({ studentId: s.id, comment: comments[s.id] ?? "" })
                    }
                    disabled={!comments[s.id]?.trim() || saveMutation.isPending}
                  >
                    Save Comment
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
