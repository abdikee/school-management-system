import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle } from "lucide-react";

interface ApprovalRow {
  id: string;
  type: string;
  description: string;
  requestedBy: string;
  date: string;
  priority: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string } | null;

const columns: Column<ApprovalRow>[] = [
  { key: "type", header: "Type", sortable: true },
  { key: "description", header: "Description" },
  { key: "requestedBy", header: "Requested By", sortable: true },
  { key: "date", header: "Date", sortable: true },
  {
    key: "priority",
    header: "Priority",
    render: (value) => (
      <StatusBadge
        status={value === "high" ? "error" : value === "medium" ? "warning" : "info"}
        label={value}
      />
    ),
  },
];

export function VPApprovals() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const approveMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Approved");
      queryClient.invalidateQueries({ queryKey: ["vp-approvals"] });
      setConfirmAction(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Rejected");
      queryClient.invalidateQueries({ queryKey: ["vp-approvals"] });
      setConfirmAction(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delegated Approvals"
        description="Approval requests delegated to the Vice Principal"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No pending approvals"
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
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.type === "approve" ? "Approve Request" : "Reject Request"}
        description={
          confirmAction?.type === "approve"
            ? "Approve this request?"
            : "Reject this request?"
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
