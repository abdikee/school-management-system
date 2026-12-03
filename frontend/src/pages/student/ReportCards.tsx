import { useQuery } from "@tanstack/react-query";
import { gradesApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Printer, FileText } from "lucide-react";
import type { ReportCardRecord } from "@/types/api";

export function StudentReportCards() {
  const { data: profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["student-profile"],
    queryFn: () => usersApi.getProfile(),
  });
  const studentId = profile?.student?.id ?? (profile as any)?.data?.student?.id;
  const { data: reportCards, isLoading, isError, refetch } = useQuery({
    queryKey: ["student-report-cards", studentId],
    queryFn: () => gradesApi.getReportCards({ studentId, status: "PUBLISHED", take: 100 }),
    enabled: !!studentId,
  });

  if (profileLoading || (!!studentId && isLoading)) return <LoadingState message="Loading report cards..." />;
  if (profileError || isError) {
    return <ErrorState message="Unable to load report cards. Please try again." onRetry={() => { refetchProfile(); refetch(); }} />;
  }

  const cards = reportCards?.data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader title="Report Cards" description="Published semester result snapshots" />
      {cards.length === 0 ? (
        <EmptyState title="No report cards available" description="Published report cards will appear here." illustration="document" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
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
                  <p className="text-sm text-muted-foreground">Academic year: {snapshot?.academicYear?.name ?? "—"}</p>
                  <p className="text-sm text-muted-foreground">Overall: {snapshot?.overallScore ?? "—"}% · Grade {snapshot?.overallGrade ?? "—"}</p>
                  {card.teacherComment && <p className="mt-2 text-sm"><strong>Teacher:</strong> {card.teacherComment}</p>}
                  {card.principalComment && <p className="mt-1 text-sm"><strong>Principal:</strong> {card.principalComment}</p>}
                  <ul className="mt-3 space-y-1 border-t pt-3 text-sm">
                    {(Array.isArray(snapshot?.subjects) ? snapshot.subjects : []).map((subject: any) => (
                      <li key={subject.subjectId} className="flex justify-between gap-4">
                        <span>{subject.subjectName}</span>
                        <span>{subject.percentage}% · {subject.grade}</span>
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Print / Save PDF
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
