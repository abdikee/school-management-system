import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";

interface LoanRow {
  id: string;
  borrower: string;
  book: string;
  copy: string;
  issuedDate: string;
  dueDate: string;
  status: string;
}

const columns: Column<LoanRow>[] = [
  { key: "borrower", header: "Borrower", sortable: true },
  { key: "book", header: "Book", sortable: true },
  { key: "copy", header: "Copy #" },
  { key: "issuedDate", header: "Issued Date", sortable: true },
  { key: "dueDate", header: "Due Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "active" ? "active" : value === "overdue" ? "overdue" : "approved"}
        label={value}
      />
    ),
  },
];

export function LibrarianLoans() {
  const queryClient = useQueryClient();
  const [confirmReturn, setConfirmReturn] = useState<{ id: string } | null>(null);

  const returnMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Book returned successfully");
      queryClient.invalidateQueries({ queryKey: ["librarian-loans"] });
      setConfirmReturn(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Active Loans"
        description="Currently borrowed books"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No active loans"
        actions={(row) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfirmReturn({ id: row.id })}
          >
            Return
          </Button>
        )}
      />
      <ConfirmDialog
        open={!!confirmReturn}
        onOpenChange={(open) => !open && setConfirmReturn(null)}
        title="Confirm Book Return"
        description="Mark this book as returned?"
        confirmLabel="Return"
        variant="info"
        onConfirm={() => {
          if (!confirmReturn) return;
          returnMutation.mutate(confirmReturn.id);
        }}
        isLoading={returnMutation.isPending}
      />
    </div>
  );
}
