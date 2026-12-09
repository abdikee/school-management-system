import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { usersApi } from "@/services/api";
import { toast } from "sonner";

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
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const exportMutation = useMutation({
    mutationFn: (params: { dateFrom?: string; dateTo?: string; actor?: string }) => usersApi.exportActivity(params),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `activity-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Audit log exported successfully");
    },
    onError: () => toast.error("Failed to export audit log"),
  });

  const query = useQuery({
    queryKey: ["super-admin-audit-log", dateFrom, dateTo, userFilter, page, pageSize],
    queryFn: () => usersApi.getActivity({
      skip: (page - 1) * pageSize,
      take: pageSize,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      actor: userFilter.trim() || undefined,
    }),
  });

  const columns: Column<AuditRow>[] = [
    { key: "timestamp", header: "Timestamp", sortable: true },
    { key: "user", header: "User", sortable: true },
    { key: "role", header: "Role", sortable: true },
    { key: "action", header: "Action", sortable: true },
    { key: "resource", header: "Resource" },
    { key: "ip", header: "IP address" },
  ];

  const rows: AuditRow[] = (query.data?.data ?? []).map((entry) => {
      const created = new Date(entry.createdAt);
      const actor = entry.user ? `${entry.user.firstName} ${entry.user.lastName}`.trim() : "System";
      return {
        id: entry.id,
        timestamp: created.toLocaleString(),
        user: actor,
        role: entry.user?.role ?? "System",
        action: entry.action,
        resource: entry.entity + (entry.entityId ? ` · ${entry.entityId}` : ""),
        ip: entry.ipAddress ?? "—",
      };
  });

  if (query.isLoading) return <LoadingState message="Loading audit log..." />;
  if (query.error) return <ErrorState message="Failed to load audit log" onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Read-only activity history with actor, action, timestamp, target, and request IP"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => exportMutation.mutate({ dateFrom: dateFrom || undefined, dateTo: dateTo || undefined, actor: userFilter.trim() || undefined })}
              disabled={exportMutation.isPending}
            >
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
              Refresh
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4">
        <div className="space-y-1"><Label htmlFor="audit-from">From date</Label><Input id="audit-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} /></div>
        <div className="space-y-1"><Label htmlFor="audit-to">To date</Label><Input id="audit-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} /></div>
        <div className="space-y-1"><Label htmlFor="audit-user">Actor</Label><Input id="audit-user" placeholder="Name or email" value={userFilter} onChange={(event) => { setUserFilter(event.target.value); setPage(1); }} /></div>
        <Button variant="outline" onClick={() => { setDateFrom(""); setDateTo(""); setUserFilter(""); setPage(1); }}>Clear filters</Button>
      </div>
      <p className="text-sm text-muted-foreground">Showing {query.data?.total ?? 0} matching events. Audit records are read-only.</p>
      {rows.length === 0 ? (
        <EmptyState title="No audit events match" description="Try clearing or widening the filters." illustration="document" />
      ) : (
        <>
          <DataTable data={rows} columns={columns} keyExtractor={(row) => row.id} searchPlaceholder="Search this page..." emptyMessage="No matching events" />
          <div className="flex items-center justify-end gap-3">
            <span className="text-sm text-muted-foreground">Page {page} of {Math.max(1, Math.ceil((query.data?.total ?? 0) / pageSize))}</span>
            <Button variant="outline" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <Button variant="outline" disabled={page * pageSize >= (query.data?.total ?? 0)} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </>
      )}
    </div>
  );
}
