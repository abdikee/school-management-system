import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AlertTriangle, Book, Calendar, DollarSign, FileText, UserCheck } from "lucide-react";
import { LoadingState, StatusBadge } from "@/components/feedback/Feedback";
import {
  DashboardHero, MetricCard, SectionCard, ProgressBar, EmptyList, QuickActionGrid,
} from "@/components/dashboard/DashboardShell";
import { PieChartComponent } from "@/components/charts/Charts";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
function fetchLib<T>(path: string): Promise<T> {
  const raw = localStorage.getItem("auth-storage") ?? sessionStorage.getItem("auth-storage") ?? "{}";
  let token: string | undefined;
  try { token = (JSON.parse(raw) as any)?.state?.accessToken; } catch { /* ignore */ }
  return fetch(`${API_BASE}${path}`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    credentials: "include",
  }).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(r.statusText))));
}
const libraryApi = {
  getBooks: (take = 100) => fetchLib<any>(`/library/books?skip=0&take=${take}`),
  getLoans: (status?: string) => fetchLib<any>(`/library/loans?skip=0&take=20${status ? `&status=${status}` : ""}`),
  getOverdue: () => fetchLib<any>(`/library/overdue?skip=0&take=20`),
  getFines: (status?: string) => fetchLib<any>(`/library/fines?skip=0&take=20${status ? `&status=${status}` : ""}`),
};

