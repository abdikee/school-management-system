import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ClipboardList, FileText, GraduationCap, UserPlus, Users } from "lucide-react";
import { reportsApi } from "@/services/api";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, EmptyList,
} from "@/components/dashboard/DashboardShell";
import { BarChartComponent, PieChartComponent } from "@/components/charts/Charts";

export function RegistrarDashboard() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["registrar-dashboard"],
    queryFn: () => reportsApi.getRegistrarDashboard(),
    staleTime: 60_000,
  });

  if (isLoading) return <LoadingState message="Loading registrar dashboard…" />;
  if (error || !data) return <ErrorState message="Could not load admissions and enrollment metrics." onRetry={() => void refetch()} />;

  const gradeBar = data.enrollment.byGrade.map((g) => ({ name: g.gradeLevelName, Students: g.count }));
  const admissionPie = Object.entries(data.admissions.byStatus)
    .map(([status, count]) => ({ name: (status as string).replace(/_/g, " "), value: count as number }))
    .filter((d) => d.value > 0);

  const statusVariant = (s: string): any => {
    const upper = s.toUpperCase();
    if (upper === "APPROVED" || upper === "ENROLLED") return "approved";
    if (upper === "PENDING" || upper === "UNDER_REVIEW") return "pending";
    if (upper === "REJECTED") return "rejected";
    return "info";
  };

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Registrar"
        name={data.school.name}
        subtitle={data.academicYear?.name ?? "No active academic year"}
        accentColor="from-teal-600"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        icon={<GraduationCap className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Applications" value={data.admissions.total} icon={<FileText className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Awaiting review" value={data.admissions.awaitingReview} subtitle="Need action" icon={<UserPlus className="h-5 w-5" />} color={data.admissions.awaitingReview > 0 ? "amber" : "emerald"} />
        <MetricCard title="Active enrollment" value={data.enrollment.activeStudents} icon={<GraduationCap className="h-5 w-5" />} color="sky" />
        <MetricCard title="Pending transfers/withdrawals" value={data.pendingRequests} icon={<ClipboardList className="h-5 w-5" />} color={data.pendingRequests > 0 ? "rose" : "emerald"} />
      </div>

      {/* Quick actions */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Admissions", href: "/registrar/admissions", icon: UserPlus, color: "bg-teal-50 text-teal-700" },
          { label: "Students", href: "/registrar/students", icon: GraduationCap, color: "bg-sky-50 text-sky-700" },
          { label: "Enrollment", href: "/registrar/enrollment", icon: Users, color: "bg-indigo-50 text-indigo-700" },
          { label: "Guardians", href: "/registrar/guardians", icon: FileText, color: "bg-violet-50 text-violet-700" },
        ].map(({ label, href, icon: Icon, color }) => (
          <Link key={href} to={href} className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">{label}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Enrollment by grade bar */}
        <SectionCard title="Enrollment by grade" description={`${data.enrollment.activeStudents} active students`} className="xl:col-span-3">
          {gradeBar.length === 0 ? (
            <EmptyList message="No active enrollment data." />
          ) : (
            <BarChartComponent data={gradeBar} xKey="name" yKeys={["Students"]} height={Math.max(200, gradeBar.length * 48)} showLegend={false} colors={["#0d9488"]} />
          )}
        </SectionCard>

        {/* Admissions pie */}
        <SectionCard title="Application status" description={`${data.admissions.total} applications`} className="xl:col-span-2">
          {admissionPie.length === 0 ? (
            <EmptyList message="No admissions yet." />
          ) : (
            <PieChartComponent data={admissionPie} height={220} innerRadius={50} outerRadius={90} />
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent admissions */}
        <SectionCard title="Recent applications" action={<Link to="/registrar/admissions" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">View all</Link>}>
          {data.admissions.recent.length === 0 ? (
            <EmptyList message="No recent admission applications." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.admissions.recent.map((app) => (
                <li key={app.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{app.firstName} {app.lastName}</p>
                    <p className="text-xs text-slate-500">{app.applicationNo} · {app.gradeLevel.name}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={statusVariant(app.status)} label={app.status.replace(/_/g, " ")} />
                    <time className="mt-1 block text-xs text-slate-400" dateTime={app.createdAt}>{new Date(app.createdAt).toLocaleDateString()}</time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recently enrolled */}
        <SectionCard title="Recently enrolled" action={<Link to="/registrar/enrollment" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">View all</Link>}>
          {data.enrollment.recent.length === 0 ? (
            <EmptyList message="No recent enrollments." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.enrollment.recent.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-100 text-teal-700 text-xs font-bold dark:bg-teal-900/30 dark:text-teal-300">
                      {s.user.firstName[0]}{s.user.lastName[0]}
                    </div>
                    <div>
                      <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{s.user.firstName} {s.user.lastName}</p>
                      <p className="text-xs text-slate-500">{s.studentId} · {s.gradeLevel?.name ?? "No grade"} · {s.class?.name ?? "No class"}</p>
                    </div>
                  </div>
                  <time className="shrink-0 text-xs text-slate-400" dateTime={s.enrollmentDate}>{new Date(s.enrollmentDate).toLocaleDateString()}</time>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Transfers */}
        <SectionCard title="Transfer requests" action={<Link to="/registrar/transfers" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">Manage</Link>}>
          {data.transfers.length === 0 ? (
            <EmptyList message="No pending transfer requests." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.transfers.map((req) => (
                <li key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{req.student.user.firstName} {req.student.user.lastName}</p>
                    <p className="text-xs text-slate-500">{req.fromClass.name} → {req.toClass.name}</p>
                  </div>
                  <StatusBadge status={statusVariant(req.status)} label={req.status.replace(/_/g, " ")} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Withdrawals */}
        <SectionCard title="Withdrawal requests" action={<Link to="/registrar/transfers" className="text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">Manage</Link>}>
          {data.withdrawals.length === 0 ? (
            <EmptyList message="No pending withdrawal requests." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.withdrawals.map((req) => (
                <li key={req.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{req.student.user.firstName} {req.student.user.lastName}</p>
                    <p className="text-xs text-slate-500">{req.student.studentId} · Effective {new Date(req.effectiveDate).toLocaleDateString()}</p>
                  </div>
                  <StatusBadge status={statusVariant(req.status)} label={req.status.replace(/_/g, " ")} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
