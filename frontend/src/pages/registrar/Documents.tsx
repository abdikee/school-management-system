import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Upload, ShieldCheck } from "lucide-react";

interface DocumentRow {
  id: string;
  student: string;
  documentType: string;
  uploadedDate: string;
  verified: boolean;
}

const columns: Column<DocumentRow>[] = [
  { key: "student", header: "Student", sortable: true },
  { key: "documentType", header: "Document Type", sortable: true },
  { key: "uploadedDate", header: "Uploaded Date", sortable: true },
  {
    key: "verified",
    header: "Verified",
    align: "center",
    render: (value) => (
      <StatusBadge
        status={value ? "approved" : "pending"}
        label={value ? "Verified" : "Pending"}
      />
    ),
  },
];

export function RegistrarDocuments() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Documents"
        description="Manage and verify student document uploads"
        action={
          <Button>
            <Upload className="h-4 w-4 mr-2" /> Upload Document
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No documents uploaded yet"
        actions={(_row) => (
          <Button size="sm" variant="outline" className="text-green-600 border-green-200 hover:bg-green-50">
            <ShieldCheck className="h-4 w-4 mr-1" /> Verify
          </Button>
        )}
      />
    </div>
  );
}
