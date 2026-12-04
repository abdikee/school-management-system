import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CreditCard, DollarSign, Receipt, RefreshCw, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChartComponent } from "@/components/charts/Charts";
import { reportsApi } from "@/services/api";

export function CashierDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["cashier-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading cashier dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load today's collection metrics." onRetry={() => void refetch()} />;

  const money = (amount: number) => `${data.currency ? `${data.currency} ` : ""}${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const stats: StatCardProps[] = [
    { title: "Collected today", value: money(data.todayCollectedAmount), icon: <DollarSign className="h-6 w-6" />, color: "green" },
    { title: "Collected this month", value: money(data.monthCollectedAmount), icon: <TrendingUp className="h-6 w-6" />, color: "blue" },
    { title: "Collected all time", value: money(data.collectedAmount), icon: <Receipt className="h-6 w-6" />, color: "violet" },
    { title: "Outstanding", value: money(data.pendingAmount), icon: <Receipt className="h-6 w-6" />, color: "amber" },
    { title: "Overdue balance", value: money(data.overdueAmount), icon: <CreditCard className="h-6 w-6" />, color: "red" },
  ];
  const collectionByFee = data.byFeeStructure
    .filter((item) => (item.total ?? 0) > 0)
    .map((item) => ({
      name: item.feeStructure?.name ?? "Other fees",
      Collected: item.collected ?? 0,
      Outstanding: item.pending ?? 0,
    }));
  const actions = [
    { title: "Record payment", description: "Process a new payment", href: "/cashier/payments", icon: DollarSign },
    { title: "Receipts", description: "Review issued receipts", href: "/cashier/receipts", icon: Receipt },
    { title: "Invoice lookup", description: "Find an invoice balance", href: "/cashier/lookup", icon: CreditCard },
    { title: "Daily report", description: "Review the day's totals", href: "/cashier/daily-report", icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Cashier Dashboard" description="Daily collection overview and payment management" action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total invoices", value: data.invoices.total },
          { label: "Awaiting payment", value: data.invoices.pending },
          { label: "Partially paid", value: data.invoices.partial },
          { label: "Paid in full", value: data.invoices.paid },
        ].map((item) => <Card key={item.label}><CardContent className="p-4"><p className="text-sm text-muted-foreground">{item.label}</p><p className="mt-1 text-2xl font-semibold">{item.value.toLocaleString()}</p></CardContent></Card>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{actions.map(({ title, description, href, icon: Icon }) => <Button key={title} variant="outline" asChild className="h-24 justify-start"><Link to={href}><Icon className="mr-3 h-7 w-7 text-primary" /><span className="text-left"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></Button>)}</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Collection by fee type</CardTitle></CardHeader>
          <CardContent>
            {collectionByFee.length ? <BarChartComponent data={collectionByFee} xKey="name" yKeys={["Collected", "Outstanding"]} height={Math.max(220, collectionByFee.length * 56)} /> : <EmptyState title="No invoice data" description="Fee collection details will appear once invoices are available." illustration="document" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Invoice status</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4"><span>Overdue invoices</span><span className="font-semibold">{data.invoices.overdue}</span></div>
            <div className="flex items-center justify-between rounded-lg border p-4"><span>Overdue amount</span><span className="font-semibold">{money(data.overdueAmount)}</span></div>
            <div className="flex items-center justify-between rounded-lg border p-4"><span>Pending refunds for review</span><span className="font-semibold">{data.pendingRefunds}</span></div>
            <Button variant="outline" asChild className="w-full"><Link to="/cashier/lookup"><CreditCard className="mr-2 h-4 w-4" />Look up an invoice</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent payments</CardTitle></CardHeader>
          <CardContent>
            {data.recentPayments.length ? <ul className="divide-y">{data.recentPayments.map((payment) => <li key={payment.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{payment.invoice?.student?.user ? `${payment.invoice.student.user.firstName} ${payment.invoice.student.user.lastName}` : "Student"}</p><p className="text-sm text-muted-foreground">{payment.invoice?.feeStructure?.name ?? "Payment"} · {(payment.method ?? payment.paymentMethod).replaceAll("_", " ")}</p><time className="text-xs text-muted-foreground" dateTime={payment.paidAt}>{new Date(payment.paidAt).toLocaleString()}</time></div><span className="font-semibold">{money(payment.amount)}</span></li>)}</ul> : <EmptyState title="No payments recorded" description="New payments will appear here." illustration="document" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent receipts</CardTitle></CardHeader>
          <CardContent>
            {data.recentReceipts.length ? <ul className="divide-y">{data.recentReceipts.map((receipt) => <li key={receipt.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{receipt.receiptNumber}</p><p className="text-sm text-muted-foreground">{receipt.student.user.firstName} {receipt.student.user.lastName} · {receipt.status}</p><time className="text-xs text-muted-foreground" dateTime={receipt.receivedAt}>{new Date(receipt.receivedAt).toLocaleString()}</time></div><span className="font-semibold">{money(receipt.amount)}</span></li>)}</ul> : <EmptyState title="No receipts issued" description="Receipts appear here after payments are recorded." illustration="document" />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
