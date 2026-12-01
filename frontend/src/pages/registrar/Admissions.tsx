import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";
import { Eye, CheckCircle, XCircle } from "lucide-react";

interface AdmissionRow {
  id: string;
  appNumber: string;
  studentName: string;
  gradeApplied: string;
  date: string;
  status: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string } | null;

export function RegistrarAdmissions() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-admissions"],
    queryFn: () => usersApi.getStudents({ take: 100 }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      usersApi.updateStatus(id, "ACTIVE" as any),
    onSuccess: () => {
      toast.success("Admission approved");
      queryClient.invalidateQueries({ queryKey: ["registrar-admissions"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve admission"),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) =>
      usersApi.updateStatus(id, "INACTIVE" as any),
    onSuccess: () => {
      toast.success("Admission rejected");
      queryClient.invalidateQueries({ queryKey: ["registrar-admissions"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject admission"),
  });

  const columns: Column<AdmissionRow>[] = [
    { key: "appNumber", header: "Application #", sortable: true },
    { key: "studentName", header: "Student Name", sortable: true },
    { key: "gradeApplied", header: "Grade Applied", sortable: true },
    { key: "date", header: "Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={
            value === "approved" ? "approved" : value === "rejected" ? "rejected" : value === "submitted" ? "info" : "draft"
          }
          label={value}
        />
      ),
    },
  ];

  const rows: AdmissionRow[] = (data?.data ?? []).map((s: any, i: number) => ({
    id: s.id,
    appNumber: `APP-${String(i + 1).padStart(4, "0")}`,
    studentName: `${s.user?.firstName ?? s.firstName ?? ""} ${s.user?.lastName ?? s.lastName ?? ""}`.trim(),
    gradeApplied: s.currentClass?.gradeLevel?.name ?? "—",
    date: s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "—",
    status: s.user?.status === "ACTIVE" ? "approved" : "submitted",
  }));

  if (isLoading) return <LoadingState message="Loading admissions..." />;
  if (error) return <ErrorState message="Failed to load admissions" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions"
        description="Manage student admission applications"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No admission applications"
          description="Admission applications will appear here"
          illustration="inbox"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search admissions..."
          emptyMessage="No admissions found"
          actions={(row) => (
            <div className="flex gap-1">
              <Button size="sm" variant="ghost">
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-green-600 border-green-200 hover:bg-green-50"
                onClick={() => setConfirmAction({ type: "approve", id: row.id })}
              >
                <CheckCircle className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setConfirmAction({ type: "reject", id: row.id })}
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
          )}
        />
      )}

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.type === "approve" ? "Approve Admission" : "Reject Admission"}
        description={
          confirmAction?.type === "approve"
            ? "Approve this student's admission? They will be enrolled in the school."
            : "Reject this admission application?"
        }
        confirmLabel={confirmAction?.type === "approve" ? "Approve" : "Reject"}
        variant={confirmAction?.type === "approve" ? "info" : "danger"}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "approve") approveMutation.mutate(confirmAction.id);
          else rejectMutation.mutate(confirmAction.id);
        }}
        isLoading={approveMutation.isPending || rejectMutation.isPending}
      />
    </div>
  );
}
