import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Eye } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
  StatusBadge,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { financeApi } from "@/services/api";
import type { Invoice, InvoiceStatus } from "@/types/api";

type StatusFilter = InvoiceStatus | "ALL";

function invoiceStatusVariant(
  status: InvoiceStatus
): "paid" | "partial" | "overdue" | "warning" | "info" {
  switch (status) {
    case "PAID":
      return "paid";
    case "PARTIAL":
      return "partial";
    case "OVERDUE":
      return "overdue";
    case "PENDING":
      return "warning";
    default:
      return "info";
  }
}

export function AccountantInvoices() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genForm, setGenForm] = useState({ academicYearId: "" });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["invoices", page, pageSize, statusFilter],
    queryFn: () =>
      financeApi.getInvoices({
        skip: (page - 1) * pageSize,
        take: pageSize,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      }),
  });

  const generateMutation = useMutation({
    mutationFn: (payload: { academicYearId: string }) =>
      financeApi.generateInvoices(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoices generated.");
      setGenerateOpen(false);
    },
    onError: () => toast.error("Failed to generate invoices."),
  });

  const columns: Column<Invoice>[] = [
    { key: "invoiceNumber", header: "Invoice #", sortable: true },
    {
      key: "student",
      header: "Student",
      accessor: (row) =>
        row.student
          ? `${row.student.user?.firstName ?? ""} ${row.student.user?.lastName ?? ""}`.trim()
          : row.studentId,
    },
    {
      key: "feeStructure",
      header: "Fee Structure",
      accessor: (row) => row.feeStructure?.name ?? "—",
    },
    {
      key: "totalAmount",
      header: "Amount (ETB)",
      accessor: (row) => `ETB ${row.totalAmount.toLocaleString()}`,
      align: "right",
    },
    {
      key: "paidAmount",
      header: "Paid (ETB)",
      accessor: (row) => `ETB ${(row.paidAmount ?? 0).toLocaleString()}`,
      align: "right",
    },
    {
      key: "balance",
      header: "Balance (ETB)",
      accessor: (row) => `ETB ${(row.balance ?? row.totalAmount - (row.paidAmount ?? 0)).toLocaleString()}`,
      align: "right",
    },
    {
      key: "status",
      header: "Status",
      accessor: (row) => (
        <StatusBadge
          status={invoiceStatusVariant(row.status)}
          label={row.status}
        />
      ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      accessor: (row) => new Date(row.dueDate).toLocaleDateString(),
    },
  ];

  if (isLoading) return <LoadingState message="Loading invoices..." />;
  if (isError)
    return <ErrorState message="Failed to load invoices." onRetry={() => refetch()} />;

  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Manage and track student fee invoices"
        action={
          <Button onClick={() => setGenerateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Generate Invoices
          </Button>
        }
      />

      {/* Status filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-500 dark:text-gray-400">Filter by status:</span>
        <Select
          value={statusFilter}
          onValueChange={(v) => { setStatusFilter(v as StatusFilter); setPage(1); }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="PARTIAL">Partial</SelectItem>
            <SelectItem value="PAID">Paid</SelectItem>
            <SelectItem value="OVERDUE">Overdue</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="Generate invoices for enrolled students."
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: (s) => { setPageSize(s); setPage(1); },
          }}
          actions={(row) => (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDetailInvoice(row)}
              aria-label={`View invoice ${row.invoiceNumber}`}
            >
              <Eye className="h-4 w-4" />
            </Button>
          )}
        />
      )}

      {/* Invoice detail dialog */}
      <Dialog open={!!detailInvoice} onOpenChange={(open) => !open && setDetailInvoice(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Invoice {detailInvoice?.invoiceNumber}</DialogTitle>
          </DialogHeader>
          {detailInvoice && (
            <div className="space-y-3 py-2 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <span className="font-medium text-gray-500">Student</span>
                <span>
                  {detailInvoice.student
                    ? `${detailInvoice.student.user?.firstName ?? ""} ${detailInvoice.student.user?.lastName ?? ""}`.trim()
                    : detailInvoice.studentId}
                </span>
                <span className="font-medium text-gray-500">Fee Structure</span>
                <span>{detailInvoice.feeStructure?.name ?? "—"}</span>
                <span className="font-medium text-gray-500">Total Amount</span>
                <span>ETB {detailInvoice.totalAmount.toLocaleString()}</span>
                <span className="font-medium text-gray-500">Paid</span>
                <span>ETB {(detailInvoice.paidAmount ?? 0).toLocaleString()}</span>
                <span className="font-medium text-gray-500">Balance</span>
                <span>
                  ETB{" "}
                  {(
                    detailInvoice.balance ??
                    detailInvoice.totalAmount - (detailInvoice.paidAmount ?? 0)
                  ).toLocaleString()}
                </span>
                <span className="font-medium text-gray-500">Due Date</span>
                <span>{new Date(detailInvoice.dueDate).toLocaleDateString()}</span>
                <span className="font-medium text-gray-500">Status</span>
                <StatusBadge
                  status={invoiceStatusVariant(detailInvoice.status)}
                  label={detailInvoice.status}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailInvoice(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generate invoices dialog */}
      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Generate Invoices</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="gen-year">Academic Year ID</Label>
              <Input
                id="gen-year"
                value={genForm.academicYearId}
                onChange={(e) => setGenForm({ academicYearId: e.target.value })}
                placeholder="Academic year ID"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => generateMutation.mutate(genForm)}
              disabled={generateMutation.isPending || !genForm.academicYearId}
            >
              {generateMutation.isPending ? "Generating…" : "Generate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
