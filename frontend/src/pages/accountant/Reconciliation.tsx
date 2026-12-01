import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
  StatusBadge,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { reportsApi } from "@/services/api";
import type { FeeCollectionReport } from "@/types/api";

interface ReconciliationRow {
  id: string;
  date: string;
  invoiceNumber: string;
  student: string;
  expected: number;
  collected: number;
  difference: number;
  status: "balanced" | "discrepancy";
}

function buildRows(report: FeeCollectionReport): ReconciliationRow[] {
  return report.invoices.map((item) => {
    const expected = item.amount;
    const collected = item.paidAmount;
    const difference = expected - collected;
    return {
      id: item.invoice.id,
      date: item.invoice.generatedAt
        ? new Date(item.invoice.generatedAt).toLocaleDateString()
        : "—",
      invoiceNumber: item.invoice.invoiceNumber,
      student: item.student
        ? `${item.student.user?.firstName ?? ""} ${item.student.user?.lastName ?? ""}`.trim()
        : item.invoice.studentId,
      expected,
      collected,
      difference,
      status: difference === 0 ? "balanced" : "discrepancy",
    };
  });
}

export function AccountantReconciliation() {
  const [reconciling, setReconciling] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["reconciliation"],
    queryFn: () => reportsApi.getFeeCollectionReport(),
  });

  const rows = data ? buildRows(data) : [];
  const summary = data?.summary;

  const totalInvoiced = summary?.totalAmount ?? 0;
  const totalCollected = summary?.collectedAmount ?? 0;
  const totalRefunded = 0; // placeholder until a refund endpoint exists
  const difference = totalInvoiced - totalCollected - totalRefunded;

  function handleReconcile() {
    setReconciling(true);
    setTimeout(() => {
      refetch();
      setReconciling(false);
      toast.success("Reconciliation complete.");
    }, 800);
  }

  const columns: Column<ReconciliationRow>[] = [
    { key: "date", header: "Date", sortable: true },
    { key: "invoiceNumber", header: "Invoice #", sortable: true },
    { key: "student", header: "Student" },
    {
      key: "expected",
      header: "Expected (ETB)",
      accessor: (row) => `ETB ${row.expected.toLocaleString()}`,
      align: "right",
    },
    {
      key: "collected",
      header: "Collected (ETB)",
      accessor: (row) => `ETB ${row.collected.toLocaleString()}`,
      align: "right",
    },
    {
      key: "difference",
      header: "Difference (ETB)",
      accessor: (row) => (
        <span
          className={
            row.difference === 0
              ? "text-green-600"
              : "text-red-600 font-medium"
          }
        >
          ETB {row.difference.toLocaleString()}
        </span>
      ),
      align: "right",
    },
    {
      key: "status",
      header: "Status",
      accessor: (row) => (
        <StatusBadge
          status={row.status === "balanced" ? "success" : "error"}
          label={row.status === "balanced" ? "Balanced" : "Discrepancy"}
        />
      ),
    },
  ];

  if (isLoading) return <LoadingState message="Loading reconciliation data…" />;
  if (isError)
    return <ErrorState message="Failed to load reconciliation data." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reconciliation"
        description="Compare expected and collected amounts to identify discrepancies"
        action={
          <Button onClick={handleReconcile} disabled={reconciling} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${reconciling ? "animate-spin" : ""}`} />
            {reconciling ? "Reconciling…" : "Reconcile Now"}
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Invoiced", value: totalInvoiced, color: "text-blue-600" },
          { label: "Total Collected", value: totalCollected, color: "text-green-600" },
          { label: "Total Refunded", value: totalRefunded, color: "text-amber-600" },
          { label: "Net Difference", value: difference, color: difference === 0 ? "text-green-600" : "text-red-600" },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-5"
          >
            <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
            <p className={`text-2xl font-bold mt-1 ${card.color}`}>
              ETB {card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No reconciliation data"
          description="Generate invoices and record payments to see reconciliation."
          illustration="document"
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
        />
      )}
    </div>
  );
}
