import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { usersApi, gradesApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, FileText } from "lucide-react";
import type { Student, Parent } from "@/types/api";
import type { ReportCardRecord } from "@/types/api";

export function ParentReportCards() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedChildId, setSelectedChildId] = useState(() => searchParams.get("studentId") ?? "");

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
    if (children.length === 0) return;
    const requestedId = searchParams.get("studentId");
    const nextId = requestedId && children.some((child: Student) => child.id === requestedId)
      ? requestedId
      : children.some((child: Student) => child.id === selectedChildId)
        ? selectedChildId
        : children[0].id;
    if (nextId !== selectedChildId) setSelectedChildId(nextId);
    if (nextId !== requestedId) setSearchParams({ studentId: nextId }, { replace: true });
  }, [children, searchParams, selectedChildId, setSearchParams]);

  const selectedChild = children.find((c: Student) => c.id === selectedChildId);

  // Fetch only published report card snapshots within the verified parent-child scope.
  const {
    data: reportCards,
    isLoading: reportLoading,
    error: reportError,
    refetch: refetchReport,
  } = useQuery({
    queryKey: ["parent-report-cards", selectedChildId],
    queryFn: () => gradesApi.getReportCards({ studentId: selectedChildId, status: "PUBLISHED", take: 100 }),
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
        <PageHeader title="Report Cards" description="Download report cards for your children." />
        <EmptyState
          title="No children linked"
          description="Your account has no linked students. Contact the school administrator."
          illustration="users"
        />
      </>
    );
  }

  const childName = `${selectedChild.user?.firstName ?? ""} ${selectedChild.user?.lastName ?? ""}`.trim();

  const cards = reportCards?.data ?? [];

  return (
    <>
      <PageHeader
        title="Report Cards"
        description={`Academic report cards for ${childName}`}
        action={
          children.length > 1 ? (
            <Select value={selectedChildId} onValueChange={(studentId) => { setSelectedChildId(studentId); setSearchParams({ studentId }, { replace: true }); }}>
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

      {reportLoading ? (
        <LoadingState message="Loading report cards..." />
      ) : reportError ? (
        <ErrorState message="Failed to load report cards." onRetry={refetchReport} />
      ) : cards.length === 0 ? (
        <EmptyState
          title="No report cards available"
          description="Report cards will appear here once results are published for completed semesters."
          illustration="document"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card: ReportCardRecord) => {
            const snapshot = card.resultSnapshot as Record<string, any> | null | undefined;
            return (
              <Card key={card.id}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <FileText className="h-4 w-4 text-green-600" />
                    {snapshot?.semester?.name ?? card.term}
                  </CardTitle>
                  <Badge variant="default">Published</Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-500 mb-1">
                    Academic Year: <span className="font-medium text-gray-700">{snapshot?.academicYear?.name ?? "—"}</span>
                  </p>
                  {snapshot?.overallScore != null && (
                    <p className="text-sm text-gray-500 mb-3">
                      Overall Average: <span className="font-medium text-gray-700">{Number(snapshot.overallScore).toFixed(1)}%</span>
                    </p>
                  )}
                  {card.teacherComment && <p className="mb-2 text-sm"><strong>Teacher:</strong> {card.teacherComment}</p>}
                  {card.principalComment && <p className="mb-2 text-sm"><strong>Principal:</strong> {card.principalComment}</p>}
                  <ul className="space-y-1 border-t pt-3 text-sm">
                    {(Array.isArray(snapshot?.subjects) ? snapshot.subjects : []).map((subject: any) => (
                      <li key={subject.subjectId} className="flex justify-between gap-3">
                        <span>{subject.subjectName}</span><span>{subject.percentage}% · {subject.grade}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => window.print()}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Print / Save PDF
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
