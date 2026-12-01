import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";

interface ReferralRow {
  id: string;
  student: string;
  referredBy: string;
  reason: string;
  date: string;
  status: string;
}

const columns: Column<ReferralRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "referredBy", header: "Referred By", sortable: true },
  { key: "reason", header: "Reason" },
  { key: "date", header: "Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "accepted" ? "approved" : value === "closed" ? "inactive" : "pending"}
        label={value}
      />
    ),
  },
];

export function CounselorReferrals() {
  const queryClient = useQueryClient();
  const [confirmClose, setConfirmClose] = useState<{ id: string } | null>(null);

  const acceptMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Referral accepted");
      queryClient.invalidateQueries({ queryKey: ["counselor-referrals"] });
    },
  });

  const closeMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Referral closed");
      queryClient.invalidateQueries({ queryKey: ["counselor-referrals"] });
      setConfirmClose(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Referrals Received"
        description="Student referrals assigned to this counselor"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No referrals received"
        actions={(row) => (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => acceptMutation.mutate(row.id)}>
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-gray-600"
              onClick={() => setConfirmClose({ id: row.id })}
            >
              Close
            </Button>
          </div>
        )}
      />
      <ConfirmDialog
        open={!!confirmClose}
        onOpenChange={(open) => !open && setConfirmClose(null)}
        title="Close Referral"
        description="Mark this referral as closed?"
        confirmLabel="Close Referral"
        variant="info"
        onConfirm={() => {
          if (!confirmClose) return;
          closeMutation.mutate(confirmClose.id);
        }}
        isLoading={closeMutation.isPending}
      />
    </div>
  );
}
