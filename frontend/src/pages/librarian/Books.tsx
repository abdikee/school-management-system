import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Plus, Edit } from "lucide-react";

interface BookRow {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  copiesTotal: number;
  available: number;
}

const columns: Column<BookRow>[] = [
  { key: "title", header: "Title", sortable: true },
  { key: "author", header: "Author", sortable: true },
  { key: "isbn", header: "ISBN" },
  { key: "category", header: "Category", sortable: true },
  { key: "copiesTotal", header: "Total Copies", align: "center" },
  { key: "available", header: "Available", align: "center" },
];

export function LibrarianBooks() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Books"
        description="Library book catalogue and inventory"
        action={
          <Button>
            <Plus className="h-4 w-4 mr-2" /> Add Book
          </Button>
        }
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No books in catalogue"
        actions={(_row) => (
          <Button size="sm" variant="ghost">
            <Edit className="h-4 w-4" />
          </Button>
        )}
      />
    </div>
  );
}
