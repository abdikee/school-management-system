import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { usersApi } from "@/services/api";

interface ActivityRow {
  id: string;
  actor: string;
  role: string;
  action: string;
  resource: string;
  timestamp: string;
}

export function PrincipalActivityOversight() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["principal-activity-oversight"],
    queryFn: () => usersApi.getActivity({ take: 100 }),
  });

  const columns: Column<ActivityRow>[] = [
    { key: "timestamp", header: "Timestamp", sortable: true },
    { key: "actor", header: "Actor", sortable: true },
    { key: "role", header: "Role", sortable: true },
    { key: "action", header: "Action", sortable: true },
    { key: "resource", header: "Resource" },
  ];

  const rows: ActivityRow[] = (data?.data ?? []).map((entry: any) => ({
    id: entry.id,
    actor: entry.user
      ? `${entry.user.firstName ?? ""} ${entry.user.lastName ?? ""}`.trim()
      : "System",
    role: entry.user?.role ?? "—",
    action: entry.action ?? "—",
    resource: entry.entity ?? "—",
    timestamp: entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—",
  }));

  if (isLoading) return <LoadingState message="Loading activity feed..." />;
  if (error) return <ErrorState message="Failed to load activity log" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Oversight"
        description="Recent school-wide activity and audit log"
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No activity recorded"
          description="School activity events will appear here"
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search activity..."
          emptyMessage="No activity records found"
        />
      )}
    </div>
  );
}
