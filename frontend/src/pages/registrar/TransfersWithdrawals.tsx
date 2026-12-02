import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { usersApi, academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { TransferRequest, WithdrawalRequest } from "@/types/api";
import { Plus, CheckCircle, XCircle, Loader2 } from "lucide-react";

function statusVariant(s: string) {
  if (s === "APPROVED" || s === "COMPLETED") return "approved";
  if (s === "REJECTED") return "rejected";
  return "pending";
}

export function RegistrarTransfersWithdrawals() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();

  const [transferOpen, setTransferOpen] = useState(false);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [rejectDialog, setRejectDialog] = useState<{ type: "transfer" | "withdrawal"; id: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [tForm, setTForm] = useState({ studentId: "", fromClassId: "", toClassId: "", academicYearId: "", reason: "" });
  const [wForm, setWForm] = useState({ studentId: "", academicYearId: "", reason: "", effectiveDate: "", refundRequired: false, refundAmount: "" });

  const { data: transfers, isLoading: tLoading, error: tError, refetch: tRefetch } = useQuery({
    queryKey: ["transfer-requests"],
    queryFn: () => usersApi.getTransferRequests({ take: 100 }),
  });

  const { data: withdrawals, isLoading: wLoading, error: wError, refetch: wRefetch } = useQuery({
    queryKey: ["withdrawal-requests"],
    queryFn: () => usersApi.getWithdrawalRequests({ take: 100 }),
  });

  const { data: studentsData } = useQuery({ queryKey: ["students-tw"], queryFn: () => usersApi.getStudents({ take: 200 }) });
  const { data: classesData } = useQuery({ queryKey: ["classes-tw"], queryFn: () => academicApi.getClasses({ take: 200 }) });
  const { data: academicYearsData } = useQuery({ queryKey: ["years-tw", schoolId], queryFn: () => academicApi.getAcademicYears(schoolId), enabled: !!schoolId });

  const createTransfer = useMutation({
    mutationFn: (d: any) => usersApi.createTransferRequest(d),
    onSuccess: () => { toast.success("Transfer request created"); queryClient.invalidateQueries({ queryKey: ["transfer-requests"] }); setTransferOpen(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });
  const approveTransfer = useMutation({
    mutationFn: (id: string) => usersApi.approveTransferRequest(id),
    onSuccess: () => { toast.success("Transfer approved"); queryClient.invalidateQueries({ queryKey: ["transfer-requests"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });
  const rejectTransfer = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => usersApi.rejectTransferRequest(id, reason),
    onSuccess: () => { toast.success("Transfer rejected"); queryClient.invalidateQueries({ queryKey: ["transfer-requests"] }); setRejectDialog(null); setRejectReason(""); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });

  const createWithdrawal = useMutation({
    mutationFn: (d: any) => usersApi.createWithdrawalRequest(d),
    onSuccess: () => { toast.success("Withdrawal request created"); queryClient.invalidateQueries({ queryKey: ["withdrawal-requests"] }); setWithdrawalOpen(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });
  const approveWithdrawal = useMutation({
    mutationFn: (id: string) => usersApi.approveWithdrawalRequest(id),
    onSuccess: () => { toast.success("Withdrawal approved"); queryClient.invalidateQueries({ queryKey: ["withdrawal-requests"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });
  const rejectWithdrawal = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => usersApi.rejectWithdrawalRequest(id, reason),
    onSuccess: () => { toast.success("Withdrawal rejected"); queryClient.invalidateQueries({ queryKey: ["withdrawal-requests"] }); setRejectDialog(null); setRejectReason(""); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed"),
  });

  const transferColumns: Column<TransferRequest>[] = [
    { key: "createdAt", header: "Date", render: v => new Date(v).toLocaleDateString() },
    { key: "student", header: "Student", render: (_, r) => { const u = (r as any).student?.user; return `${u?.firstName ?? ""} ${u?.lastName ?? ""}`.trim() || "—"; } },
    { key: "fromClass", header: "From", render: (_, r) => (r as any).fromClass?.name ?? "—" },
    { key: "toClass", header: "To", render: (_, r) => (r as any).toClass?.name ?? "—" },
    { key: "reason", header: "Reason" },
    { key: "status", header: "Status", render: v => <StatusBadge status={statusVariant(v)} label={v} /> },
  ];

  const withdrawalColumns: Column<WithdrawalRequest>[] = [
    { key: "createdAt", header: "Date", render: v => new Date(v).toLocaleDateString() },
    { key: "student", header: "Student", render: (_, r) => { const u = (r as any).student?.user; return `${u?.firstName ?? ""} ${u?.lastName ?? ""}`.trim() || "—"; } },
    { key: "reason", header: "Reason" },
    { key: "effectiveDate", header: "Effective", render: v => new Date(v).toLocaleDateString() },
    { key: "refundRequired", header: "Refund", render: v => v ? "Yes" : "No" },
    { key: "status", header: "Status", render: v => <StatusBadge status={statusVariant(v)} label={v} /> },
  ];

  const transferActions = (row: TransferRequest) => (
    <div className="flex gap-1">
      {row.status === "REQUESTED" && <>
        <Button size="sm" variant="outline" className="text-green-700 border-green-200" onClick={() => approveTransfer.mutate(row.id)} disabled={approveTransfer.isPending}>
          <CheckCircle className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" className="text-red-600 border-red-200" onClick={() => { setRejectDialog({ type: "transfer", id: row.id }); setRejectReason(""); }}>
          <XCircle className="h-4 w-4" />
        </Button>
      </>}
    </div>
  );

  const withdrawalActions = (row: WithdrawalRequest) => (
    <div className="flex gap-1">
      {row.status === "REQUESTED" && <>
        <Button size="sm" variant="outline" className="text-green-700 border-green-200" onClick={() => approveWithdrawal.mutate(row.id)} disabled={approveWithdrawal.isPending}>
          <CheckCircle className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" className="text-red-600 border-red-200" onClick={() => { setRejectDialog({ type: "withdrawal", id: row.id }); setRejectReason(""); }}>
          <XCircle className="h-4 w-4" />
        </Button>
      </>}
    </div>
  );

  const students = studentsData?.data ?? [];
  const classes = (classesData as any)?.data ?? [];
  const years = (academicYearsData as any)?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Transfers & Withdrawals" description="Manage student transfer and withdrawal requests" />

      <Tabs defaultValue="transfers">
        <TabsList>
          <TabsTrigger value="transfers">Transfers ({transfers?.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="withdrawals">Withdrawals ({withdrawals?.data?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="transfers" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setTransferOpen(true)}><Plus className="h-4 w-4 mr-2" />New Transfer Request</Button>
          </div>
          {tLoading ? <LoadingState message="Loading…" /> : tError ? <ErrorState message="Failed to load" onRetry={tRefetch} /> :
            (transfers?.data ?? []).length === 0 ? <EmptyState title="No transfer requests" description="Transfer requests will appear here" illustration="inbox" /> :
            <DataTable data={transfers!.data} columns={transferColumns} keyExtractor={r => r.id} emptyMessage="No transfers" actions={transferActions} />
          }
        </TabsContent>

        <TabsContent value="withdrawals" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setWithdrawalOpen(true)}><Plus className="h-4 w-4 mr-2" />New Withdrawal Request</Button>
          </div>
          {wLoading ? <LoadingState message="Loading…" /> : wError ? <ErrorState message="Failed to load" onRetry={wRefetch} /> :
            (withdrawals?.data ?? []).length === 0 ? <EmptyState title="No withdrawal requests" description="Withdrawal requests will appear here" illustration="inbox" /> :
            <DataTable data={withdrawals!.data} columns={withdrawalColumns} keyExtractor={r => r.id} emptyMessage="No withdrawals" actions={withdrawalActions} />
          }
        </TabsContent>
      </Tabs>

      {/* New Transfer dialog */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Transfer Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><label className="text-sm font-medium mb-1 block">Student *</label>
              <Select value={tForm.studentId} onValueChange={v => setTForm(f => ({...f, studentId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>{students.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.user?.firstName} {s.user?.lastName} ({s.studentId})</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">Academic Year *</label>
              <Select value={tForm.academicYearId} onValueChange={v => setTForm(f => ({...f, academicYearId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                <SelectContent>{years.map((y: any) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">From Class *</label>
              <Select value={tForm.fromClassId} onValueChange={v => setTForm(f => ({...f, fromClassId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">To Class *</label>
              <Select value={tForm.toClassId} onValueChange={v => setTForm(f => ({...f, toClassId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">Reason *</label>
              <Textarea value={tForm.reason} onChange={e => setTForm(f => ({...f, reason: e.target.value}))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button onClick={() => createTransfer.mutate(tForm)} disabled={!tForm.studentId || !tForm.fromClassId || !tForm.toClassId || !tForm.reason || createTransfer.isPending}>
              {createTransfer.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Withdrawal dialog */}
      <Dialog open={withdrawalOpen} onOpenChange={setWithdrawalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New Withdrawal Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><label className="text-sm font-medium mb-1 block">Student *</label>
              <Select value={wForm.studentId} onValueChange={v => setWForm(f => ({...f, studentId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>{students.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.user?.firstName} {s.user?.lastName} ({s.studentId})</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">Academic Year *</label>
              <Select value={wForm.academicYearId} onValueChange={v => setWForm(f => ({...f, academicYearId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                <SelectContent>{years.map((y: any) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
              </Select></div>
            <div><label className="text-sm font-medium mb-1 block">Effective Date *</label>
              <Input type="date" value={wForm.effectiveDate} onChange={e => setWForm(f => ({...f, effectiveDate: e.target.value}))} /></div>
            <div><label className="text-sm font-medium mb-1 block">Reason *</label>
              <Textarea value={wForm.reason} onChange={e => setWForm(f => ({...f, reason: e.target.value}))} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawalOpen(false)}>Cancel</Button>
            <Button onClick={() => createWithdrawal.mutate({ ...wForm, refundRequired: wForm.refundRequired, refundAmount: wForm.refundAmount ? parseFloat(wForm.refundAmount) : undefined })}
              disabled={!wForm.studentId || !wForm.reason || !wForm.effectiveDate || createWithdrawal.isPending}>
              {createWithdrawal.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject reason dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={o => !o && setRejectDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Rejection Reason</DialogTitle></DialogHeader>
          <Textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Enter reason for rejection" rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(null)}>Cancel</Button>
            <Button variant="destructive" disabled={!rejectReason.trim()}
              onClick={() => {
                if (!rejectDialog) return;
                if (rejectDialog.type === "transfer") rejectTransfer.mutate({ id: rejectDialog.id, reason: rejectReason });
                else rejectWithdrawal.mutate({ id: rejectDialog.id, reason: rejectReason });
              }}>
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
