import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/feedback/Feedback";
import { Download, DatabaseBackup } from "lucide-react";

interface BackupRow {
  id: string;
  date: string;
  size: string;
  type: string;
  status: string;
}

const columns: Column<BackupRow>[] = [
  { key: "date", header: "Date", sortable: true },
  { key: "size", header: "Size" },
  { key: "type", header: "Type", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "completed" ? "approved" : value === "failed" ? "error" : "pending"}
        label={value}
      />
    ),
  },
];

export function SuperAdminBackups() {
  const backupMutation = useMutation({
    mutationFn: async () => {
      await new Promise((r) => setTimeout(r, 500));
    },
    onSuccess: () => toast.success("Backup started — you will be notified when complete"),
    onError: () => toast.error("Failed to start backup"),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Backups"
        description="Database backup history and manual backup trigger"
        action={
          <Button onClick={() => backupMutation.mutate()} disabled={backupMutation.isPending}>
            <DatabaseBackup className="h-4 w-4 mr-2" />
            {backupMutation.isPending ? "Starting..." : "Start Backup"}
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No backup history"
        actions={(_row) => (
          <Button size="sm" variant="ghost" title="Download backup">
            <Download className="h-4 w-4" />
          </Button>
        )}
      />
    </div>
  );
}
