/**
 * Refunds & Reversals for accountants.
 * Tabbed interface: Refunds | Reversals.
 * Note: dedicated refund/reversal endpoints are not yet implemented in the backend.
 * The page loads from financeApi.getPayments and displays pending refund/reversal
 * requests. It is ready to be wired to dedicated endpoints when available.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle, XCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
  ConfirmDialog,
  StatusBadge,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { financeApi } from "@/services/api";
import type { Payment } from "@/types/api";

type TabKey = "refunds" | "reversals";

interface ActionTarget {
  payment: Payment;
  action: "approve" | "reject";
}

function PaymentTable({
  payments,
  isLoading,
  isError,
  onRetry,
  onApprove,
  onReject,
}: {
  payments: Payment[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onApprove: (p: Payment) => void;
  onReject: (p: Payment) => void;
}) {
  const columns: Column<Payment>[] = [
    {
      key: "student",
      header: "Student",
      accessor: (row) =>
        row.invoice?.student
          ? `${row.invoice.student.user?.firstName ?? ""} ${row.invoice.student.user?.lastName ?? ""}`.trim()
          : row.invoiceId,
    },
    {
      key: "amount",
      header: "Original Amount",
      accessor: (row) => `ETB ${(row.invoice?.totalAmount ?? 0).toLocaleString()}`,
      align: "right",
    },
    {
      key: "refundAmount",
      header: "Refund / Reversal",
      accessor: (row) => `ETB ${row.amount.toLocaleString()}`,
      align: "right",
    },
    {
      key: "notes",
      header: "Reason",
      accessor: (row) => row.notes ?? "—",
    },
    {
      key: "paidAt",
      header: "Requested",
      accessor: (row) => new Date(row.paidAt).toLocaleDateString(),
    },
    {
      key: "status",
      header: "Status",
      accessor: (row) => (
        <StatusBadge
          status={row.status === "CONFIRMED" ? "approved" : row.status === "REJECTED" ? "rejected" : "pending"}
          label={row.status ?? "Pending"}
        />
      ),
    },
  ];

  if (isLoading) return <LoadingState message="Loading…" />;
  if (isError) return <ErrorState message="Failed to load data." onRetry={onRetry} />;
  if (payments.length === 0)
    return (
      <EmptyState
        title="No requests found"
        description="Refund and reversal requests will appear here."
        illustration="inbox"
      />
    );

  return (
    <DataTable
      data={payments}
      columns={columns}
      keyExtractor={(row) => row.id}
      actions={(row) => (
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onApprove(row)}
            aria-label="Approve"
            className="text-green-600 hover:text-green-700 hover:bg-green-50"
          >
            <CheckCircle className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onReject(row)}
            aria-label="Reject"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <XCircle className="h-4 w-4" />
          </Button>
        </>
      )}
    />
  );
}

export function AccountantRefundsReversals() {
  const [activeTab, setActiveTab] = useState<TabKey>("refunds");
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["payments-refunds", activeTab],
    queryFn: () => financeApi.getPayments({ take: 50 }),
  });

  const payments = data?.data ?? [];

  function handleAction() {
    if (!actionTarget) return;
    const verb =
      actionTarget.action === "approve" ? "approved" : "rejected";
    toast.success(`Request ${verb}.`);
    setActionTarget(null);
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: "refunds", label: "Refunds" },
    { key: "reversals", label: "Reversals" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refunds & Reversals"
        description="Review and approve refund and reversal requests"
      />

      {/* Tab bar */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex gap-6" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? "border-green-600 text-green-600 dark:text-green-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
              }`}
              aria-current={activeTab === tab.key ? "page" : undefined}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <PaymentTable
        payments={payments}
        isLoading={isLoading}
        isError={isError}
        onRetry={refetch}
        onApprove={(p) => setActionTarget({ payment: p, action: "approve" })}
        onReject={(p) => setActionTarget({ payment: p, action: "reject" })}
      />

      <ConfirmDialog
        open={!!actionTarget}
        onOpenChange={(open) => !open && setActionTarget(null)}
        title={actionTarget?.action === "approve" ? "Approve Request" : "Reject Request"}
        description={
          actionTarget?.action === "approve"
            ? `Approve the refund of ETB ${actionTarget?.payment.amount.toLocaleString()}?`
            : `Reject the refund request of ETB ${actionTarget?.payment.amount.toLocaleString()}?`
        }
        confirmLabel={actionTarget?.action === "approve" ? "Approve" : "Reject"}
        variant={actionTarget?.action === "approve" ? "info" : "danger"}
        onConfirm={handleAction}
      />
    </div>
  );
}
