import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/charts/Charts";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DollarSign, Receipt, CreditCard, Award, FileText, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function AccountantDashboard() {
  const { data: dashboard, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["accountant-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading dashboard..." />;
  if (error || !dashboard) return <ErrorState message="Could not load school financial metrics." onRetry={() => void refetch()} />;

  const stats: Array<{ title: string; value: string | number; icon: React.ReactNode; color: "green" | "blue" | "amber" | "red" | "violet" | "pink" | "cyan" | "lime"; change?: number; changeLabel?: string }> = [
    {
      title: "Total Revenue",
      value: `ETB ${dashboard.totalRevenue.toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Pending Amount",
      value: `ETB ${dashboard.pendingAmount.toLocaleString()}`,
      icon: <CreditCard className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Overdue Amount",
      value: `ETB ${dashboard.overdueAmount.toLocaleString()}`,
      icon: <Receipt className="h-6 w-6" />,
      color: "red",
    },
    {
      title: "Collected",
      value: `ETB ${dashboard.collectedAmount.toLocaleString()}`,
      icon: <TrendingUp className="h-6 w-6" />,
      color: "blue",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accountant Dashboard"
        description="Financial overview and fee management"
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>{isFetching ? "Refreshing…" : "Refresh"}</Button>}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/accountant/fee-structures">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-green-600" />
            <span className="font-medium">Fee Structures</span>
            <span className="text-sm text-gray-500">Configure fees</span>
          </Button>
        </Link>
        <Link to="/accountant/invoices">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Invoices</span>
            <span className="text-sm text-gray-500">Manage invoices</span>
          </Button>
        </Link>
        <Link to="/accountant/discounts">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Discounts</span>
            <span className="text-sm text-gray-500">Scholarships & discounts</span>
          </Button>
        </Link>
        <Link to="/accountant/reports">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Reports</span>
            <span className="text-sm text-gray-500">Financial reports</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2"><div className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Collection totals</h2><p className="mt-3 text-sm text-muted-foreground">Today: ETB {dashboard.todayCollectedAmount.toLocaleString()} · This month: ETB {dashboard.monthCollectedAmount.toLocaleString()}</p><p className="mt-2 text-sm text-muted-foreground">Invoices: {dashboard.invoices.total} total · {dashboard.invoices.pending} pending · {dashboard.invoices.overdue} overdue</p></div><div className="rounded-lg border bg-card p-5"><h2 className="mb-2 font-semibold">Revenue by fee structure</h2>{dashboard.byFeeStructure.length ? <ul className="divide-y">{dashboard.byFeeStructure.map((row) => <li key={row.feeStructure?.id} className="flex justify-between gap-3 py-2 text-sm"><span>{row.feeStructure?.name ?? "Fee"}</span><span>ETB {row.collected.toLocaleString()} / {row.total.toLocaleString()}</span></li>)}</ul> : <EmptyState title="No fee structures configured" description="Fee structure totals will appear after invoices are created." illustration="document" />}</div></div>
    </div>
  );
}
