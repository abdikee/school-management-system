import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

interface FineRow {
  id: string;
  borrower: string;
  book: string;
  fineAmount: number;
  paid: number;
  balance: number;
}

const columns: Column<FineRow>[] = [
  { key: "borrower", header: "Borrower", sortable: true },
  { key: "book", header: "Book", sortable: true },
  {
    key: "fineAmount",
    header: "Fine (ETB)",
    align: "right",
    render: (value) => Number(value).toFixed(2),
  },
  {
    key: "paid",
    header: "Paid (ETB)",
    align: "right",
    render: (value) => Number(value).toFixed(2),
  },
  {
    key: "balance",
    header: "Balance (ETB)",
    align: "right",
    render: (value) => Number(value).toFixed(2),
  },
];

export function LibrarianFines() {
  const queryClient = useQueryClient();
  const [confirmPaid, setConfirmPaid] = useState<{ id: string } | null>(null);

  const paidMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Fine marked as paid");
      queryClient.invalidateQueries({ queryKey: ["librarian-fines"] });
      setConfirmPaid(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fines"
        description="Library fines and payment tracking"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No fines recorded"
        actions={(row) =>
          row.balance > 0 ? (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-200 hover:bg-green-50"
              onClick={() => setConfirmPaid({ id: row.id })}
            >
              <CheckCircle className="h-4 w-4 mr-1" /> Mark Paid
            </Button>
          ) : null
        }
      />
      <ConfirmDialog
        open={!!confirmPaid}
        onOpenChange={(open) => !open && setConfirmPaid(null)}
        title="Mark Fine as Paid"
        description="Confirm that this fine has been paid in full?"
        confirmLabel="Confirm Payment"
        variant="info"
        onConfirm={() => {
          if (!confirmPaid) return;
          paidMutation.mutate(confirmPaid.id);
        }}
        isLoading={paidMutation.isPending}
      />
    </div>
  );
}
