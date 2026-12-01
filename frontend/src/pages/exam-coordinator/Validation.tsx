import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

interface ValidationRow {
  id: string;
  exam: string;
  className: string;
  submittedMarks: number;
  missingMarks: number;
}

const columns: Column<ValidationRow>[] = [
  { key: "exam", header: "Exam", sortable: true },
  { key: "className", header: "Class", sortable: true },
  { key: "submittedMarks", header: "Submitted Marks", align: "center" },
  { key: "missingMarks", header: "Missing Marks", align: "center" },
];

export function ExamCoordinatorValidation() {
  const queryClient = useQueryClient();

  const validateMutation = useMutation({
    mutationFn: async (_id: string) => {
      // placeholder
    },
    onSuccess: () => {
      toast.success("Exam validated successfully");
      queryClient.invalidateQueries({ queryKey: ["exam-coordinator-validation"] });
    },
    onError: () => toast.error("Validation failed"),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Validation"
        description="Validate submitted marks and flag missing entries"
      />
      <DataTable
        data={[]}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyMessage="No exams awaiting validation"
        actions={(row) => (
          <Button
            size="sm"
            variant="outline"
            className="text-green-600 border-green-200 hover:bg-green-50"
            onClick={() => validateMutation.mutate(row.id)}
          >
            <CheckCircle className="h-4 w-4 mr-1" /> Validate
          </Button>
        )}
      />
    </div>
  );
}
