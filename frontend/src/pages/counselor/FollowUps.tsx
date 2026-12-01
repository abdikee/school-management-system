import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

interface FollowUpRow {
  id: string;
  student: string;
  caseRef: string;
  scheduledDate: string;
  completed: boolean;
}

const columns: Column<FollowUpRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "caseRef", header: "Case", sortable: true },
  { key: "scheduledDate", header: "Scheduled Date", sortable: true },
  {
    key: "completed",
    header: "Completed",
    align: "center",
    render: (value) => (
      <StatusBadge
        status={value ? "approved" : "pending"}
        label={value ? "Done" : "Pending"}
      />
    ),
  },
];

export function CounselorFollowUps() {
  const queryClient = useQueryClient();
  const [confirmDone, setConfirmDone] = useState<{ id: string } | null>(null);

  const doneMutation = useMutation({
    mutationFn: async (_id: string) => {},
    onSuccess: () => {
      toast.success("Follow-up marked as done");
      queryClient.invalidateQueries({ queryKey: ["counselor-followups"] });
      setConfirmDone(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-Ups"
        description="Pending counseling follow-up sessions"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No follow-ups pending"
        actions={(row) =>
          !row.completed ? (
            <Button
              size="sm"
              variant="outline"
              className="text-green-600 border-green-200 hover:bg-green-50"
              onClick={() => setConfirmDone({ id: row.id })}
            >
              <CheckCircle className="h-4 w-4 mr-1" /> Mark Done
            </Button>
          ) : null
        }
      />
      <ConfirmDialog
        open={!!confirmDone}
        onOpenChange={(open) => !open && setConfirmDone(null)}
        title="Mark Follow-Up as Done"
        description="Mark this follow-up session as completed?"
        confirmLabel="Mark Done"
        variant="info"
        onConfirm={() => {
          if (!confirmDone) return;
          doneMutation.mutate(confirmDone.id);
        }}
        isLoading={doneMutation.isPending}
      />
    </div>
  );
}
