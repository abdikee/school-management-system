import { useQuery } from "@tanstack/react-query";
import { TrendingUp, DollarSign, AlertCircle, Percent } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { reportsApi } from "@/services/api";
import type { FinanceDashboard } from "@/types/api";

interface MonthlyRow {
  id: string;
  month: string;
  invoiced: number;
  collected: number;
  outstanding: number;
  rate: string;
}

function buildMonthlyRows(dashboard: FinanceDashboard): MonthlyRow[] {
  return (dashboard.monthlyRevenue ?? []).map((m, i) => {
    const collected = m.amount;
    // Invoiced is not separately tracked per month in the current type;
    // use collected as a minimum until a detailed endpoint is available.
    const invoiced = collected;
    const outstanding = 0;
    const rate = invoiced > 0 ? `${Math.round((collected / invoiced) * 100)}%` : "—";
    return {
      id: `month-${i}`,
      month: m.month,
      invoiced,
      collected,
      outstanding,
      rate,
    };
  });
}

export function AccountantReports() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["accountant-reports"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading reports…" />;
  if (isError)
    return <ErrorState message="Failed to load reports." onRetry={() => refetch()} />;

  const totalRevenue = data?.collectedAmount ?? 0;
  const outstandingBalance = data?.pendingAmount ?? 0;
  const refundsIssued = 0; // placeholder until refund endpoint is available
  const collectionRate =
    (data?.collectedAmount ?? 0) + (data?.pendingAmount ?? 0) > 0
      ? Math.round(
          ((data?.collectedAmount ?? 0) /
            ((data?.collectedAmount ?? 0) + (data?.pendingAmount ?? 0))) *
            100
        )
      : 0;

  const monthlyRows = data ? buildMonthlyRows(data) : [];

  const statCards = [
    {
      label: "Total Revenue (ETB)",
      value: `ETB ${totalRevenue.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6 text-green-600" />,
      bg: "bg-green-50 dark:bg-green-900/20",
    },
    {
      label: "Outstanding Balance",
      value: `ETB ${outstandingBalance.toLocaleString()}`,
      icon: <AlertCircle className="h-6 w-6 text-amber-600" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
    },
    {
      label: "Refunds Issued",
      value: `ETB ${refundsIssued.toLocaleString()}`,
      icon: <TrendingUp className="h-6 w-6 text-blue-600" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
    },
    {
      label: "Collection Rate",
      value: `${collectionRate}%`,
      icon: <Percent className="h-6 w-6 text-violet-600" />,
      bg: "bg-violet-50 dark:bg-violet-900/20",
    },
  ];

  const columns: Column<MonthlyRow>[] = [
    { key: "month", header: "Month", sortable: true },
    {
      key: "invoiced",
      header: "Invoiced (ETB)",
      accessor: (row) => `ETB ${row.invoiced.toLocaleString()}`,
      align: "right",
    },
    {
      key: "collected",
      header: "Collected (ETB)",
      accessor: (row) => `ETB ${row.collected.toLocaleString()}`,
      align: "right",
    },
    {
      key: "outstanding",
      header: "Outstanding (ETB)",
      accessor: (row) => `ETB ${row.outstanding.toLocaleString()}`,
      align: "right",
    },
    {
      key: "rate",
      header: "Collection Rate",
      accessor: (row) => row.rate,
      align: "center",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports"
        description="Revenue summaries and collection performance"
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-lg border border-gray-200 dark:border-gray-700 p-5 flex items-start gap-4 ${card.bg}`}
          >
            <div className="flex-shrink-0 p-2 bg-white dark:bg-gray-900 rounded-lg shadow-sm">
              {card.icon}
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
                {card.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly table */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
          Monthly Fee Collection
        </h2>
        {monthlyRows.length === 0 ? (
          <EmptyState
            title="No monthly data available"
            description="Monthly revenue data will appear here once payments are recorded."
            illustration="document"
          />
        ) : (
          <DataTable
            data={monthlyRows}
            columns={columns}
            keyExtractor={(row) => row.id}
          />
        )}
      </div>
    </div>
  );
}
