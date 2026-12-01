import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle } from "lucide-react";

interface LeaveRow {
  id: string;
  staff: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  status: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string } | null;

const columns: Column<LeaveRow>[] = [
  { key: "staff", header: "Staff", sortable: true },
  { key: "type", header: "Leave Type", sortable: true },
  { key: "startDate", header: "Start Date", sortable: true },
  { key: "endDate", header: "End Date", sortable: true },
  { key: "days", header: "Days", align: "center" },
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

export function HRLeave() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const approveMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Leave request approved");
      queryClient.invalidateQueries({ queryKey: ["hr-leave"] });
      setConfirmAction(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Leave request rejected");
      queryClient.invalidateQueries({ queryKey: ["hr-leave"] });
      setConfirmAction(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Review and manage staff leave requests"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No leave requests"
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
        title={confirmAction?.type === "approve" ? "Approve Leave" : "Reject Leave"}
        description={
          confirmAction?.type === "approve"
            ? "Approve this leave request?"
            : "Reject this leave request?"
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
