import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";

interface AuditRow {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  resource: string;
  ip: string;
}

export function SuperAdminAuditLog() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [userFilter, setUserFilter] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["super-admin-audit-log", dateFrom, dateTo, userFilter],
    queryFn: () => usersApi.getActivity({ take: 200 }),
  });

  const columns: Column<AuditRow>[] = [
    { key: "timestamp", header: "Timestamp", sortable: true },
    { key: "user", header: "User", sortable: true },
    { key: "role", header: "Role", sortable: true },
    { key: "action", header: "Action", sortable: true },
    { key: "resource", header: "Resource" },
    { key: "ip", header: "IP Address" },
  ];

  const allRows: AuditRow[] = (data?.data ?? []).map((entry: any) => ({
    id: entry.id,
    timestamp: entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—",
    user: entry.user
      ? `${entry.user.firstName ?? ""} ${entry.user.lastName ?? ""}`.trim()
      : "System",
    role: entry.user?.role ?? "—",
    action: entry.action ?? "—",
    resource: entry.entity ?? "—",
    ip: entry.ip ?? "—",
  }));

  const rows = allRows.filter((r) => {
    if (userFilter && !r.user.toLowerCase().includes(userFilter.toLowerCase())) return false;
    return true;
  });

  if (isLoading) return <LoadingState message="Loading audit log..." />;
  if (error) return <ErrorState message="Failed to load audit log" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="All system activity with actor, action, and timestamp"
      />

      <div className="flex flex-wrap gap-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
        <div className="space-y-1">
          <Label>From Date</Label>
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <Label>To Date</Label>
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1">
          <Label>User</Label>
          <Input
            placeholder="Filter by user..."
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className="w-48"
          />
        </div>
        <div className="flex items-end">
          <Button variant="outline" onClick={() => { setDateFrom(""); setDateTo(""); setUserFilter(""); }}>
            Clear
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No audit events"
          description="System activity will be logged here"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search audit log..."
          emptyMessage="No audit events found"
        />
      )}
    </div>
  );
}
