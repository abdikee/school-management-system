import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { usersApi } from "@/services/api";
import type { Parent } from "@/types/api";
import { ShieldCheck, ShieldOff, Eye, Search, Loader2 } from "lucide-react";

export function RegistrarGuardians() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [verifyFilter, setVerifyFilter] = useState("all");
  const [viewParent, setViewParent] = useState<Parent | null>(null);
  const [revokeDialog, setRevokeDialog] = useState<{ linkId: string; parentName: string } | null>(null);
  const [revokeReason, setRevokeReason] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-guardians", search],
    queryFn: () => usersApi.getParents({ take: 100, search: search || undefined }),
  });

  // Fetch guardian links for the viewed parent's linked students
  const { data: linkedStudents } = useQuery({
    queryKey: ["guardian-links-for-parent", viewParent?.id],
    queryFn: async () => {
      if (!viewParent) return [];
      // Get all students and find ones linked to this parent
      const students = await usersApi.getStudents({ take: 200 });
      const links: any[] = [];
      for (const s of students.data ?? []) {
        const guardians = await usersApi.getGuardianLinks(s.id);
        const match = guardians.find((g: any) => g.parentId === viewParent.id);
        if (match) links.push({ ...match, student: s });
      }
      return links;
    },
    enabled: !!viewParent,
  });

  const verifyMutation = useMutation({
    mutationFn: ({ linkId, notes }: { linkId: string; notes?: string }) => usersApi.verifyGuardianLink(linkId, notes),
    onSuccess: () => { toast.success("Guardian link verified"); queryClient.invalidateQueries({ queryKey: ["registrar-guardians"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Verification failed"),
  });

  const revokeMutation = useMutation({
    mutationFn: ({ linkId, reason }: { linkId: string; reason: string }) => usersApi.revokeGuardianLink(linkId, reason),
    onSuccess: () => { toast.success("Verification revoked"); queryClient.invalidateQueries({ queryKey: ["registrar-guardians"] }); setRevokeDialog(null); setRevokeReason(""); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Revocation failed"),
  });

  const columns: Column<Parent>[] = [
    {
      key: "user", header: "Name", sortable: true,
      render: (_, row) => (
        <div>
          <div className="font-medium">{(row as any).user?.firstName} {(row as any).user?.lastName}</div>
          <div className="text-xs text-gray-500">{(row as any).user?.email}</div>
        </div>
      ),
    },
    { key: "user", header: "Phone", render: (_, row) => (row as any).user?.phone ?? "—" },
    {
      key: "parentStudents", header: "Students Linked",
      render: (_, row) => <span className="font-medium">{(row as any).parentStudents?.length ?? 0}</span>,
    },
    {
      key: "parentStudents", header: "Verification",
      render: (_, row) => {
        const links = (row as any).parentStudents ?? [];
        if (links.length === 0) return <StatusBadge status="draft" label="No links" />;
        const allVerified = links.every((l: any) => l.isVerified);
        const anyVerified = links.some((l: any) => l.isVerified);
        if (allVerified) return <StatusBadge status="approved" label="All verified" />;
        if (anyVerified) return <StatusBadge status="warning" label="Partial" />;
        return <StatusBadge status="pending" label="Unverified" />;
      },
    },
  ];

  const parents = (data?.data ?? []).filter(p => {
    const links = (p as any).parentStudents ?? [];
    if (verifyFilter === "verified") return links.some((l: any) => l.isVerified);
    if (verifyFilter === "unverified") return links.length > 0 && links.every((l: any) => !l.isVerified);
    if (verifyFilter === "no-links") return links.length === 0;
    return true;
  });

  if (isLoading) return <LoadingState message="Loading guardians…" />;
  if (error) return <ErrorState message="Failed to load guardians" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Guardians" description="Manage and verify parent/guardian accounts and their student links" />

      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder="Search guardians…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
        </div>
        <Select value={verifyFilter} onValueChange={setVerifyFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="verified">Verified</SelectItem>
            <SelectItem value="unverified">Unverified</SelectItem>
            <SelectItem value="no-links">No Links</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {parents.length === 0 ? (
        <EmptyState title="No guardians found" description="Registered guardian accounts will appear here" illustration="users" />
      ) : (
        <DataTable
          data={parents} columns={columns} keyExtractor={r => r.id}
          emptyMessage="No guardians match your filters"
          actions={row => (
            <Button size="sm" variant="ghost" onClick={() => setViewParent(row)}>
              <Eye className="h-4 w-4" />
            </Button>
          )}
        />
      )}

      {/* Guardian detail dialog */}
      <Dialog open={!!viewParent} onOpenChange={o => !o && setViewParent(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{(viewParent as any)?.user?.firstName} {(viewParent as any)?.user?.lastName}</DialogTitle>
          </DialogHeader>
          {viewParent && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-gray-500">Email</span><p className="font-medium">{(viewParent as any).user?.email ?? "—"}</p></div>
                <div><span className="text-gray-500">Phone</span><p className="font-medium">{(viewParent as any).user?.phone ?? "—"}</p></div>
              </div>

              <div>
                <h4 className="font-semibold mb-3">Linked Students</h4>
                {!linkedStudents ? <p className="text-gray-400 text-xs">Loading…</p> :
                  linkedStudents.length === 0 ? <p className="text-gray-400 text-xs">No students linked to this guardian</p> :
                  <div className="space-y-3">
                    {linkedStudents.map((link: any) => (
                      <div key={link.id} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium">{link.student?.user?.firstName} {link.student?.user?.lastName}</p>
                            <p className="text-xs text-gray-500">{link.student?.studentId} · {link.relationship}</p>
                            {link.isPrimary && <span className="text-xs text-blue-600 font-medium">Primary guardian</span>}
                          </div>
                          <StatusBadge status={link.isVerified ? "approved" : "pending"} label={link.isVerified ? "Verified" : "Unverified"} />
                        </div>
                        <div className="mt-3 flex gap-2">
                          {!link.isVerified && (
                            <Button size="sm" variant="outline" className="text-green-700 border-green-200"
                              onClick={() => verifyMutation.mutate({ linkId: link.id })} disabled={verifyMutation.isPending}>
                              <ShieldCheck className="h-3 w-3 mr-1" />Verify
                            </Button>
                          )}
                          {link.isVerified && (
                            <Button size="sm" variant="outline" className="text-red-600 border-red-200"
                              onClick={() => setRevokeDialog({ linkId: link.id, parentName: `${(viewParent as any).user?.firstName} ${(viewParent as any).user?.lastName}` })}>
                              <ShieldOff className="h-3 w-3 mr-1" />Revoke
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                }
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Revoke dialog */}
      <Dialog open={!!revokeDialog} onOpenChange={o => !o && setRevokeDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Revoke Verification</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Provide a reason for revoking verification for {revokeDialog?.parentName}.</p>
          <Textarea value={revokeReason} onChange={e => setRevokeReason(e.target.value)} placeholder="Reason for revocation" rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeDialog(null)}>Cancel</Button>
            <Button variant="destructive" disabled={!revokeReason.trim() || revokeMutation.isPending}
              onClick={() => revokeDialog && revokeMutation.mutate({ linkId: revokeDialog.linkId, reason: revokeReason })}>
              {revokeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Revoke
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
