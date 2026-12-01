import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reportsApi, financeApi } from "@/services/api";
import { CheckCircle, XCircle } from "lucide-react";

interface AdmissionItem {
  id: string;
  studentName: string;
  grade: string;
  date: string;
  status: string;
}

interface ResultItem {
  id: string;
  className: string;
  subject: string;
  teacher: string;
  submittedDate: string;
  status: string;
}

interface PromotionItem {
  id: string;
  student: string;
  fromGrade: string;
  toGrade: string;
  recommended: string;
}

interface FinanceItem {
  id: string;
  type: string;
  amount: number;
  requestedBy: string;
  date: string;
  status: string;
}

type ConfirmAction = { type: "approve" | "reject"; id: string; tab: string } | null;

export function PrincipalApprovals() {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const { data: financeData, isLoading: financeLoading, error: financeError } = useQuery({
    queryKey: ["principal-finance-approvals"],
    queryFn: () => financeApi.getInvoices({ status: "pending", take: 50 }),
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, tab }: { id: string; tab: string }) => {
      if (tab === "finance") {
        return financeApi.updateInvoice(id, { status: "approved" } as any);
      }
    },
    onSuccess: () => {
      toast.success("Item approved successfully");
      queryClient.invalidateQueries({ queryKey: ["principal-finance-approvals"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to approve item"),
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, tab }: { id: string; tab: string }) => {
      if (tab === "finance") {
        return financeApi.updateInvoice(id, { status: "cancelled" } as any);
      }
    },
    onSuccess: () => {
      toast.success("Item rejected");
      queryClient.invalidateQueries({ queryKey: ["principal-finance-approvals"] });
      setConfirmAction(null);
    },
    onError: () => toast.error("Failed to reject item"),
  });

  const admissionColumns: Column<AdmissionItem>[] = [
    { key: "studentName", header: "Student Name", sortable: true },
    { key: "grade", header: "Grade Applied", sortable: true },
    { key: "date", header: "Date", sortable: true },
    { key: "status", header: "Status" },
  ];

  const resultColumns: Column<ResultItem>[] = [
    { key: "className", header: "Class", sortable: true },
    { key: "subject", header: "Subject", sortable: true },
    { key: "teacher", header: "Teacher", sortable: true },
    { key: "submittedDate", header: "Submitted Date", sortable: true },
  ];

  const promotionColumns: Column<PromotionItem>[] = [
    { key: "student", header: "Student", sortable: true },
    { key: "fromGrade", header: "From Grade" },
    { key: "toGrade", header: "To Grade" },
    { key: "recommended", header: "Recommended Decision" },
  ];

  const financeColumns: Column<FinanceItem>[] = [
    { key: "type", header: "Type", sortable: true },
    {
      key: "amount",
      header: "Amount",
      render: (value) => `ETB ${Number(value).toLocaleString()}`,
    },
    { key: "requestedBy", header: "Requested By", sortable: true },
    { key: "date", header: "Date", sortable: true },
    { key: "status", header: "Status" },
  ];

  const financeItems: FinanceItem[] = (financeData?.data ?? []).map((inv: any) => ({
    id: inv.id,
    type: inv.feeStructure?.name ?? "Invoice",
    amount: inv.totalAmount ?? 0,
    requestedBy: inv.student
      ? `${inv.student.user?.firstName ?? ""} ${inv.student.user?.lastName ?? ""}`.trim()
      : "—",
    date: inv.issuedAt ? new Date(inv.issuedAt).toLocaleDateString() : "—",
    status: inv.status,
  }));

  const handleConfirm = () => {
    if (!confirmAction) return;
    if (confirmAction.type === "approve") {
      approveMutation.mutate({ id: confirmAction.id, tab: confirmAction.tab });
    } else {
      rejectMutation.mutate({ id: confirmAction.id, tab: confirmAction.tab });
    }
  };

  const actionButtons = (tab: string) => (row: AdmissionItem | ResultItem | PromotionItem | FinanceItem) => (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="outline"
        className="text-green-600 border-green-200 hover:bg-green-50"
        onClick={() => setConfirmAction({ type: "approve", id: row.id, tab })}
      >
        <CheckCircle className="h-4 w-4 mr-1" /> Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-red-600 border-red-200 hover:bg-red-50"
        onClick={() => setConfirmAction({ type: "reject", id: row.id, tab })}
      >
        <XCircle className="h-4 w-4 mr-1" /> Reject
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Queue"
        description="Review and act on pending approvals across all categories"
      />

      <Tabs defaultValue="admissions">
        <TabsList>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
          <TabsTrigger value="promotions">Promotions</TabsTrigger>
          <TabsTrigger value="finance">Finance</TabsTrigger>
        </TabsList>

        <TabsContent value="admissions" className="mt-4">
          <DataTable
            data={[]}
            columns={admissionColumns}
            keyExtractor={(r) => r.id}
            emptyMessage="No pending admission approvals"
            actions={actionButtons("admissions")}
          />
        </TabsContent>

        <TabsContent value="results" className="mt-4">
          <DataTable
            data={[]}
            columns={resultColumns}
            keyExtractor={(r) => r.id}
            emptyMessage="No pending result approvals"
            actions={actionButtons("results")}
          />
        </TabsContent>

        <TabsContent value="promotions" className="mt-4">
          <DataTable
            data={[]}
            columns={promotionColumns}
            keyExtractor={(r) => r.id}
            emptyMessage="No pending promotion approvals"
            actions={actionButtons("promotions")}
          />
        </TabsContent>

        <TabsContent value="finance" className="mt-4">
          {financeLoading ? (
            <LoadingState message="Loading finance approvals..." />
          ) : financeError ? (
            <ErrorState message="Failed to load finance approvals" />
          ) : (
            <DataTable
              data={financeItems}
              columns={financeColumns}
              keyExtractor={(r) => r.id}
              emptyMessage="No pending finance approvals"
              actions={actionButtons("finance")}
            />
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.type === "approve" ? "Confirm Approval" : "Confirm Rejection"}
        description={
          confirmAction?.type === "approve"
            ? "Are you sure you want to approve this item? This action cannot be undone."
            : "Are you sure you want to reject this item? This action cannot be undone."
        }
        confirmLabel={confirmAction?.type === "approve" ? "Approve" : "Reject"}
        variant={confirmAction?.type === "approve" ? "info" : "danger"}
        onConfirm={handleConfirm}
        isLoading={approveMutation.isPending || rejectMutation.isPending}
      />
    </div>
  );
}
