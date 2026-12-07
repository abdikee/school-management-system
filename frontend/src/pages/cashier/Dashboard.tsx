import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CreditCard, DollarSign, Receipt, Search, TrendingUp } from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent } from "@/components/charts/Charts";

export function CashierDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["cashier-dashboard"],
    queryFn: () => reportsApi.getFinanceDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading cashier dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load collection metrics." onRetry={() => void refetch()} />;

  const currency = data.currency ?? "ETB";
  const fmt = (n: number) => `${currency} ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  const feeBar = data.byFeeStructure
    .filter((f) => (f.total ?? (f.collected + f.pending)) > 0)
    .slice(0, 8)
    .map((f) => ({
      name: f.feeStructure?.name ?? "Other",
      Collected: f.collected ?? 0,
      Outstanding: f.pending ?? 0,
    }));

  const paidPct = data.invoices.total > 0 ? Math.round((data.invoices.paid / data.invoices.total) * 100) : 0;

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Cashier Station"
        name="Daily Collections"
        subtitle={`Today: ${fmt(data.todayCollectedAmount)}`}
        accentColor="from-green-700"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<DollarSign className="h-6 w-6 text-white" />}
        action={
          <Link
            to="/cashier/payments"
            className="flex items-center gap-1.5 rounded-lg bg-white/90 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-white"
          >
            + Record payment
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard title="Collected today" value={fmt(data.todayCollectedAmount)} icon={<DollarSign className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Collected this month" value={fmt(data.monthCollectedAmount)} icon={<TrendingUp className="h-5 w-5" />} color="sky" />
        <MetricCard title="All-time collected" value={fmt(data.collectedAmount)} icon={<Receipt className="h-5 w-5" />} color="violet" />
        <MetricCard title="Outstanding" value={fmt(data.pendingAmount)} icon={<Receipt className="h-5 w-5" />} color="amber" />
        <MetricCard title="Overdue" value={fmt(data.overdueAmount)} icon={<CreditCard className="h-5 w-5" />} color="rose" />
      </div>

      {/* Invoice status */}
      <SectionCard title="Invoice status" description={`${data.invoices.total} total invoices · ${paidPct}% fully paid`}>
        <ProgressBar value={paidPct} color="emerald" label={`${data.invoices.paid} paid of ${data.invoices.total}`} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          {[
            { label: "Open", value: data.invoices.pending, color: "text-sky-700" },
            { label: "Partial", value: data.invoices.partial, color: "text-amber-700" },
            { label: "Paid", value: data.invoices.paid, color: "text-emerald-700" },
            { label: "Overdue", value: data.invoices.overdue, color: "text-rose-700" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 py-3 text-center dark:bg-slate-800/60">
              <p className={`text-2xl font-bold ${item.color} dark:opacity-90`}>{item.value.toLocaleString()}</p>
              <p className="text-xs text-slate-500">{item.label}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Quick actions */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Record payment", href: "/cashier/payments", icon: DollarSign, color: "bg-green-600 text-white" },
          { label: "Issue receipt", href: "/cashier/receipts", icon: Receipt, color: "bg-sky-50 text-sky-700" },
          { label: "Invoice lookup", href: "/cashier/lookup", icon: Search, color: "bg-violet-50 text-violet-700" },
          { label: "Daily report", href: "/cashier/daily-report", icon: TrendingUp, color: "bg-amber-50 text-amber-700" },
        ].map(({ label, href, icon: Icon, color }) => (
          <Link key={href} to={href} className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
            <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">{label}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Fee type chart */}
        <SectionCard title="Collection by fee type">
          {feeBar.length === 0 ? (
            <EmptyList message="No fee data available." />
          ) : (
            <BarChartComponent data={feeBar} xKey="name" yKeys={["Collected", "Outstanding"]} height={Math.max(200, feeBar.length * 52)} colors={["#16a34a", "#f59e0b"]} />
          )}
        </SectionCard>

        {/* Invoice alerts */}
        <SectionCard title="Outstanding alerts">
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 dark:border-rose-800 dark:bg-rose-900/20">
              <span className="text-sm font-medium text-rose-900 dark:text-rose-200">Overdue invoices</span>
              <span className="text-2xl font-bold text-rose-900 dark:text-rose-200">{data.invoices.overdue}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 dark:border-rose-800 dark:bg-rose-900/20">
              <span className="text-sm font-medium text-rose-900 dark:text-rose-200">Overdue amount</span>
              <span className="text-lg font-bold text-rose-900 dark:text-rose-200">{fmt(data.overdueAmount)}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 dark:border-amber-800 dark:bg-amber-900/20">
              <span className="text-sm font-medium text-amber-900 dark:text-amber-200">Pending refunds</span>
              <div className="flex items-center gap-3">
                <span className="text-2xl font-bold text-amber-900 dark:text-amber-200">{data.pendingRefunds}</span>
                <Link to="/cashier/lookup" className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700">Lookup</Link>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Recent payments */}
        <SectionCard title="Recent payments" action={<Link to="/cashier/payments" className="text-sm font-medium text-green-700 hover:underline dark:text-green-400">View all</Link>}>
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
                    <p className="text-xs text-slate-500">{p.invoice?.feeStructure?.name ?? "Payment"} · {(p.method ?? p.paymentMethod).replace(/_/g, " ")}</p>
                    <time className="text-xs text-slate-400" dateTime={p.paidAt}>{new Date(p.paidAt).toLocaleString()}</time>
                  </div>
                  <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400">{fmt(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recent receipts */}
        <SectionCard title="Recent receipts" action={<Link to="/cashier/receipts" className="text-sm font-medium text-green-700 hover:underline dark:text-green-400">View all</Link>}>
          {data.recentReceipts.length === 0 ? (
            <EmptyList message="No receipts issued yet." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentReceipts.slice(0, 6).map((r: any) => (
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
    </div>
  );
}
