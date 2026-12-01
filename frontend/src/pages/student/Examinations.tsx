import { useQuery } from "@tanstack/react-query";
import { gradesApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import type { Assessment } from "@/types/api";

function examStatusBadge(date: string, isPublished: boolean) {
  if (!isPublished) {
    return <Badge variant="outline">Scheduled</Badge>;
  }
  const examDate = new Date(date);
  const now = new Date();
  if (examDate > now) {
    return <Badge variant="secondary">Upcoming</Badge>;
  }
  return <Badge variant="default">Completed</Badge>;
}

const columns: Column<Assessment>[] = [
  {
    key: "name",
    header: "Exam Title",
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
    header: "Date",
    sortable: true,
    accessor: (row) =>
      row.date
        ? new Date(row.date).toLocaleDateString(undefined, { dateStyle: "medium" })
        : "—",
  },
  {
    key: "time",
    header: "Time",
    accessor: (row) =>
      row.date
        ? new Date(row.date).toLocaleTimeString(undefined, { timeStyle: "short" })
        : "—",
  },
  {
    key: "maxScore",
    header: "Max Score",
    align: "center",
    accessor: (row) => row.maxScore,
  },
  {
    key: "status",
    header: "Status",
    accessor: (row) => examStatusBadge(row.date, row.isPublished),
  },
  {
    key: "type",
    header: "Type",
    accessor: (row) => row.type?.name ?? "—",
  },
];

export function StudentExaminations() {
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
    isLoading: examsLoading,
    isError: examsError,
    refetch: refetchExams,
  } = useQuery({
    queryKey: ["student-examinations", classId],
    queryFn: () =>
      gradesApi.getAssessments({ classId, take: 100 } as any),
    enabled: !!classId,
  });

  const isLoading = profileLoading || (!!classId && examsLoading);
  const isError = profileError || examsError;

  if (isLoading) return <LoadingState message="Loading examinations..." />;

  if (isError) {
    return (
      <ErrorState
        message="Unable to load examinations. Please try again."
        onRetry={() => { refetchProfile(); refetchExams(); }}
      />
    );
  }

  const exams: Assessment[] = assessmentsData?.data ?? [];

  // Separate upcoming vs past
  const now = new Date();
  const upcoming = exams.filter((e) => new Date(e.date) >= now);
  const past = exams.filter((e) => new Date(e.date) < now);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations"
        description="Upcoming and past examinations"
      />

      {exams.length === 0 ? (
        <EmptyState
          title="No examinations scheduled"
          description="Your examination schedule will appear here once exams are created."
          illustration="calendar"
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
                Upcoming Exams ({upcoming.length})
              </h2>
              <DataTable<Assessment>
                data={upcoming}
                columns={columns}
                keyExtractor={(a) => a.id}
                searchable={false}
                emptyMessage="No upcoming exams"
              />
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
                Past Exams ({past.length})
              </h2>
              <DataTable<Assessment>
                data={past}
                columns={columns}
                keyExtractor={(a) => a.id}
                searchable
                searchPlaceholder="Search past exams..."
                emptyMessage="No past exams found"
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
