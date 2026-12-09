import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserRoundPlus, Users, UserRoundCheck, UserRoundX, ShieldCheck, Download, Filter, X, Upload, Shield, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { usersApi } from "@/services/api";
import { BulkUserOperations } from "@/components/admin/BulkUserOperations";
import type { UserRole, UserStatus } from "@/types/api";

const roleLabels: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Administrator",
  ADMIN: "School Administrator",
  PRINCIPAL: "Principal",
  VICE_PRINCIPAL: "Vice Principal",
  ACADEMIC_DIRECTOR: "Academic Director",
  REGISTRAR: "Registrar",
  EXAM_COORDINATOR: "Examination Coordinator",
  DEPARTMENT_HEAD: "Department Head",
  TEACHER: "Teacher",
  HOMEROOM_TEACHER: "Homeroom Teacher",
  ACCOUNTANT: "Accountant",
  CASHIER: "Cashier",
  HR_OFFICER: "HR Officer",
  LIBRARIAN: "Librarian",
  GUIDANCE_COUNSELOR: "Guidance Counselor",
  STUDENT: "Student",
  PARENT: "Parent / Guardian",
};

const statusLabels: Record<UserStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  PENDING: "Pending",
  SUSPENDED: "Suspended",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

function Metric({ label, value, detail, icon: Icon, tone }: {
  label: string;
  value: number;
  detail: string;
  icon: typeof Users;
  tone: string;
}) {
  return (
    <article className="rounded-xl border border-[#e7eee9] bg-white p-4 shadow-[0_4px_18px_rgba(24,59,46,0.04)] sm:p-5">
      <div className="flex items-center gap-3">
        <span className={`rounded-full p-2.5 ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
        <span className="text-sm text-slate-500">{label}</span>
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-2xl font-bold text-slate-900">{value.toLocaleString()}</span>
        <span className="text-xs text-slate-500">{detail}</span>
      </div>
    </article>
  );
}

export function SuperAdminUsers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<UserRole | "all">("all");
  const [status, setStatus] = useState<UserStatus | "all">("all");
  const [createdAtFrom, setCreatedAtFrom] = useState("");
  const [createdAtTo, setCreatedAtTo] = useState("");
  const [lastLoginAtFrom, setLastLoginAtFrom] = useState("");
  const [lastLoginAtTo, setLastLoginAtTo] = useState("");
  const [hasProfile, setHasProfile] = useState<"student" | "teacher" | "parent" | "none" | "all">("all");
  const [page, setPage] = useState(1);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showBulkOperations, setShowBulkOperations] = useState(false);
  const pageSize = 10;

  const hasActiveFilters = role !== "all" || status !== "all" || search.trim() || createdAtFrom || createdAtTo || lastLoginAtFrom || lastLoginAtTo || hasProfile !== "all";

  const clearAllFilters = () => {
    setSearch("");
    setRole("all");
    setStatus("all");
    setCreatedAtFrom("");
    setCreatedAtTo("");
    setLastLoginAtFrom("");
    setLastLoginAtTo("");
    setHasProfile("all");
    setPage(1);
  };

  const directory = useQuery({
    queryKey: ["super-admin-users", search, role, status, createdAtFrom, createdAtTo, lastLoginAtFrom, lastLoginAtTo, hasProfile, page, pageSize],
    queryFn: () => usersApi.getAll({
      skip: (page - 1) * pageSize,
      take: pageSize,
      search: search.trim() || undefined,
      role: role === "all" ? undefined : role,
      status: status === "all" ? undefined : status,
      createdAtFrom: createdAtFrom || undefined,
      createdAtTo: createdAtTo || undefined,
      lastLoginAtFrom: lastLoginAtFrom || undefined,
      lastLoginAtTo: lastLoginAtTo || undefined,
      hasProfile: hasProfile === "all" ? undefined : hasProfile,
    }),
    placeholderData: (previous) => previous,
  });
  const metrics = useQuery({
    queryKey: ["super-admin-users-metrics"],
    queryFn: async () => {
      const [all, active, inactive, permissions] = await Promise.all([
        usersApi.getAll({ skip: 0, take: 1 }),
        usersApi.getAll({ skip: 0, take: 1, status: "ACTIVE" }),
        usersApi.getAll({ skip: 0, take: 1, status: "INACTIVE" }),
        usersApi.getPermissions(),
      ]);
      const assignedRoles = new Set(permissions.flatMap((permission) => permission.rolePermissions.map((item) => item.role)));
      return { total: all.meta.total, active: active.meta.total, inactive: inactive.meta.total, roles: assignedRoles.size };
    },
    staleTime: 30_000,
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: UserStatus }) => usersApi.updateStatus(id, nextStatus),
    onSuccess: async (_user, { nextStatus }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["super-admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["super-admin-users-metrics"] }),
      ]);
      toast.success(`Account ${nextStatus === "ACTIVE" ? "activated" : "deactivated"}`);
    },
    onError: () => toast.error("Could not update account status"),
  });

  const exportMutation = useMutation({
    mutationFn: (params: { role?: UserRole; status?: UserStatus; search?: string; createdAtFrom?: string; createdAtTo?: string; lastLoginAtFrom?: string; lastLoginAtTo?: string; hasProfile?: 'student' | 'teacher' | 'parent' | 'none' }) => usersApi.exportUsers(params),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `users-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Users exported successfully");
    },
    onError: () => toast.error("Failed to export users"),
  });

  if (directory.isLoading) return <LoadingState message="Loading user accounts..." />;
  if (directory.error || !directory.data) return <ErrorState message="Could not load user accounts" onRetry={() => void directory.refetch()} />;

  const users = directory.data.data;
  const total = directory.data.meta.total;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & Accounts"
        description="Create accounts, manage access and monitor account status across your school."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => exportMutation.mutate({ role: role === "all" ? undefined : role, status: status === "all" ? undefined : status, search: search.trim() || undefined, createdAtFrom: createdAtFrom || undefined, createdAtTo: createdAtTo || undefined, lastLoginAtFrom: lastLoginAtFrom || undefined, lastLoginAtTo: lastLoginAtTo || undefined, hasProfile: hasProfile === "all" ? undefined : hasProfile })}
              disabled={exportMutation.isPending}
            >
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowBulkOperations(true)}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              Bulk Operations
            </Button>
            <Button asChild className="bg-emerald-700 hover:bg-emerald-800">
              <Link to="/super-admin/users/create"><UserRoundPlus className="mr-2 h-4 w-4" />Create user account</Link>
            </Button>
          </div>
        }
      />

      {metrics.error ? (
        <ErrorState message="Could not load account totals" onRetry={() => void metrics.refetch()} />
      ) : (
        <section aria-label="Account metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Total accounts" value={metrics.data?.total ?? 0} detail="All registered users" icon={Users} tone="bg-emerald-50 text-emerald-700" />
          <Metric label="Active accounts" value={metrics.data?.active ?? 0} detail="Currently enabled" icon={UserRoundCheck} tone="bg-emerald-50 text-emerald-700" />
          <Metric label="Inactive accounts" value={metrics.data?.inactive ?? 0} detail="Disabled accounts" icon={UserRoundX} tone="bg-amber-50 text-amber-800" />
          <Metric label="Assigned roles" value={metrics.data?.roles ?? 0} detail="Roles with permissions" icon={ShieldCheck} tone="bg-violet-50 text-violet-700" />
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-[#e7eee9] bg-white shadow-[0_4px_18px_rgba(24,59,46,0.04)]">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:p-5">
          <div>
            <h2 className="font-semibold text-slate-900">Account directory</h2>
            <p className="mt-1 text-sm text-slate-500">Search and filter registered accounts. Results are loaded from the system API.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_190px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search name, username or email" className="pl-9" aria-label="Search users" />
            </div>
            <Select value={role} onValueChange={(value) => { setRole(value as UserRole | "all"); setPage(1); }}>
              <SelectTrigger aria-label="Filter by role"><SelectValue placeholder="All roles" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {Object.entries(roleLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(value) => { setStatus(value as UserStatus | "all"); setPage(1); }}>
              <SelectTrigger aria-label="Filter by account status"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowAdvancedFilters(!showAdvancedFilters)} className={showAdvancedFilters ? "bg-emerald-50 text-emerald-700 border-emerald-200" : ""}>
              <Filter className="mr-2 h-4 w-4" />
              {showAdvancedFilters ? "Hide" : "Show"} advanced filters
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                <X className="mr-1 h-3.5 w-3.5" />
                Clear all
              </Button>
            )}
          </div>

          {showAdvancedFilters && (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 border-t border-slate-100 pt-4">
              <div className="space-y-1">
                <Label htmlFor="created-from">Created from</Label>
                <Input id="created-from" type="date" value={createdAtFrom} max={createdAtTo || undefined} onChange={(event) => { setCreatedAtFrom(event.target.value); setPage(1); }} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="created-to">Created to</Label>
                <Input id="created-to" type="date" value={createdAtTo} min={createdAtFrom || undefined} onChange={(event) => { setCreatedAtTo(event.target.value); setPage(1); }} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="login-from">Last login from</Label>
                <Input id="login-from" type="date" value={lastLoginAtFrom} max={lastLoginAtTo || undefined} onChange={(event) => { setLastLoginAtFrom(event.target.value); setPage(1); }} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="login-to">Last login to</Label>
                <Input id="login-to" type="date" value={lastLoginAtTo} min={lastLoginAtFrom || undefined} onChange={(event) => { setLastLoginAtTo(event.target.value); setPage(1); }} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="has-profile">Has profile</Label>
                <Select value={hasProfile} onValueChange={(value) => { setHasProfile(value as typeof hasProfile); setPage(1); }}>
                  <SelectTrigger id="has-profile" aria-label="Filter by profile type"><SelectValue placeholder="All profile types" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All profile types</SelectItem>
                    <SelectItem value="student">Has student profile</SelectItem>
                    <SelectItem value="teacher">Has teacher profile</SelectItem>
                    <SelectItem value="parent">Has parent profile</SelectItem>
                    <SelectItem value="none">No profile (staff only)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {directory.isFetching && <div className="h-0.5 animate-pulse bg-emerald-600" aria-label="Updating account results" />}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3">User</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Account status</th>
                <th scope="col" className="px-4 py-3">Last login</th>
                <th scope="col" className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-12 text-center text-sm text-slate-500">No user accounts match these filters.</td></tr>
              ) : users.map((user) => {
                const protectedAccount = user.role === "SUPER_ADMIN";
                const isActive = user.status === "ACTIVE";
                return (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-800">
                          {user.firstName?.[0] ?? ""}{user.lastName?.[0] ?? ""}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-800">{user.firstName} {user.lastName}</span>
                          <span className="block truncate text-xs text-slate-500">{user.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{roleLabels[user.role]}</td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${isActive ? "bg-emerald-50 text-emerald-800" : user.status === "SUSPENDED" || user.status === "REJECTED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                        {statusLabels[user.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never"}</td>
                    <td className="px-5 py-3.5 text-right">
                      {protectedAccount ? (
                        <span className="text-xs text-slate-400">Protected account</span>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: user.id, nextStatus: isActive ? "INACTIVE" : "ACTIVE" })}
                          className={isActive ? "text-red-700 hover:bg-red-50 hover:text-red-800" : "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"}
                        >
                          {isActive ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span>Showing {total === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</span>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button variant="outline" size="sm" onClick={() => setPage((current) => current - 1)} disabled={page === 1}>Previous</Button>
            <span className="px-2 text-xs">Page {page} of {totalPages}</span>
            <Button variant="outline" size="sm" onClick={() => setPage((current) => current + 1)} disabled={page >= totalPages}>Next</Button>
          </div>
        </div>
      </section>
      <p className="text-xs text-slate-500">Account status changes are recorded in the system audit history. Accounts are deactivated, not deleted.</p>
      {showBulkOperations && (
        <BulkUserOperations
          onClose={() => setShowBulkOperations(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["super-admin-users"] });
            queryClient.invalidateQueries({ queryKey: ["super-admin-users-metrics"] });
          }}
        />
      )}
    </div>
  );
}
