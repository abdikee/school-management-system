import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/feedback/Feedback";
import { Plus } from "lucide-react";

interface DisciplineRow {
  id: string;
  student: string;
  incidentType: string;
  date: string;
  severity: string;
  status: string;
}

const columns: Column<DisciplineRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "incidentType", header: "Incident Type", sortable: true },
  { key: "date", header: "Date", sortable: true },
  {
    key: "severity",
    header: "Severity",
    render: (value) => (
      <StatusBadge
        status={value === "high" ? "error" : value === "medium" ? "warning" : "info"}
        label={value}
      />
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "resolved" ? "approved" : value === "investigated" ? "info" : "pending"}
        label={value}
      />
    ),
  },
];

export function VicePrincipalDiscipline() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Discipline Management"
        description="Student discipline incidents and resolutions"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> New Incident
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No discipline incidents recorded"
      />
    </div>
  );
}
