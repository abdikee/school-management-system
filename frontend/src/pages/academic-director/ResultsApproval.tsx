import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle } from "lucide-react";

interface ResultRow {
  id: string;
  className: string;
  semester: string;
  submittedBy: string;
  submittedAt: string;
  status: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string } | null;

const SAMPLE_ROWS: ResultRow[] = [];

export function AcademicDirectorResultsApproval() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const approveMutation = useMutation({
    mutationFn: async (_id: string) => {
      // placeholder — connect to results approval API when available
    },
    onSuccess: () => {
      toast.success("Results approved");
      queryClient.invalidateQueries({ queryKey: ["academic-director-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve results"),
  });

  const rejectMutation = useMutation({
    mutationFn: async (_id: string) => {
      // placeholder — connect to results approval API when available
    },
    onSuccess: () => {
      toast.success("Results rejected");
      queryClient.invalidateQueries({ queryKey: ["academic-director-results"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject results"),
  });

  const columns: Column<ResultRow>[] = [
    { key: "className", header: "Class", sortable: true },
    { key: "semester", header: "Semester", sortable: true },
    { key: "submittedBy", header: "Submitted By", sortable: true },
    { key: "submittedAt", header: "Submitted At", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "approved" ? "approved" : value === "rejected" ? "rejected" : "pending"}
          label={value}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results Approval"
        description="Review and approve or reject submitted class results"
      />

      {SAMPLE_ROWS.length === 0 ? (
        <EmptyState
          title="No results pending approval"
          description="Results submitted for approval will appear here"
          illustration="inbox"
        />
      ) : (
        <DataTable
          data={SAMPLE_ROWS}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No results pending approval"
          actions={(row) => (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="text-green-600 border-green-200 hover:bg-green-50"
                onClick={() => setConfirmAction({ type: "approve", id: row.id })}
              >
                <CheckCircle className="h-4 w-4 mr-1" /> Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setConfirmAction({ type: "reject", id: row.id })}
              >
                <XCircle className="h-4 w-4 mr-1" /> Reject
              </Button>
            </div>
          )}
        />
      )}

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.type === "approve" ? "Approve Results" : "Reject Results"}
        description={
          confirmAction?.type === "approve"
            ? "Approve these results? Students will be able to view them once published."
            : "Reject these results? The teacher will need to resubmit."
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
