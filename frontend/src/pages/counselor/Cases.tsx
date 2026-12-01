import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface CaseRow {
  id: string;
  student: string;
  caseType: string;
  openedDate: string;
  status: string;
  assignedCounselor: string;
}

const columns: Column<CaseRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "caseType", header: "Case Type", sortable: true },
  { key: "openedDate", header: "Opened Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={value === "open" ? "active" : value === "closed" ? "inactive" : "pending"}
        label={value}
      />
    ),
  },
  { key: "assignedCounselor", header: "Assigned Counselor" },
];

export function CounselorCases() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Counseling Cases"
        description="Student counseling cases and status"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> New Case
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No counseling cases"
      />
    </div>
  );
}
