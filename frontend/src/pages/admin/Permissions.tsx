import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Search, ShieldCheck, ChevronDown, ChevronRight, Minus, CheckSquare, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { usersApi } from "@/services/api";
import { UserRole } from "@/types/api";

type Permission = {
  key: string;
  description?: string;
  rolePermissions: Array<{ role: UserRole }>;
};

type ViewFilter = "all" | "assigned" | "unassigned";

function formatRole(role: UserRole) {
  return role.toLowerCase().split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

export function AdminPermissions() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<UserRole | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const query = useQuery({ queryKey: ["role-permissions"], queryFn: usersApi.getPermissions });
  const permissions: Permission[] = query.data ?? [];
  const roles = useMemo(
    () => Array.from(new Set(permissions.flatMap((permission) => permission.rolePermissions.map((assignment) => assignment.role)))).sort(),
    [permissions],
  );
  const activeRole = role && roles.includes(role) ? role : roles[0] ?? null;

  const assignedPermissions = useMemo(
    () => permissions.filter((permission) =>
      permission.rolePermissions.some((assignment) => assignment.role === activeRole),
    ).map((permission) => permission.key),
    [activeRole, permissions],
  );

  useEffect(() => {
    setSelected(assignedPermissions);
  }, [assignedPermissions]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!activeRole) throw new Error("Select a configured role before saving permissions");
      return usersApi.updatePermissions(activeRole, selected);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["role-permissions"] });
      toast.success(`Permissions updated for ${formatRole(activeRole!)}`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update role permissions"),
  });

  const permissionMap = useMemo(() => new Set(selected), [selected]);
  const filteredPermissions = permissions.filter((permission) => {
    const matchesSearch = `${permission.key} ${permission.description ?? ""}`.toLowerCase().includes(search.trim().toLowerCase());
    if (!matchesSearch) return false;
    const isAssigned = permissionMap.has(permission.key);
    if (viewFilter === "assigned") return isAssigned;
    if (viewFilter === "unassigned") return !isAssigned;
    return true;
  });
  const permissionGroups = filteredPermissions.reduce<Record<string, Permission[]>>((groups, permission) => {
    const category = permission.key.split(".")[0] || "other";
    (groups[category] ??= []).push(permission);
    return groups;
  }, {});

  const toggleCategory = (category: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const isCategoryExpanded = (category: string) => expandedCategories.has(category) || expandedCategories.size === 0;

  const selectAllInCategory = (category: string, items: Permission[]) => {
    const keys = items.map((p) => p.key);
    setSelected((current) => {
      const currentSet = new Set(current);
      let changed = false;
      for (const key of keys) {
        if (!currentSet.has(key)) {
          currentSet.add(key);
          changed = true;
        }
      }
      return changed ? Array.from(currentSet) : current;
    });
  };

  const deselectAllInCategory = (category: string, items: Permission[]) => {
    const keys = items.map((p) => p.key);
    setSelected((current) => {
      const currentSet = new Set(current);
      let changed = false;
      for (const key of keys) {
        if (currentSet.has(key)) {
          currentSet.delete(key);
          changed = true;
        }
      }
      return changed ? Array.from(currentSet) : current;
    });
  };

  const categoryStats = (items: Permission[]) => {
    const total = items.length;
    const assigned = items.filter((p) => permissionMap.has(p.key)).length;
    return { total, assigned, unassigned: total - assigned };
  };

  if (query.isLoading) return <LoadingState message="Loading permissions..." />;
  if (query.error) return <ErrorState message="Could not load role permissions" onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      <header>
        <p className="mb-2 text-sm font-semibold text-emerald-700">Administration / Access control</p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Roles &amp; permissions</h1>
        <p className="mt-2 text-sm text-slate-500">Review role access and control what each role can do across the school.</p>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-emerald-950">Access is enforced by the backend</h2>
          <p className="mt-1 text-sm text-emerald-900/70">Frontend visibility is only a convenience. Every protected API action must validate permission and data scope.</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(245px,0.75fr)_minmax(0,1.8fr)]">
        <Card className="border-[#e7eee9] shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Role catalog</CardTitle>
            <p className="text-sm text-muted-foreground">Select a role to inspect its access.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {roles.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No roles are currently assigned permissions.</p>
            ) : roles.map((item) => {
              const active = activeRole === item;
              const count = permissions.filter((permission) =>
                permission.rolePermissions.some((assignment) => assignment.role === item),
              ).length;
              return (
                <button
                  type="button"
                  key={item}
                  onClick={() => setRole(item)}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition ${active ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-transparent text-slate-700 hover:border-slate-200 hover:bg-slate-50"}`}
                >
                  <span>
                    <span className="block text-sm font-semibold">{formatRole(item)}</span>
                    <span className="mt-1 block text-xs text-slate-500">{count} permissions assigned</span>
                  </span>
                  {active && <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />}
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-[#e7eee9] shadow-sm">
          <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">{activeRole ? formatRole(activeRole) : "Permission catalog"}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Changes are saved to the configured backend permission assignments.</p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a permission..." className="pl-9" aria-label="Find a permission" />
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {!activeRole ? (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Choose a configured role to review its permissions.</p>
            ) : Object.keys(permissionGroups).length === 0 ? (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No permissions match this search.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-3 bg-slate-50/50">
                  <span className="text-xs font-medium text-slate-600">View:</span>
                  <div className="flex items-center gap-1 bg-white rounded-md border border-slate-200 p-1" role="radiogroup" aria-label="Filter permissions">
                    <label className="flex items-center gap-1 px-3 py-1.5 text-xs rounded cursor-pointer hover:bg-slate-50">
                      <input type="radio" name="view-filter" value="all" checked={viewFilter === "all"} onChange={() => setViewFilter("all")} className="accent-emerald-700" />
                      <span className="font-medium">All</span>
                    </label>
                    <label className="flex items-center gap-1 px-3 py-1.5 text-xs rounded cursor-pointer hover:bg-slate-50">
                      <input type="radio" name="view-filter" value="assigned" checked={viewFilter === "assigned"} onChange={() => setViewFilter("assigned")} className="accent-emerald-700" />
                      <span className="font-medium">Assigned</span>
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded">{assignedPermissions.length}</span>
                    </label>
                    <label className="flex items-center gap-1 px-3 py-1.5 text-xs rounded cursor-pointer hover:bg-slate-50">
                      <input type="radio" name="view-filter" value="unassigned" checked={viewFilter === "unassigned"} onChange={() => setViewFilter("unassigned")} className="accent-emerald-700" />
                      <span className="font-medium">Unassigned</span>
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 rounded">{permissions.length - assignedPermissions.length}</span>
                    </label>
                  </div>
                  <span className="flex-1" />
                  <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setViewFilter("all"); }}>
                    <span className="flex items-center gap-1"><Search className="h-3.5 w-3.5" />Clear</span>
                  </Button>
                </div>
                {Object.entries(permissionGroups).map(([category, items]) => {
                  const stats = categoryStats(items);
                  const expanded = isCategoryExpanded(category);
                  return (
                    <section key={category} aria-labelledby={`permission-group-${category}`} className="border border-slate-200 rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 bg-slate-50 hover:bg-slate-100 transition"
                        aria-expanded={expanded}
                      >
                        <div className="flex items-center gap-3">
                          {expanded ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                          <h3 id={`permission-group-${category}`} className="text-sm font-semibold text-slate-800 capitalize">{category.replace(/[-_]/g, " ")}</h3>
                          <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 rounded-full">{stats.assigned}/{stats.total}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {stats.unassigned > 0 && (
                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); selectAllInCategory(category, items); }} className="text-xs">
                              <CheckSquare className="mr-1 h-3.5 w-3.5" />All
                            </Button>
                          )}
                          {stats.assigned > 0 && (
                            <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); deselectAllInCategory(category, items); }} className="text-xs">
                              <Square className="mr-1 h-3.5 w-3.5" />None
                            </Button>
                          )}
                        </div>
                      </button>
                      <div className={`transition-all duration-200 overflow-hidden ${expanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"}`}>
                        <div className="grid gap-2 sm:grid-cols-2 p-3">
                          {items.map((permission) => (
                            <label key={permission.key} className="flex min-h-16 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 transition hover:border-emerald-200 hover:bg-emerald-50/40">
                              <input
                                type="checkbox"
                                checked={permissionMap.has(permission.key)}
                                onChange={(event) => setSelected((current) =>
                                  event.target.checked
                                    ? [...current, permission.key]
                                    : current.filter((key) => key !== permission.key),
                                )}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-emerald-700"
                              />
                              <span className="min-w-0">
                                <span className="block break-words text-sm font-semibold text-slate-800">{permission.key}</span>
                                <span className="mt-1 block text-xs text-slate-500">{permission.description || "No description provided."}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </section>
                  );
                })}
              </>
            )}
            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setSelected(assignedPermissions)} disabled={!activeRole || saveMutation.isPending || selected.join("|") === assignedPermissions.join("|")}>Discard changes</Button>
              <Button onClick={() => saveMutation.mutate()} disabled={!activeRole || saveMutation.isPending || selected.join("|") === assignedPermissions.join("|")}>
                {saveMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-slate-500">Permission options and assignments are loaded from the system API.</p>
    </div>
  );
}
