import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";

interface ReservationRow {
  id: string;
  borrower: string;
  book: string;
  reservedDate: string;
  expiry: string;
  status: string;
}

const columns: Column<ReservationRow>[] = [
  { key: "borrower", header: "Borrower", sortable: true },
  { key: "book", header: "Book", sortable: true },
  { key: "reservedDate", header: "Reserved Date", sortable: true },
  { key: "expiry", header: "Expiry", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "active" ? "active" : value === "expired" ? "error" : "pending"}
        label={value}
      />
    ),
  },
];

export function LibrarianReservations() {
  const queryClient = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState<{ id: string } | null>(null);

  const cancelMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Reservation cancelled");
      queryClient.invalidateQueries({ queryKey: ["librarian-reservations"] });
      setConfirmCancel(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservations"
        description="Book reservations and holds"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No reservations"
        actions={(row) => (
          <Button
            size="sm"
            variant="outline"
            className="text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => setConfirmCancel({ id: row.id })}
          >
            Cancel
          </Button>
        )}
      />
      <ConfirmDialog
        open={!!confirmCancel}
        onOpenChange={(open) => !open && setConfirmCancel(null)}
        title="Cancel Reservation"
        description="Cancel this book reservation?"
        confirmLabel="Cancel Reservation"
        variant="danger"
        onConfirm={() => {
          if (!confirmCancel) return;
          cancelMutation.mutate(confirmCancel.id);
        }}
        isLoading={cancelMutation.isPending}
      />
    </div>
  );
}
