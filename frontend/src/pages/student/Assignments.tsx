import { useQuery } from "@tanstack/react-query";
import { gradesApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import type { Assessment } from "@/types/api";

function submissionBadge(isPublished: boolean) {
  return isPublished ? (
    <Badge variant="default">Published</Badge>
  ) : (
    <Badge variant="secondary">Upcoming</Badge>
  );
}

const columns: Column<Assessment>[] = [
  {
    key: "name",
    header: "Title",
    sortable: true,
    accessor: (row) => row.title ?? row.name,
  },
  {
    key: "subject",
    header: "Subject",
    accessor: (row) => row.subject?.name ?? "—",
  },
  {
    key: "date",
    header: "Due / Exam Date",
    sortable: true,
    accessor: (row) =>
      row.date
        ? new Date(row.date).toLocaleDateString(undefined, { dateStyle: "medium" })
        : "—",
  },
  {
    key: "maxScore",
    header: "Max Score",
    align: "center",
    accessor: (row) => row.maxScore,
  },
  {
    key: "isPublished",
    header: "Status",
    accessor: (row) => submissionBadge(row.isPublished),
  },
  {
    key: "type",
    header: "Type",
    accessor: (row) => row.type?.name ?? "—",
  },
];

export function StudentAssignments() {
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });

  const classId = profile?.student?.classId ?? (profile as any)?.data?.student?.classId;

  const {
    data: assessmentsData,
    isLoading: assignmentsLoading,
    isError: assignmentsError,
    refetch: refetchAssignments,
  } = useQuery({
    queryKey: ["student-assignments", classId],
    queryFn: () =>
      gradesApi.getAssessments({ classId, isPublished: true, take: 100 } as any),
    enabled: !!classId,
  });

  const isLoading = profileLoading || (!!classId && assignmentsLoading);
  const isError = profileError || assignmentsError;

  if (isLoading) return <LoadingState message="Loading assignments..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load assignments. Please try again."
        onRetry={() => { refetchProfile(); refetchAssignments(); }}
      />
    );
  }

  const assignments: Assessment[] = assessmentsData?.data ?? [];

  if (assignments.length === 0) {
    return (
      <>
        <PageHeader
          title="Assignments"
          description="Your assignments and assessments"
        />
        <EmptyState
          title="No assignments yet"
          description="Assignments posted by your teachers will appear here."
          illustration="document"
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Your assignments and assessments"
      />

      <DataTable<Assessment>
        data={assignments}
        columns={columns}
        keyExtractor={(a) => a.id}
        searchable
        searchPlaceholder="Search by title or subject..."
        emptyMessage="No matching assignments"
      />
    </div>
  );
}
