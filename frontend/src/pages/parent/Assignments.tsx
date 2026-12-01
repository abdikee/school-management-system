import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { usersApi, gradesApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils";
import type { Student, Assessment, Parent } from "@/types/api";

// A combined view: assessment rows enriched with the student's grade (if any).
interface AssignmentRow {
  id: string;
  assessment: Assessment;
  score?: number;
  maxScore?: number;
  percentage?: number;
  submitted: boolean;
}

export function ParentAssignments() {
  const [selectedChildId, setSelectedChildId] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const { data: currentUser } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getProfile(),
  });

  const { data: parentData, isLoading: parentLoading, error: parentError, refetch: refetchParent } = useQuery({
    queryKey: ["parent-data", currentUser?.id],
    queryFn: async () => {
      if (!currentUser) return null;
      const res = await usersApi.getParents({ search: "", take: 100 });
      const parent = res.data.find((p: Parent) => p.userId === currentUser.id);
      return parent;
    },
    enabled: !!currentUser,
  });

  const children: Student[] = parentData?.students || parentData?.children || [];

  useEffect(() => {
    if (children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  const selectedChild = children.find((c: Student) => c.id === selectedChildId);

  // Fetch assessments for the student's class
  const { data: assessmentsData, isLoading: assessmentsLoading, error: assessmentsError, refetch: refetchAssessments } = useQuery({
    queryKey: ["parent-assignments-assessments", selectedChild?.classId, page, pageSize],
    queryFn: () =>
      gradesApi.getAssessments({
        classId: selectedChild!.classId!,
        isPublished: true,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    enabled: !!selectedChild?.classId,
  });

  // Fetch grades for the student so we can join them
  const { data: gradesData } = useQuery({
    queryKey: ["parent-assignments-grades", selectedChildId],
    queryFn: () =>
      gradesApi.getGrades({ studentId: selectedChildId, take: 500 }),
    enabled: !!selectedChildId,
  });

  if (parentLoading) return <LoadingState message="Loading your children..." />;
  if (parentError) {
    return (
      <ErrorState message="Failed to load children." onRetry={refetchParent} />
    );
  }

  if (!selectedChild) {
    return (
      <>
        <PageHeader title="Assignments" description="View assignments for your children." />
        <EmptyState
          title="No children linked"
          description="Your account has no linked students. Contact the school administrator."
          illustration="users"
        />
      </>
    );
  }

  const gradesByAssessmentId = new Map(
    (gradesData?.data ?? []).map((g: any) => [g.assessmentId, g])
  );

  const assessments: Assessment[] = assessmentsData?.data ?? [];
  const rows: AssignmentRow[] = assessments.map((a) => {
    const grade = gradesByAssessmentId.get(a.id) as any;
    return {
      id: a.id,
      assessment: a,
      score: grade?.score,
      maxScore: a.maxScore,
      percentage: grade?.percentage,
      submitted: !!grade,
    };
  });

  const total: number = assessmentsData?.meta?.total ?? rows.length;

  const columns: Column<AssignmentRow>[] = [
    {
      key: "subject",
      header: "Subject",
      accessor: (row) => row.assessment.subject?.name ?? "—",
    },
    {
      key: "title",
      header: "Title",
      accessor: (row) => row.assessment.title ?? row.assessment.name ?? "—",
    },
    {
      key: "type",
      header: "Type",
      accessor: (row) =>
        row.assessment.type?.name ? (
          <Badge variant="secondary">{row.assessment.type.name}</Badge>
        ) : (
          "—"
        ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      accessor: (row) =>
        row.assessment.date ? formatDate(row.assessment.date) : "—",
    },
    {
      key: "submissionStatus",
      header: "Submission",
      accessor: (row) =>
        row.submitted ? (
          <Badge variant="default">Submitted</Badge>
        ) : (
          <Badge variant="outline">Pending</Badge>
        ),
    },
    {
      key: "marks",
      header: "Marks Received",
      accessor: (row) =>
        row.submitted && row.score != null && row.maxScore != null
          ? `${row.score} / ${row.maxScore}`
          : row.submitted
          ? String(row.score ?? "—")
          : "—",
    },
    {
      key: "percentage",
      header: "Percentage",
      accessor: (row) =>
        row.submitted && row.percentage != null
          ? `${row.percentage.toFixed(1)}%`
          : "—",
    },
  ];

  const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();

  return (
    <>
      <PageHeader
        title="Assignments"
        description={`Published assignments for ${childName}`}
        action={
          children.length > 1 ? (
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child: Student) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.user?.firstName} {child.user?.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : undefined
        }
      />

      {assessmentsLoading ? (
        <LoadingState message="Loading assignments..." />
      ) : assessmentsError ? (
        <ErrorState message="Failed to load assignments." onRetry={refetchAssessments} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description="No published assignments are available for this student."
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          loading={assessmentsLoading}
          emptyMessage="No assignments found."
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: () => {},
          }}
        />
      )}
    </>
  );
}
