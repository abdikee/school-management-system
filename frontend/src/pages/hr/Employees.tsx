import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/services/api";
import { Plus, Edit } from "lucide-react";

interface EmployeeRow {
  id: string;
  name: string;
  role: string;
  department: string;
  employmentType: string;
  startDate: string;
  status: string;
}

export function HREmployees() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["hr-employees"],
    queryFn: () => usersApi.getAll({ take: 100 }),
  });

  const columns: Column<EmployeeRow>[] = [
    { key: "name", header: "Name", sortable: true },
    { key: "role", header: "Role", sortable: true },
    { key: "department", header: "Department", sortable: true },
    { key: "employmentType", header: "Employment Type" },
    { key: "startDate", header: "Start Date", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (value) => (
        <StatusBadge
          status={value === "ACTIVE" ? "active" : "inactive"}
          label={value}
        />
      ),
    },
  ];

  const rows: EmployeeRow[] = (data?.data ?? []).map((u: any) => ({
    id: u.id,
    name: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim(),
    role: u.role ?? "—",
    department: u.teacher?.department?.name ?? "—",
    employmentType: "Full-time",
    startDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—",
    status: u.status ?? "ACTIVE",
  }));

  if (isLoading) return <LoadingState message="Loading employees..." />;
  if (error) return <ErrorState message="Failed to load employees" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="All staff members and their employment details"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> Add Employee
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No employees found"
          description="Employee records will appear here"
          illustration="users"
          action={{ label: "Add Employee", onClick: () => {} }}
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(r) => r.id}
          searchPlaceholder="Search employees..."
          emptyMessage="No employees found"
          actions={(_row) => (
            <Button size="sm" variant="ghost">
              <Edit className="h-4 w-4" />
            </Button>
          )}
        />
      )}
    </div>
  );
}
