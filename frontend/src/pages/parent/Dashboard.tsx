import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Calendar, DollarSign, FileText, RefreshCw, Users } from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, StatRow,
} from "@/components/dashboard/DashboardShell";

export function ParentDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["parent-dashboard"],
    queryFn: () => reportsApi.getParentDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading family dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load your verified children." onRetry={() => void refetch()} />;

  const children = data.children ?? [];
  const avgAttendance = children.length
    ? Math.round(children.reduce((s, c) => s + c.attendance.rate, 0) / children.length)
    : null;
  const childrenWithResults = children.filter((c) => c.results.annual || c.results.semesters.length > 0);
  const avgResult = childrenWithResults.length
    ? Math.round(childrenWithResults.reduce((s, c) => s + (c.grades?.overall ?? 0), 0) / childrenWithResults.length)
    : null;
  const totalInvoices = children.reduce((s, c) => s + (c.fees?.pendingInvoices ?? 0), 0);
  const outstanding = children.reduce((s, c) => s + (c.fees?.outstandingAmount ?? 0), 0);
  const currency = children.find((c) => c.fees?.currency)?.fees?.currency ?? "ETB";
  const fmt = (n: number) => `${currency} ${n.toLocaleString()}`;

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Welcome"
        name="Family Overview"
        subtitle="Attendance, results, and fees for your verified children"
        accentColor="from-violet-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<Users className="h-6 w-6 text-white" />}
      />

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Verified children" value={children.length} subtitle="Linked to your account" icon={<Users className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Average attendance" value={avgAttendance === null ? "—" : `${avgAttendance}%`} subtitle="Across all children" icon={<Calendar className="h-5 w-5" />} color="sky" />
        <MetricCard title="Average result" value={avgResult === null ? "—" : `${avgResult}%`} subtitle="Published results only" icon={<Award className="h-5 w-5" />} color="violet" />
        <MetricCard title="Outstanding fees" value={fmt(outstanding)} subtitle={`${totalInvoices} pending invoices`} icon={<DollarSign className="h-5 w-5" />} color={outstanding > 0 ? "amber" : "emerald"} />
      </div>

      {/* Per-child cards */}
      {children.length === 0 ? (
        <SectionCard title="Children">
          <EmptyList message="No verified children linked. Children appear after the school verifies the relationship." />
        </SectionCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {children.map((child) => (
            <div
              key={child.student.id}
              className="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-slate-900"
            >
              {/* Child header */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-100 text-violet-700 font-bold text-lg dark:bg-violet-900/30 dark:text-violet-300">
                    {child.student.firstName[0]}{child.student.lastName[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-50">
                      {child.student.firstName} {child.student.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {child.student.studentId} · {child.student.gradeLevel?.name ?? "No grade"} · {child.student.class?.name ?? "No class"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    to={`/parent/children?studentId=${encodeURIComponent(child.student.id)}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Details
                  </Link>
                  <Link
                    to={`/parent/report-cards?studentId=${encodeURIComponent(child.student.id)}`}
                    className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700"
                  >
                    Reports
                  </Link>
                </div>
              </div>

              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-px border-b border-slate-100 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
                {[
                  { label: "Attendance", value: `${child.attendance.rate}%`, color: "text-emerald-700" },
                  { label: "Result", value: child.grades?.overall != null ? `${child.grades.overall}%` : "—", color: "text-violet-700" },
                  { label: "Invoices", value: child.fees?.pendingInvoices ?? 0, color: child.fees?.pendingInvoices ? "text-amber-700" : "text-slate-700" },
                ].map((item) => (
                  <div key={item.label} className="bg-white px-4 py-3 text-center dark:bg-slate-900">
                    <p className={`text-xl font-bold ${item.color} dark:opacity-90`}>{item.value}</p>
                    <p className="text-xs text-slate-400">{item.label}</p>
                  </div>
                ))}
              </div>

              <div className="p-5 space-y-5">
                {/* Attendance progress */}
                <ProgressBar value={child.attendance.rate} color="emerald" label="Attendance" />

                {/* Outstanding balance */}
                {(child.fees?.outstandingAmount ?? 0) > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/20">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-amber-900 dark:text-amber-200">Outstanding balance</span>
                      <span className="font-bold text-amber-900 dark:text-amber-200">{fmt(child.fees?.outstandingAmount ?? 0)}</span>
                    </div>
                    <Link to="/parent/fees" className="mt-1 block text-xs text-amber-700 hover:underline dark:text-amber-400">View invoices →</Link>
                  </div>
                )}

                {/* Report cards */}
                {child.reportCards.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Published report cards</p>
                    <ul className="space-y-1">
                      {child.reportCards.slice(0, 2).map((rc) => (
                        <li key={rc.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                          <span className="text-slate-700 dark:text-slate-200">{rc.term.replaceAll("_", " ")} · {rc.academicYear.name}</span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Published</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Upcoming exams */}
                {child.examSchedules.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Upcoming exams</p>
                    <ul className="space-y-1">
                      {child.examSchedules.slice(0, 2).map((exam) => (
                        <li key={exam.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                          <span className="text-slate-700 dark:text-slate-200">{exam.examination.name} · {exam.subject.name}</span>
                          <time className="text-xs text-slate-400" dateTime={exam.date}>{new Date(exam.date).toLocaleDateString()}</time>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Assignments */}
                {child.assignments.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Assignments due</p>
                    <ul className="space-y-1">
                      {child.assignments.slice(0, 2).map((a) => (
                        <li key={a.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                          <span className="truncate text-slate-700 dark:text-slate-200">{a.title} · {a.classSubject.subject.name}</span>
                          <time className="shrink-0 text-xs text-slate-400" dateTime={a.dueAt}>{new Date(a.dueAt).toLocaleDateString()}</time>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Recent payments */}
                {child.recentPayments?.length ? (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent payments</p>
                    <ul className="space-y-1">
                      {child.recentPayments.slice(0, 2).map((p) => (
                        <li key={p.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                          <div className="text-sm text-slate-700 dark:text-slate-200">
                            {p.invoice?.feeStructure?.name ?? "Payment"}
                            <span className="ml-1 text-xs text-slate-400">· {p.method.replaceAll("_", " ")}</span>
                          </div>
                          <span className="font-semibold text-sm text-emerald-700 dark:text-emerald-400">{fmt(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Announcements */}
      <SectionCard title="School announcements">
        {data.announcements?.length ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.announcements.map((ann) => (
              <li key={ann.id} className="py-3">
                <p className="font-semibold text-slate-800 dark:text-slate-200">{ann.title}</p>
                <p className="mt-1 text-sm text-slate-500">{ann.body}</p>
              </li>
            ))}
          </ul>
        ) : <EmptyList message="No announcements at this time." />}
      </SectionCard>

      {data.unreadNotifications > 0 && (
        <p className="text-sm text-slate-500">
          {data.unreadNotifications} unread notification{data.unreadNotifications !== 1 ? "s" : ""}.{" "}
          <Link to="/parent/communication" className="font-medium text-violet-600 hover:underline dark:text-violet-400">Open inbox</Link>
        </p>
      )}
    </div>
  );
}