export function LibrarianDashboard() {
  const books = useQuery({ queryKey: ["librarian-books"], queryFn: () => libraryApi.getBooks(), staleTime: 120_000, retry: false });
  const activeLoans = useQuery({ queryKey: ["librarian-active-loans"], queryFn: () => libraryApi.getLoans("ACTIVE"), staleTime: 60_000, retry: false });
  const overdueItems = useQuery({ queryKey: ["librarian-overdue"], queryFn: () => libraryApi.getOverdue(), staleTime: 60_000, retry: false });
  const pendingFines = useQuery({ queryKey: ["librarian-fines"], queryFn: () => libraryApi.getFines("PENDING"), staleTime: 60_000, retry: false });

  const bookList: any[] = (books.data as any)?.data ?? (Array.isArray(books.data) ? books.data : []);
  const totalBooks = (books.data as any)?.meta?.total ?? (books.data as any)?.total ?? bookList.length;
  const totalCopies = bookList.reduce((s: number, b: any) => s + (b.copiesTotal ?? b._count?.copies ?? 0), 0);
  const availableCopies = bookList.reduce((s: number, b: any) => s + (b.available ?? b.availableCopies ?? 0), 0);
  const loanList: any[] = (activeLoans.data as any)?.data ?? (Array.isArray(activeLoans.data) ? activeLoans.data : []);
  const totalLoans = (activeLoans.data as any)?.meta?.total ?? (activeLoans.data as any)?.total ?? loanList.length;
  const overdueList: any[] = (overdueItems.data as any)?.data ?? (Array.isArray(overdueItems.data) ? overdueItems.data : []);
  const totalOverdue = (overdueItems.data as any)?.meta?.total ?? (overdueItems.data as any)?.total ?? overdueList.length;
  const fineList: any[] = (pendingFines.data as any)?.data ?? (Array.isArray(pendingFines.data) ? pendingFines.data : []);
  const totalFineAmount = fineList.reduce((s: number, f: any) => s + (f.amount ?? 0), 0);
  const currency = fineList[0]?.currency ?? "ETB";

  const availabilityPct = totalCopies > 0 ? Math.round((availableCopies / totalCopies) * 100) : 0;
  const collectionPie = totalCopies > 0 ? [
    { name: "Available", value: availableCopies },
    { name: "On loan", value: totalCopies - availableCopies },
  ] : [];

  return (
    <div className="space-y-6 pb-8">
      <DashboardHero
        greeting="Library"
        name="Librarian Dashboard"
        subtitle="Books, loans, overdue items, and fines"
        accentColor="from-lime-700"
        onRefresh={() => { void books.refetch(); void activeLoans.refetch(); void overdueItems.refetch(); void pendingFines.refetch(); }}
        isRefreshing={books.isFetching || activeLoans.isFetching}
        icon={<Book className="h-6 w-6 text-white" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Books in catalog" value={books.error ? "—" : totalBooks} subtitle={`${totalCopies} total copies`} icon={<Book className="h-5 w-5" />} color="emerald" />
        <MetricCard title="Active loans" value={activeLoans.error ? "—" : totalLoans} icon={<UserCheck className="h-5 w-5" />} color="sky" />
        <MetricCard title="Overdue items" value={overdueItems.error ? "—" : totalOverdue} icon={<AlertTriangle className="h-5 w-5" />} color={totalOverdue > 0 ? "rose" : "emerald"} />
        <MetricCard title="Pending fines" value={pendingFines.error ? "—" : `${currency} ${totalFineAmount.toLocaleString()}`} icon={<DollarSign className="h-5 w-5" />} color={totalFineAmount > 0 ? "amber" : "emerald"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Collection pie */}
        <SectionCard title="Collection availability" className="xl:col-span-2">
          {collectionPie.length === 0 ? (
            <EmptyList message="No collection data yet." />
          ) : (
            <>
              <PieChartComponent data={collectionPie} height={180} innerRadius={45} outerRadius={80} colors={["#16a34a", "#f59e0b"]} />
              <ProgressBar value={availabilityPct} color="emerald" label={`${availabilityPct}% available`} className="mt-3" />
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="text-center"><p className="text-lg font-bold text-emerald-700">{availableCopies}</p><p className="text-xs text-slate-500">Available</p></div>
                <div className="text-center"><p className="text-lg font-bold text-amber-700">{totalCopies - availableCopies}</p><p className="text-xs text-slate-500">On loan</p></div>
              </div>
            </>
          )}
        </SectionCard>

        {/* Active loans */}
        <SectionCard title="Active loans" action={<Link to="/librarian/loans" className="text-sm font-medium text-lime-700 hover:underline dark:text-lime-400">View all</Link>} className="xl:col-span-3">
          {activeLoans.isLoading ? <LoadingState size="sm" /> : loanList.length === 0 ? (
            <EmptyList message="No active loans." />
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {loanList.slice(0, 7).map((loan: any) => (
                <li key={loan.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{loan.copy?.book?.title ?? loan.book?.title ?? "Book"}</p>
                    <p className="text-xs text-slate-500">
                      {loan.student?.user?.firstName ?? loan.user?.firstName ?? "Borrower"} {loan.student?.user?.lastName ?? loan.user?.lastName ?? ""}
                      {loan.dueDate ? ` · Due ${new Date(loan.dueDate).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={loan.isOverdue ? "error" : "active"} label={loan.isOverdue ? "Overdue" : "Active"} />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Overdue */}
        <SectionCard title="Overdue items" action={<Link to="/librarian/overdue" className="text-sm font-medium text-lime-700 hover:underline dark:text-lime-400">View all</Link>}>
          {overdueItems.isLoading ? <LoadingState size="sm" /> : overdueList.length === 0 ? (
            <EmptyList message="No overdue items." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {overdueList.slice(0, 6).map((item: any) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">{item.copy?.book?.title ?? item.book?.title ?? "Book"}</p>
                    <p className="text-xs text-slate-500">
                      {item.student?.user?.firstName ?? item.user?.firstName ?? "Borrower"} {item.student?.user?.lastName ?? item.user?.lastName ?? ""}
                      {item.dueDate ? ` · Was due ${new Date(item.dueDate).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <StatusBadge status="error" label="Overdue" />
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Fines */}
        <SectionCard title="Pending fines" action={<Link to="/librarian/fines" className="text-sm font-medium text-lime-700 hover:underline dark:text-lime-400">View all</Link>}>
          {pendingFines.isLoading ? <LoadingState size="sm" /> : fineList.length === 0 ? (
            <EmptyList message="No pending fines." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {fineList.slice(0, 6).map((fine: any) => (
                <li key={fine.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
                      {fine.student?.user?.firstName ?? fine.user?.firstName ?? "Borrower"} {fine.student?.user?.lastName ?? fine.user?.lastName ?? ""}
                    </p>
                    <p className="text-xs text-slate-500">{fine.reason ?? "Library fine"}</p>
                  </div>
                  <span className="font-semibold text-sm text-amber-700 dark:text-amber-400">
                    {fine.currency ?? currency} {Number(fine.amount ?? 0).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <QuickActionGrid
        actions={[
          { label: "Books", description: "Catalog management", href: "/librarian/books", icon: <Book className="h-5 w-5" />, color: "emerald" },
          { label: "Loans", description: "Issue & return", href: "/librarian/loans", icon: <UserCheck className="h-5 w-5" />, color: "sky" },
          { label: "Reservations", description: "Manage reservations", href: "/librarian/reservations", icon: <Calendar className="h-5 w-5" />, color: "violet" },
          { label: "Fines", description: "Manage fines", href: "/librarian/fines", icon: <DollarSign className="h-5 w-5" />, color: "amber" },
        ]}
      />
    </div>
  );
}
