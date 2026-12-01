import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Printer, DollarSign, Receipt, Smartphone, Building2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { financeApi } from "@/services/api";
import type { Payment } from "@/types/api";

function todayISO() {
  return new Date().toISOString().split("T")[0];
}

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function CashierDailyReport() {
  const today = todayISO();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["daily-report", today],
    queryFn: () =>
      financeApi.getPayments({
        paidAtFrom: today,
        paidAtTo: today,
        take: 200,
      }),
    staleTime: 60 * 1000,
  });

  const payments = data?.data ?? [];

  // Compute breakdown
  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
  const cashTotal = payments
    .filter((p) => (p.method ?? p.paymentMethod) === "CASH")
    .reduce((sum, p) => sum + p.amount, 0);
  const bankTotal = payments
    .filter((p) => (p.method ?? p.paymentMethod) === "BANK_TRANSFER")
    .reduce((sum, p) => sum + p.amount, 0);
  const mobileTotal = payments
    .filter((p) => (p.method ?? p.paymentMethod) === "MOBILE_MONEY")
    .reduce((sum, p) => sum + p.amount, 0);

  function handlePrint() {
    window.print();
    toast.success("Print dialog opened.");
  }

  const columns: Column<Payment>[] = [
    {
      key: "paidAt",
      header: "Time",
      accessor: (row) => formatTime(row.paidAt),
      sortable: true,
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
      key: "amount",
      header: "Amount (ETB)",
      accessor: (row) => `ETB ${row.amount.toLocaleString()}`,
      align: "right",
    },
    {
      key: "method",
      header: "Method",
      accessor: (row) =>
        ((row.method ?? row.paymentMethod ?? "—") as string).replace("_", " "),
    },
    {
      key: "id",
      header: "Receipt #",
      accessor: (row) => row.id.substring(0, 8).toUpperCase(),
    },
  ];

  if (isLoading) return <LoadingState message="Loading today's report…" />;
  if (isError)
    return <ErrorState message="Failed to load daily report." onRetry={() => refetch()} />;

  const statCards = [
    {
      label: "Total Collected Today",
      value: `ETB ${totalCollected.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6 text-green-600" />,
      bg: "bg-green-50 dark:bg-green-900/20",
    },
    {
      label: "Number of Payments",
      value: payments.length,
      icon: <Receipt className="h-6 w-6 text-blue-600" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      label: "Cash",
      value: `ETB ${cashTotal.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6 text-amber-600" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
    {
      label: "Bank Transfer",
      value: `ETB ${bankTotal.toLocaleString()}`,
      icon: <Building2 className="h-6 w-6 text-violet-600" />,
      bg: "bg-violet-50 dark:bg-violet-900/20",
    },
    {
      label: "Mobile Money",
      value: `ETB ${mobileTotal.toLocaleString()}`,
      icon: <Smartphone className="h-6 w-6 text-cyan-600" />,
      bg: "bg-cyan-50 dark:bg-cyan-900/20",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Report"
        description={`Collection summary for ${new Date().toLocaleDateString("en-ET", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}`}
        action={
          <Button onClick={handlePrint} variant="outline" className="gap-2">
            <Printer className="h-4 w-4" />
            Print Report
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-lg border border-gray-200 dark:border-gray-700 p-5 flex items-start gap-3 ${card.bg}`}
          >
            <div className="flex-shrink-0 p-2 bg-white dark:bg-gray-900 rounded-lg shadow-sm">
              {card.icon}
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">{card.label}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white mt-0.5">
                {card.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Payments table */}
      {payments.length === 0 ? (
        <EmptyState
          title="No payments recorded today"
          description="Payments processed today will appear here."
          illustration="document"
        />
      ) : (
        <DataTable
          data={payments}
          columns={columns}
          keyExtractor={(row) => row.id}
          searchable
          searchPlaceholder="Search today's payments…"
        />
      )}
    </div>
  );
}
