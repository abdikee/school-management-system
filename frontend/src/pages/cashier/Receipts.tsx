import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { financeApi } from "@/services/api";
import type { Payment } from "@/types/api";

export function CashierReceipts() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["receipts", page, pageSize, dateFrom, dateTo],
    queryFn: () =>
      financeApi.getPayments({
        skip: (page - 1) * pageSize,
        take: pageSize,
        paidAtFrom: dateFrom || undefined,
        paidAtTo: dateTo || undefined,
      }),
  });

  async function handlePrint(payment: Payment) {
    const printWindow = window.open("about:blank", "_blank");
    if (!printWindow) {
      toast.error("Allow pop-ups to print the receipt.");
      return;
    }

    try {
      const blob = await financeApi.generateReceipt(payment.id);
      const url = URL.createObjectURL(blob);
      printWindow.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      printWindow.close();
      toast.error("Failed to generate receipt.");
    }
  }

  const columns: Column<Payment>[] = [
    {
      key: "id",
      header: "Receipt #",
      accessor: (row) => row.receipt?.receiptNumber ?? "Not issued",
    },
    {
      key: "student",
      header: "Student",
      accessor: (row) =>
        row.invoice?.student
          ? `${row.invoice.student.user?.firstName ?? ""} ${row.invoice.student.user?.lastName ?? ""}`.trim()
          : row.invoiceId,
    },
    {
      key: "paidAt",
      header: "Payment Date",
      accessor: (row) => new Date(row.paidAt).toLocaleDateString(),
      sortable: true,
    },
    {
      key: "amount",
      header: "Amount (ETB)",
      accessor: (row) => `ETB ${row.amount.toLocaleString()}`,
      align: "right",
    },
    {
      key: "method",
      header: "Method",
      accessor: (row) => (row.method ?? row.paymentMethod ?? "—").toString().replace("_", " "),
    },
    {
      key: "recordedBy",
      header: "Issued By",
      accessor: (row) =>
        row.recordedBy
          ? `${row.recordedBy.firstName} ${row.recordedBy.lastName}`
          : "—",
    },
  ];

  if (isLoading) return <LoadingState message="Loading receipts…" />;
  if (isError)
    return <ErrorState message="Failed to load receipts." onRetry={() => refetch()} />;

  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Receipts"
        description="View and print payment receipts"
      />

      {/* Date range filter */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <Label htmlFor="r-from">From</Label>
          <Input
            id="r-from"
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="w-40"
          />
        </div>
        <div>
          <Label htmlFor="r-to">To</Label>
          <Input
            id="r-to"
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="w-40"
          />
        </div>
        {(dateFrom || dateTo) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setDateFrom(""); setDateTo(""); setPage(1); }}
          >
            Clear
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No receipts found"
          description="Receipts will appear here after payments are recorded."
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
              onClick={() => handlePrint(row)}
              disabled={!row.receipt || row.receipt.status !== "ISSUED"}
              aria-label="Print receipt"
            >
              <Printer className="h-4 w-4" />
            </Button>
          )}
        />
      )}
    </div>
  );
}
