import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, Calendar, FileText, HeartPulse } from "lucide-react";
import { LoadingState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
function fetchWithAuth<T>(path: string): Promise<T> {
  const raw = localStorage.getItem("auth-storage") ?? sessionStorage.getItem("auth-storage") ?? "{}";
  let token: string | undefined;
  try { token = (JSON.parse(raw) as any)?.state?.accessToken; } catch { /* ignore */ }
  return fetch(`${API_BASE}${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    credentials: "include",
  }).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(r.statusText))));
}
const counselingApi = {
  getCases: (p?: { status?: string; take?: number }) => fetchWithAuth<any>(`/counseling/cases?${new URLSearchParams({ skip: "0", take: String(p?.take ?? 20), ...(p?.status ? { status: p.status } : {}) })}`),
  getInterventions: () => fetchWithAuth<any>(`/counseling/interventions?skip=0&take=20`),
  getReferrals: (p?: { status?: string }) => fetchWithAuth<any>(`/counseling/referrals?${new URLSearchParams({ skip: "0", take: "10", ...(p?.status ? { status: p.status } : {}) })}`),
  getFollowUps: (p?: { status?: string }) => fetchWithAuth<any>(`/counseling/follow-ups?${new URLSearchParams({ skip: "0", take: "10", ...(p?.status ? { status: p.status } : {}) })}`),
};

function caseVariant(s: string): "active" | "inactive" | "pending" | "error" | "warning" {
  const u = (s ?? "").toUpperCase();
  if (u === "OPEN" || u === "ACTIVE") return "active";
  if (u === "CLOSED" || u === "RESOLVED") return "inactive";
  if (u === "ESCALATED") return "error";
  if (u === "ON_HOLD") return "warning";
  return "pending";
}

export function CounselorDashboard() {
  const cases = useQuery({ queryKey: ["counselor-cases"], queryFn: () => counselingApi.getCases({ take: 20 }), staleTime: 60_000, retry: false });
  const openCases = useQuery({ queryKey: ["counselor-cases-open"], queryFn: () => counselingApi.getCases({ status: "OPEN", take: 50 }), staleTime: 60_000, retry: false });
  const interventions = useQuery({ queryKey: ["counselor-interventions"], queryFn: () => counselingApi.getInterventions(), staleTime: 60_000, retry: false });
  const pendingReferrals = useQuery({ queryKey: ["counselor-referrals-pending"], queryFn: () => counselingApi.getReferrals({ status: "PENDING" }), staleTime: 60_000, retry: false });
  const dueFollowUps = useQuery({ queryKey: ["counselor-followups-due"], queryFn: () => counselingApi.getFollowUps({ status: "DUE" }), staleTime: 60_000, retry: false });

  const caseList: any[] = (cases.data as any)?.data ?? (Array.isArray(cases.data) ? cases.data : []);
  const totalOpen = (openCases.data as any)?.meta?.total ?? (openCases.data as any)?.data?.length ?? 0;
  const totalInterventions = (interventions.data as any)?.meta?.total ?? ((interventions.data as any)?.data?.length ?? 0);
  const referralList: any[] = (pendingReferrals.data as any)?.data ?? (Array.isArray(pendingReferrals.data) ? pendingReferrals.data : []);
  const totalReferrals = (pendingReferrals.data as any)?.meta?.total ?? referralList.length;
  const followUpList: any[] = (dueFollowUps.data as any)?.data ?? (Array.isArray(dueFollowUps.data) ? dueFollowUps.data : []);
  const totalFollowUps = (dueFollowUps.data as any)?.meta?.total ?? followUpList.length;
  const interventionList: any[] = (interventions.data as any)?.data ?? (Array.isArray(interventions.data) ? interventions.data : []);

  // Case status distribution for pie
  const statusDist = caseList.reduce<Record<string, number>>((acc, c) => {
    const s = c.status ?? "OPEN";
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});
  const statusPie = Object.entries(statusDist).map(([name, value]) => ({ name: name.replace(/_/g, " "), value })).filter((d) => d.value > 0);

  const noBackend = cases.error && interventions.error;

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Guidance Counselor"
        name="Counseling Dashboard"
        subtitle="Cases, interventions, referrals, and follow-up sessions"
        accentColor="from-pink-700"
        onRefresh={() => { void cases.refetch(); void openCases.refetch(); void interventions.refetch(); void pendingReferrals.refetch(); void dueFollowUps.refetch(); }}
        isRefreshing={cases.isFetching}
        icon={<HeartPulse className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Active cases" value={cases.error ? "—" : totalOpen} icon={<FileText className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Interventions" value={interventions.error ? "—" : totalInterventions} icon={<HeartPulse className="h-5 w-5" />} color="sky" />
        <MetricCard title="Pending referrals" value={pendingReferrals.error ? "—" : totalReferrals} icon={<AlertTriangle className="h-5 w-5" />} color={totalReferrals > 0 ? "amber" : "emerald"} />
        <MetricCard title="Follow-ups due" value={dueFollowUps.error ? "—" : totalFollowUps} icon={<Calendar className="h-5 w-5" />} color={totalFollowUps > 0 ? "violet" : "emerald"} />
      </div>

      {noBackend ? (
        <SectionCard title="Counseling module">
          <div className="py-8 text-center">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-full bg-pink-100 dark:bg-pink-900/30">
              <HeartPulse className="h-7 w-7 text-pink-600 dark:text-pink-400" />
            </div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">Counseling module not configured</p>
            <p className="mt-1 text-sm text-slate-500">Case data will appear here once the backend module is set up.</p>
          </div>
        </SectionCard>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-5">
            {/* Status pie */}
            <SectionCard title="Case status distribution" className="xl:col-span-2">
              {statusPie.length === 0 ? <EmptyList message="No cases yet." /> : (
                <PieChartComponent data={statusPie} height={220} innerRadius={50} outerRadius={90} colors={["#16a34a", "#6b7280", "#ef4444", "#f59e0b"]} />
              )}
            </SectionCard>

            {/* Open cases */}
            <SectionCard title="Open cases" action={<Link to="/counselor/cases" className="text-sm font-medium text-pink-600 hover:underline dark:text-pink-400">All cases</Link>} className="xl:col-span-3">
              {cases.isLoading ? <LoadingState size="sm" /> : caseList.length === 0 ? (
                <EmptyList message="No cases yet." />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {caseList.slice(0, 6).map((c: any) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                          {c.student?.user?.firstName ?? c.studentName ?? "Student"} {c.student?.user?.lastName ?? ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.caseType?.replace(/_/g, " ") ?? "Case"}
                          {c.openedAt || c.createdAt ? ` · ${new Date(c.openedAt ?? c.createdAt).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={caseVariant(c.status)} label={(c.status ?? "Open").replace(/_/g, " ")} />
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            {/* Pending referrals */}
            <SectionCard title="Pending referrals" action={<Link to="/counselor/referrals" className="text-sm font-medium text-pink-600 hover:underline dark:text-pink-400">View all</Link>}>
              {referralList.length === 0 ? <EmptyList message="No pending referrals." /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {referralList.slice(0, 6).map((r: any) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                          {r.student?.user?.firstName ?? "Student"} {r.student?.user?.lastName ?? ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          By {r.referredBy?.user?.firstName ?? r.referredByName ?? "Staff"}{r.reason ? ` · ${r.reason}` : ""}
                        </p>
                      </div>
                      <StatusBadge status="pending" label="Pending" />
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            {/* Follow-ups due */}
            <SectionCard title="Follow-ups due" action={<Link to="/counselor/followups" className="text-sm font-medium text-pink-600 hover:underline dark:text-pink-400">Schedule</Link>}>
              {followUpList.length === 0 ? <EmptyList message="No follow-ups due." /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {followUpList.slice(0, 6).map((f: any) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                          {f.student?.user?.firstName ?? "Student"} {f.student?.user?.lastName ?? ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {f.type?.replace(/_/g, " ") ?? "Follow-up"}
                          {f.scheduledDate ? ` · ${new Date(f.scheduledDate).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={new Date(f.scheduledDate) < new Date() ? "error" : "pending"} label={new Date(f.scheduledDate) < new Date() ? "Overdue" : "Due"} />
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            {/* Recent interventions */}
            <SectionCard title="Recent interventions" action={<Link to="/counselor/interventions" className="text-sm font-medium text-pink-600 hover:underline dark:text-pink-400">All</Link>}>
              {interventionList.length === 0 ? <EmptyList message="No interventions recorded." /> : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {interventionList.slice(0, 6).map((i: any) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                          {i.student?.user?.firstName ?? "Student"} {i.student?.user?.lastName ?? ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {i.type?.replace(/_/g, " ") ?? "Intervention"}
                          {i.conductedAt || i.createdAt ? ` · ${new Date(i.conductedAt ?? i.createdAt).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={i.outcome === "SUCCESSFUL" ? "active" : "info"} label={i.outcome?.replace(/_/g, " ") ?? "Recorded"} />
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>
        </>
      )}

      <QuickActionGrid
        actions={[
          { label: "Cases", description: "Manage active cases", href: "/counselor/cases", icon: <FileText className="h-5 w-5" />, color: "emerald" },
          { label: "Interventions", description: "Track interventions", href: "/counselor/interventions", icon: <HeartPulse className="h-5 w-5" />, color: "sky" },
          { label: "Referrals", description: "Review referrals", href: "/counselor/referrals", icon: <AlertTriangle className="h-5 w-5" />, color: "amber" },
          { label: "Follow-ups", description: "Schedule sessions", href: "/counselor/followups", icon: <Calendar className="h-5 w-5" />, color: "violet" },
        ]}
      />
    </div>
  );
}
