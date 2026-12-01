import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { financeApi } from "@/services/api";
import { CheckCircle, XCircle } from "lucide-react";

interface FinanceRow {
  id: string;
  type: string;
  amount: number;
  requestedBy: string;
  date: string;
  status: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string } | null;

export function PrincipalFinancialApprovals() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["principal-financial-approvals"],
    queryFn: () => financeApi.getInvoices({ status: "pending", take: 100 }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => financeApi.updateInvoice(id, { status: "approved" } as any),
    onSuccess: () => {
      toast.success("Financial item approved");
      queryClient.invalidateQueries({ queryKey: ["principal-financial-approvals"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve"),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => financeApi.updateInvoice(id, { status: "cancelled" } as any),
    onSuccess: () => {
      toast.success("Financial item rejected");
      queryClient.invalidateQueries({ queryKey: ["principal-financial-approvals"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject"),
  });

  const columns: Column<FinanceRow>[] = [
    { key: "type", header: "Type", sortable: true },
    {
      key: "amount",
      header: "Amount",
      render: (value) => `ETB ${Number(value).toLocaleString()}`,
      align: "right",
    },
    { key: "requestedBy", header: "Requested By", sortable: true },
    { key: "date", header: "Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "pending" ? "pending" : value === "approved" ? "approved" : "rejected"}
          label={value}
        />
      ),
    },
  ];

  const rows: FinanceRow[] = (data?.data ?? []).map((inv: any) => ({
    id: inv.id,
    type: inv.feeStructure?.name ?? "Invoice",
    amount: inv.totalAmount ?? 0,
    requestedBy: inv.student
      ? `${inv.student.user?.firstName ?? ""} ${inv.student.user?.lastName ?? ""}`.trim()
      : "—",
    date: inv.issuedAt ? new Date(inv.issuedAt).toLocaleDateString() : "—",
    status: inv.status ?? "pending",
  }));

  if (isLoading) return <LoadingState message="Loading financial approvals..." />;
  if (error) return <ErrorState message="Failed to load financial approvals" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Approvals"
        description="Approve or reject pending financial requests — discounts and refunds"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No pending financial approvals"
          description="Financial approval requests will appear here"
          illustration="inbox"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No pending financial approvals"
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
        title={confirmAction?.type === "approve" ? "Approve Financial Item" : "Reject Financial Item"}
        description={
          confirmAction?.type === "approve"
            ? "Are you sure you want to approve this financial item?"
            : "Are you sure you want to reject this financial item?"
        }
        confirmLabel={confirmAction?.type === "approve" ? "Approve" : "Reject"}
        variant={confirmAction?.type === "approve" ? "info" : "danger"}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === "approve") {
            approveMutation.mutate(confirmAction.id);
          } else {
            rejectMutation.mutate(confirmAction.id);
          }
        }}
        isLoading={approveMutation.isPending || rejectMutation.isPending}
      />
    </div>
  );
}
