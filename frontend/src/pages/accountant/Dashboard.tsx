import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, CreditCard, DollarSign, FileText, Receipt, TrendingUp } from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, StatRow, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent, AreaChartComponent } from "@/components/charts/Charts";

export function AccountantDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["accountant-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading finance dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load financial metrics." onRetry={() => void refetch()} />;

  const currency = data.currency ?? "ETB";
  const fmt = (n: number) => `${currency} ${n.toLocaleString()}`;
  const collectionPct = data.totalRevenue > 0 ? Math.round((data.collectedAmount / data.totalRevenue) * 100) : 0;

  const monthlyData = (data.monthlyRevenue ?? []).slice(-6).map((m: any) => ({
    name: new Date(`${m.month}-01T00:00:00`).toLocaleDateString(undefined, { month: "short" }),
    Collected: m.amount,
  }));

  const feeBar = data.byFeeStructure
    .filter((f) => (f.total ?? (f.collected + f.pending)) > 0)
    .slice(0, 8)
    .map((f) => ({
      name: f.feeStructure?.name ?? "Other",
      Collected: f.collected ?? 0,
      Outstanding: f.pending ?? 0,
    }));

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Finance Office"
        name="Accountant Dashboard"
        subtitle="Collections, balances, refunds and receipts"
        accentColor="from-amber-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<DollarSign className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Collected today" value={fmt(data.todayCollectedAmount)} icon={<DollarSign className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Collected this month" value={fmt(data.monthCollectedAmount)} icon={<TrendingUp className="h-5 w-5" />} color="sky" />
        <MetricCard title="Outstanding" value={fmt(data.pendingAmount)} icon={<CreditCard className="h-5 w-5" />} color="amber" />
        <MetricCard title="Overdue" value={fmt(data.overdueAmount)} icon={<Receipt className="h-5 w-5" />} color="rose" />
      </div>

      {/* Collection rate */}
      <SectionCard title="Collection rate" description={`${fmt(data.collectedAmount)} collected of ${fmt(data.totalRevenue)} total billed`}>
        <ProgressBar value={collectionPct} color="emerald" label={`${collectionPct}% collected`} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          {[
            { label: "Total", value: data.invoices.total, color: "text-slate-700" },
            { label: "Open", value: data.invoices.pending, color: "text-sky-700" },
            { label: "Partial", value: data.invoices.partial, color: "text-amber-700" },
            { label: "Paid", value: data.invoices.paid, color: "text-emerald-700" },
            { label: "Overdue", value: data.invoices.overdue, color: "text-rose-700" },
          ].map((item) => (
            <div key={item.label} className="text-center rounded-xl bg-slate-50 py-3 dark:bg-slate-800/60">
              <p className={`text-xl font-bold ${item.color} dark:opacity-90`}>{item.value}</p>
              <p className="text-xs text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Monthly collections area chart */}
        <SectionCard title="Monthly collections" description="Last 6 months">
          {monthlyData.length === 0 ? (
            <EmptyList message="No collection history yet." />
          ) : (
            <AreaChartComponent data={monthlyData} xKey="name" yKeys={["Collected"]} height={220} showLegend={false} colors={["#f59e0b"]} />
          )}
        </SectionCard>

        {/* Fee structure breakdown */}
        <SectionCard title="Collected vs outstanding by fee type">
          {feeBar.length === 0 ? (
            <EmptyList message="No fee structure data." />
          ) : (
            <BarChartComponent data={feeBar} xKey="name" yKeys={["Collected", "Outstanding"]} height={Math.max(200, feeBar.length * 52)} colors={["#16a34a", "#f59e0b"]} />
          )}
        </SectionCard>

        {/* Recent payments */}
        <SectionCard title="Recent payments" action={<Link to="/accountant/invoices" className="text-sm font-medium text-amber-600 hover:underline dark:text-amber-400">View all</Link>}>
          {data.recentPayments.length === 0 ? (
            <EmptyList message="No payments recorded yet." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentPayments.slice(0, 6).map((p: any) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {p.invoice?.student?.user ? `${p.invoice.student.user.firstName} ${p.invoice.student.user.lastName}` : "Student"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.invoice?.feeStructure?.name ?? "Payment"} · {p.method.replace(/_/g, " ")}
                    </p>
                    <time className="text-xs text-slate-400" dateTime={p.paidAt}>{new Date(p.paidAt).toLocaleString()}</time>
                  </div>
                  <span className="font-semibold text-sm text-emerald-700 dark:text-emerald-400">{fmt(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Refunds & receipts */}
        <SectionCard title="Recent receipts & refunds">
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-800 dark:bg-rose-900/20">
            <span className="text-sm font-medium text-rose-900 dark:text-rose-200">Pending refunds</span>
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold text-rose-900 dark:text-rose-200">{data.pendingRefunds}</span>
              <Link to="/accountant/refunds" className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-700">Review</Link>
            </div>
          </div>
          {data.recentReceipts.length === 0 ? (
            <EmptyList message="No receipts issued yet." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentReceipts.slice(0, 5).map((r: any) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{r.receiptNumber}</p>
                    <p className="text-xs text-slate-500">{r.student.user.firstName} {r.student.user.lastName} · {r.status}</p>
                    <time className="text-xs text-slate-400" dateTime={r.receivedAt}>{new Date(r.receivedAt).toLocaleString()}</time>
                  </div>
                  <span className="font-semibold text-sm text-slate-700 dark:text-slate-200">{fmt(r.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">Quick actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Fee structures", href: "/accountant/fee-structures", icon: DollarSign, color: "bg-amber-50 text-amber-700" },
            { label: "Invoices", href: "/accountant/invoices", icon: FileText, color: "bg-sky-50 text-sky-700" },
            { label: "Refunds", href: "/accountant/refunds", icon: Receipt, color: "bg-rose-50 text-rose-700" },
            { label: "Reports", href: "/accountant/reports", icon: TrendingUp, color: "bg-emerald-50 text-emerald-700" },
          ].map(({ label, href, icon: Icon, color }) => (
            <Link key={href} to={href} className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
              <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
