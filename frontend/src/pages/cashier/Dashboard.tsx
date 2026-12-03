import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DollarSign, Receipt, CreditCard, Calendar, Users, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function CashierDashboard() {
  const { data: dashboard, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["cashier-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading cashier dashboard..." />;
  if (error || !dashboard) return <ErrorState message="Could not load payment totals." onRetry={() => void refetch()} />;

  const stats: StatCardProps[] = [
    {
      title: "Collected Today",
      value: `ETB ${dashboard.todayCollectedAmount.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Pending Amount",
      value: `ETB ${dashboard.pendingAmount.toLocaleString()}`,
      icon: <Receipt className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Overdue Amount",
      value: `ETB ${dashboard.overdueAmount.toLocaleString()}`,
      icon: <CreditCard className="h-6 w-6" />,
      color: "red",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cashier Dashboard"
        description="Daily collection overview and payment management"
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>{isFetching ? "Refreshing…" : "Refresh"}</Button>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/cashier/payments">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-green-600" />
            <span className="font-medium">Record Payment</span>
            <span className="text-sm text-gray-500">Process new payment</span>
          </Button>
        </Link>
        <Link to="/cashier/receipts">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Receipt className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Receipts</span>
            <span className="text-sm text-gray-500">Generate receipts</span>
          </Button>
        </Link>
        <Link to="/cashier/lookup">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <CreditCard className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Invoice Lookup</span>
            <span className="text-sm text-gray-500">Find invoices</span>
          </Button>
        </Link>
        <Link to="/cashier/daily-report">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Daily Report</span>
            <span className="text-sm text-gray-500">End of day summary</span>
          </Button>
        </Link>
      </div>

      <div className="rounded-lg border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">Recent payments</h2>{dashboard.recentPayments.length ? <ul className="divide-y">{dashboard.recentPayments.slice(0, 8).map((payment) => <li key={payment.id} className="flex justify-between gap-3 py-3"><div><p className="font-medium">{payment.invoice?.student?.user?.firstName} {payment.invoice?.student?.user?.lastName}</p><p className="text-sm text-muted-foreground">{payment.invoice?.invoiceNumber} · {new Date(payment.paidAt).toLocaleString()}</p></div><span className="font-medium">ETB {payment.amount.toLocaleString()}</span></li>)}</ul> : <EmptyState title="No payments recorded" description="Payments will appear here after they are recorded." illustration="document" />}<p className="mt-3 text-sm text-muted-foreground">Collected today: ETB {dashboard.todayCollectedAmount.toLocaleString()} · This month: ETB {dashboard.monthCollectedAmount.toLocaleString()}</p></div>
    </div>
  );
}
