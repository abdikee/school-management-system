import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { DollarSign, Receipt, CreditCard, Calendar, Users, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function CashierDashboard() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["cashier-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const stats: StatCardProps[] = [
    {
      title: "Collected Today",
      value: `ETB ${(dashboard?.collectedAmount || 0).toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Pending Amount",
      value: `ETB ${(dashboard?.pendingAmount || 0).toLocaleString()}`,
      icon: <Receipt className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Overdue Amount",
      value: `ETB ${(dashboard?.overdueAmount || 0).toLocaleString()}`,
      icon: <CreditCard className="h-6 w-6" />,
      color: "red",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cashier Dashboard"
        description="Daily collection overview and payment management"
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

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Payments</h3>
        <EmptyState
          title="No payments recorded today"
          description="Payments will appear here as they are processed"
          illustration="document"
        />
      </div>
    </div>
  );
}