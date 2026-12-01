import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { StatusBadge } from "@/components/feedback/Feedback";

interface CopyRow {
  id: string;
  bookTitle: string;
  copyNumber: string;
  condition: string;
  status: string;
}

const columns: Column<CopyRow>[] = [
  { key: "bookTitle", header: "Book Title", sortable: true },
  { key: "copyNumber", header: "Copy Number", sortable: true },
  { key: "condition", header: "Condition" },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <StatusBadge
        status={
          value === "available"
            ? "active"
            : value === "borrowed"
            ? "warning"
            : "error"
        }
        label={value}
      />
    ),
  },
];

export function LibrarianCopies() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Book Copies"
        description="Individual copy tracking for each book"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No copies registered"
      />
    </div>
  );
}
