import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Eye } from "lucide-react";

interface RequestRow {
  id: string;
  requestDate: string;
  student: string;
  type: string;
  reason: string;
  status: string;
}

const transferColumns: Column<RequestRow>[] = [
  { key: "requestDate", header: "Request Date", sortable: true },
  { key: "student", header: "Student", sortable: true },
  { key: "type", header: "Transfer Type" },
  { key: "reason", header: "Reason" },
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

const withdrawalColumns: Column<RequestRow>[] = [
  { key: "requestDate", header: "Request Date", sortable: true },
  { key: "student", header: "Student", sortable: true },
  { key: "reason", header: "Reason" },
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

export function RegistrarTransfersWithdrawals() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Transfers & Withdrawals"
        description="Manage student transfer and withdrawal requests"
      />

      <Tabs defaultValue="transfers">
        <TabsList>
          <TabsTrigger value="transfers">Transfers</TabsTrigger>
          <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
        </TabsList>

        <TabsContent value="transfers" className="mt-4">
          <DataTable
            data={[]}
            columns={transferColumns}
            keyExtractor={(r) => r.id}
            emptyMessage="No transfer requests"
            actions={(row) => (
              <Button size="sm" variant="ghost">
                <Eye className="h-4 w-4" />
              </Button>
            )}
          />
        </TabsContent>

        <TabsContent value="withdrawals" className="mt-4">
          <DataTable
            data={[]}
            columns={withdrawalColumns}
            keyExtractor={(r) => r.id}
            emptyMessage="No withdrawal requests"
            actions={(row) => (
              <Button size="sm" variant="ghost">
                <Eye className="h-4 w-4" />
              </Button>
            )}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
