import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";

interface OverdueRow {
  id: string;
  borrower: string;
  book: string;
  dueDate: string;
  daysOverdue: number;
  fineAmount: number;
}

const columns: Column<OverdueRow>[] = [
  { key: "borrower", header: "Borrower", sortable: true },
  { key: "book", header: "Book", sortable: true },
  { key: "dueDate", header: "Due Date", sortable: true },
  { key: "daysOverdue", header: "Days Overdue", align: "center", sortable: true },
  {
    key: "fineAmount",
    header: "Fine (ETB)",
    align: "right",
    render: (value) => Number(value).toFixed(2),
  },
];

export function LibrarianOverdue() {
  const reminderMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => toast.success("Reminder sent"),
    onError: () => toast.error("Failed to send reminder"),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overdue Loans"
        description="Books that are past their due date"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No overdue loans"
        actions={(row) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => reminderMutation.mutate(row.id)}
          >
            <Bell className="h-4 w-4 mr-1" /> Remind
          </Button>
        )}
      />
    </div>
  );
}
