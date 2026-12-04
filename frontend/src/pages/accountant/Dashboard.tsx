import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, CreditCard, DollarSign, FileText, RefreshCw, Receipt, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { reportsApi } from "@/services/api";

export function AccountantDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["accountant-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading finance dashboard..." />;
  if (error || !data) return <ErrorState message="Could not load financial metrics." onRetry={() => void refetch()} />;

  const money = (amount: number) => `${data.currency ? `${data.currency} ` : ""}${amount.toLocaleString()}`;
  const stats: StatCardProps[] = [
    { title: "Collected today", value: money(data.todayCollectedAmount), icon: <DollarSign className="h-6 w-6" />, color: "green" },
    { title: "Collected this month", value: money(data.monthCollectedAmount), icon: <TrendingUp className="h-6 w-6" />, color: "blue" },
    { title: "Outstanding", value: money(data.pendingAmount), icon: <CreditCard className="h-6 w-6" />, color: "amber" },
    { title: "Overdue", value: money(data.overdueAmount), icon: <Receipt className="h-6 w-6" />, color: "red" },
  ];
  const actions: Array<{ title: string; description: string; href: string; icon: typeof DollarSign }> = [
    { title: "Fee structures", description: "Configure school fees", href: "/accountant/fee-structures", icon: DollarSign },
    { title: "Invoices", description: "Review student balances", href: "/accountant/invoices", icon: FileText },
    { title: "Refunds", description: "Review pending requests", href: "/accountant/refunds", icon: Receipt },
    { title: "Financial reports", description: "View collection reports", href: "/accountant/reports", icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Accountant Dashboard" description="Collections, outstanding balances, refunds, and receipts" action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <StatCard key={stat.title} {...stat} />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{actions.map(({ title, description, href, icon: Icon }) => <Button key={title} variant="outline" asChild className="h-24 justify-start"><Link to={href}><Icon className="mr-3 h-7 w-7 text-primary" /><span className="text-left"><span className="block font-medium">{title}</span><span className="text-sm text-muted-foreground">{description}</span></span></Link></Button>)}</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent payments</CardTitle></CardHeader>
          <CardContent>
            {data.recentPayments.length ? <ul className="divide-y">{data.recentPayments.map((payment) => <li key={payment.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{payment.invoice?.student?.user ? `${payment.invoice.student.user.firstName} ${payment.invoice.student.user.lastName}` : "Student"}</p><p className="text-sm text-muted-foreground">{payment.invoice?.feeStructure?.name ?? "Payment"} · {payment.method.replaceAll("_", " ")}{payment.reference ? ` · ${payment.reference}` : ""}</p><time className="text-xs text-muted-foreground" dateTime={payment.paidAt}>{new Date(payment.paidAt).toLocaleString()}</time></div><span className="font-semibold">{money(payment.amount)}</span></li>)}</ul> : <EmptyState title="No payments recorded" description="Recorded payments will appear here." illustration="document" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent receipts</CardTitle></CardHeader>
          <CardContent>
            {data.recentReceipts.length ? <ul className="divide-y">{data.recentReceipts.map((receipt) => <li key={receipt.id} className="flex items-center justify-between gap-3 py-3"><div><p className="font-medium">{receipt.receiptNumber}</p><p className="text-sm text-muted-foreground">{receipt.student.user.firstName} {receipt.student.user.lastName} · {receipt.status}</p><time className="text-xs text-muted-foreground" dateTime={receipt.receivedAt}>{new Date(receipt.receivedAt).toLocaleString()}</time></div><span className="font-semibold">{money(receipt.amount)}</span></li>)}</ul> : <EmptyState title="No receipts issued" description="Receipts are listed here after a payment is recorded." illustration="document" />}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Collections by month</CardTitle></CardHeader>
          <CardContent>
            {data.monthlyRevenue?.length ? <ul className="divide-y">{data.monthlyRevenue.slice(-6).map((month) => <li key={month.month} className="flex justify-between py-2 text-sm"><span>{new Date(`${month.month}-01T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long" })}</span><span className="font-medium">{money(month.amount)}</span></li>)}</ul> : <EmptyState title="No collection history" description="Monthly collection totals will appear after payments are recorded." illustration="document" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Fee structure balances</CardTitle></CardHeader>
          <CardContent>
            {data.byFeeStructure.length ? <ul className="divide-y">{data.byFeeStructure.map((item) => <li key={item.feeStructure?.id ?? item.feeStructure?.name} className="py-3"><div className="mb-1 flex justify-between gap-3"><span className="font-medium">{item.feeStructure?.name ?? "Fee structure"}</span><span className="text-sm">{money(item.collected)} collected</span></div><p className="text-sm text-muted-foreground">{money(item.pending)} outstanding · {money(item.overdue)} overdue</p></li>)}</ul> : <EmptyState title="No fee structures configured" description="Create fee structures to see collection breakdowns." illustration="document" />}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Invoice status</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
          <div><p className="text-2xl font-semibold">{data.invoices.total}</p><p className="text-xs text-muted-foreground">All invoices</p></div>
          <div><p className="text-2xl font-semibold">{data.invoices.pending}</p><p className="text-xs text-muted-foreground">Open</p></div>
          <div><p className="text-2xl font-semibold">{data.invoices.partial}</p><p className="text-xs text-muted-foreground">Partial</p></div>
          <div><p className="text-2xl font-semibold">{data.invoices.paid}</p><p className="text-xs text-muted-foreground">Paid</p></div>
          <div><p className="text-2xl font-semibold">{data.invoices.overdue}</p><p className="text-xs text-muted-foreground">Overdue</p></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Refund requests</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between gap-4"><div><p className="text-2xl font-semibold">{data.pendingRefunds}</p><p className="text-sm text-muted-foreground">Awaiting approval or processing</p></div><Button variant="outline" asChild><Link to="/accountant/refunds"><Award className="mr-2 h-4 w-4" />Review refunds</Link></Button></CardContent>
      </Card>
    </div>
  );
}
