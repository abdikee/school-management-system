import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { StatusBadge } from "@/components/feedback/Feedback";

interface InterventionRow {
  id: string;
  student: string;
  caseRef: string;
  interventionType: string;
  date: string;
  outcome: string;
  followUpNeeded: boolean;
}

const columns: Column<InterventionRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "caseRef", header: "Case", sortable: true },
  { key: "interventionType", header: "Intervention Type" },
  { key: "date", header: "Date", sortable: true },
  { key: "outcome", header: "Outcome" },
  {
    key: "followUpNeeded",
    header: "Follow-up",
    align: "center",
    render: (value) => (
      <StatusBadge
        status={value ? "warning" : "approved"}
        label={value ? "Required" : "Done"}
      />
    ),
  },
];

export function CounselorInterventions() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Interventions"
        description="Counseling interventions log"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No interventions recorded"
      />
    </div>
  );
}
