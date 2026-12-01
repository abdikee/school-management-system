import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

interface PayrollRow {
  id: string;
  staff: string;
  month: string;
  gross: number;
  deductions: number;
  net: number;
  status: string;
}

type ConfirmAction = { id: string } | null;

const columns: Column<PayrollRow>[] = [
  { key: "staff", header: "Staff", sortable: true },
  { key: "month", header: "Month", sortable: true },
  {
    key: "gross",
    header: "Gross (ETB)",
    align: "right",
    render: (value) => Number(value).toLocaleString(),
  },
  {
    key: "deductions",
    header: "Deductions (ETB)",
    align: "right",
    render: (value) => Number(value).toLocaleString(),
  },
  {
    key: "net",
    header: "Net (ETB)",
    align: "right",
    render: (value) => Number(value).toLocaleString(),
  },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "paid" ? "paid" : "pending"}
        label={value}
      />
    ),
  },
];

export function HRPayroll() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const paidMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Payroll marked as paid");
      queryClient.invalidateQueries({ queryKey: ["hr-payroll"] });
      setConfirmAction(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll"
        description="Staff salary records and payment status"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No payroll records"
        actions={(row) =>
          row.status !== "paid" ? (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-200 hover:bg-green-50"
              onClick={() => setConfirmAction({ id: row.id })}
            >
              <CheckCircle className="h-4 w-4 mr-1" /> Mark Paid
            </Button>
          ) : null
        }
      />

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title="Mark Payroll as Paid"
        description="Confirm marking this payroll entry as paid?"
        confirmLabel="Mark Paid"
        variant="info"
        onConfirm={() => {
          if (!confirmAction) return;
          paidMutation.mutate(confirmAction.id);
        }}
        isLoading={paidMutation.isPending}
      />
    </div>
  );
}
