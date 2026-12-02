import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, ConfirmDialog, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { usersApi, academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { AdmissionApplication } from "@/types/api";
import { Plus, Eye, CheckCircle, XCircle, Clock, Search, ChevronDown, FileText, AlertCircle, Loader2 } from "lucide-react";

type ReviewAction = "APPROVED" | "REJECTED" | "WAITLISTED" | "CORRECTION_REQUESTED";

function statusVariant(status: string) {
  switch (status) {
    case "APPROVED": return "approved";
    case "REJECTED": return "rejected";
    case "SUBMITTED": case "UNDER_REVIEW": return "info";
    case "WAITLISTED": return "pending";
    case "CORRECTION_REQUESTED": return "warning";
    default: return "draft";
  }
}

export function RegistrarAdmissions() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [gradeLevelFilter, setGradeLevelFilter] = useState("all");
  const [viewApp, setViewApp] = useState<AdmissionApplication | null>(null);
  const [reviewApp, setReviewApp] = useState<AdmissionApplication | null>(null);
  const [newAppOpen, setNewAppOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<ReviewAction>("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const [form, setForm] = useState({
    firstName: "", lastName: "", dateOfBirth: "", gender: "MALE",
    previousSchool: "", previousGrade: "", address: "", phone: "", email: "",
    gradeLevelId: "", academicYearId: "",
    parentFirstName: "", parentLastName: "", parentRelationship: "Father",
    parentPhone: "", parentEmail: "",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admissions", statusFilter, gradeLevelFilter, search],
    queryFn: () => usersApi.getAdmissions({
      take: 100,
      status: statusFilter !== "all" ? statusFilter : undefined,
      gradeLevelId: gradeLevelFilter !== "all" ? gradeLevelFilter : undefined,
      search: search || undefined,
    }),
  });

  const { data: gradeLevelsData } = useQuery({
    queryKey: ["grade-levels-for-admissions", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const { data: academicYearData } = useQuery({
    queryKey: ["current-academic-year", schoolId],
    queryFn: () => academicApi.getCurrentAcademicYear(schoolId),
    enabled: !!schoolId,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => usersApi.createAdmission(data),
    onSuccess: () => {
      toast.success("Application created");
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      setNewAppOpen(false);
      resetForm();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create application"),
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => usersApi.submitAdmission(id),
    onSuccess: () => { toast.success("Application submitted for review"); queryClient.invalidateQueries({ queryKey: ["admissions"] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to submit"),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, action, notes, reason }: { id: string; action: ReviewAction; notes?: string; reason?: string }) =>
      usersApi.reviewAdmission(id, action, notes, reason),
    onSuccess: (_, vars) => {
      toast.success(`Application ${vars.action.toLowerCase()}`);
      queryClient.invalidateQueries({ queryKey: ["admissions"] });
      setReviewApp(null);
      setReviewNotes(""); setRejectionReason("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Review failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.deleteAdmission(id),
    onSuccess: () => { toast.success("Application deleted"); queryClient.invalidateQueries({ queryKey: ["admissions"] }); setConfirmDelete(null); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Delete failed"),
  });

  const resetForm = () => setForm({
    firstName: "", lastName: "", dateOfBirth: "", gender: "MALE",
    previousSchool: "", previousGrade: "", address: "", phone: "", email: "",
    gradeLevelId: "", academicYearId: (academicYearData as any)?.id ?? "",
    parentFirstName: "", parentLastName: "", parentRelationship: "Father",
    parentPhone: "", parentEmail: "",
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ ...form, academicYearId: form.academicYearId || (academicYearData as any)?.id });
  };

  const columns: Column<AdmissionApplication>[] = [
    {
      key: "applicationNo", header: "App #", sortable: true,
      render: (v) => <span className="font-mono text-xs font-medium">{v}</span>,
    },
    {
      key: "firstName", header: "Applicant",
      render: (_, row) => <span className="font-medium">{row.firstName} {row.lastName}</span>,
    },
    { key: "gradeLevel", header: "Grade Applied", render: (_, row) => row.gradeLevel?.name ?? "—" },
    { key: "createdAt", header: "Applied", render: (v) => new Date(v).toLocaleDateString() },
    {
      key: "status", header: "Status",
      render: (v) => <StatusBadge status={statusVariant(v)} label={v.replace("_", " ")} />,
    },
  ];

  const apps = data?.data ?? [];

  if (isLoading) return <LoadingState message="Loading admissions..." />;
  if (error) return <ErrorState message="Failed to load admissions" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions"
        description="Review and manage student admission applications"
        action={
          <Button onClick={() => { resetForm(); setNewAppOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" />New Application
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder="Search by name or app #…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {["DRAFT","SUBMITTED","UNDER_REVIEW","CORRECTION_REQUESTED","APPROVED","REJECTED","WAITLISTED"].map(s =>
              <SelectItem key={s} value={s}>{s.replace("_"," ")}</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Select value={gradeLevelFilter} onValueChange={setGradeLevelFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="All Grades" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {((gradeLevelsData as any)?.data ?? []).map((g: any) =>
              <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      {apps.length === 0 ? (
        <EmptyState title="No applications" description="Admission applications will appear here" illustration="inbox"
          action={{ label: "New Application", onClick: () => { resetForm(); setNewAppOpen(true); } }} />
      ) : (
        <DataTable
          data={apps} columns={columns} keyExtractor={r => r.id}
          emptyMessage="No applications match your filters"
          actions={(row) => (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" title="View details" onClick={() => setViewApp(row)}>
                <Eye className="h-4 w-4" />
              </Button>
              {row.status === "DRAFT" && (
                <Button size="sm" variant="outline" className="text-blue-600 border-blue-200" onClick={() => submitMutation.mutate(row.id)} disabled={submitMutation.isPending}>
                  <FileText className="h-4 w-4 mr-1" />Submit
                </Button>
              )}
              {(row.status === "SUBMITTED" || row.status === "UNDER_REVIEW" || row.status === "WAITLISTED") && (
                <Button size="sm" variant="outline" className="text-green-700 border-green-200" onClick={() => { setReviewApp(row); setReviewAction("APPROVED"); }}>
                  <CheckCircle className="h-4 w-4 mr-1" />Review
                </Button>
              )}
              {(row.status === "DRAFT" || row.status === "REJECTED") && (
                <Button size="sm" variant="ghost" className="text-red-500" onClick={() => setConfirmDelete(row.id)}>
                  <XCircle className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        />
      )}

      {/* Detail view dialog */}
      <Dialog open={!!viewApp} onOpenChange={o => !o && setViewApp(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Application — {viewApp?.applicationNo}</DialogTitle></DialogHeader>
          {viewApp && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-gray-500">Name</span><p className="font-medium">{viewApp.firstName} {viewApp.lastName}</p></div>
                <div><span className="text-gray-500">DOB</span><p className="font-medium">{viewApp.dateOfBirth ? new Date(viewApp.dateOfBirth).toLocaleDateString() : "—"}</p></div>
                <div><span className="text-gray-500">Gender</span><p className="font-medium">{viewApp.gender}</p></div>
                <div><span className="text-gray-500">Grade Applied</span><p className="font-medium">{viewApp.gradeLevel?.name ?? "—"}</p></div>
                <div><span className="text-gray-500">Academic Year</span><p className="font-medium">{viewApp.academicYear?.name ?? "—"}</p></div>
                <div><span className="text-gray-500">Status</span><StatusBadge status={statusVariant(viewApp.status)} label={viewApp.status.replace("_"," ")} /></div>
                {viewApp.phone && <div><span className="text-gray-500">Phone</span><p className="font-medium">{viewApp.phone}</p></div>}
                {viewApp.email && <div><span className="text-gray-500">Email</span><p className="font-medium">{viewApp.email}</p></div>}
                {viewApp.previousSchool && <div><span className="text-gray-500">Previous School</span><p className="font-medium">{viewApp.previousSchool}</p></div>}
              </div>
              {viewApp.parentRelations && viewApp.parentRelations.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Parent / Guardian</h4>
                  {viewApp.parentRelations.map(p => (
                    <div key={p.id} className="rounded border p-3 grid grid-cols-2 gap-2">
                      <div><span className="text-gray-500">Name</span><p className="font-medium">{p.firstName} {p.lastName}</p></div>
                      <div><span className="text-gray-500">Relationship</span><p className="font-medium">{p.relationship}</p></div>
                      <div><span className="text-gray-500">Phone</span><p className="font-medium">{p.phone}</p></div>
                      {p.email && <div><span className="text-gray-500">Email</span><p className="font-medium">{p.email}</p></div>}
                    </div>
                  ))}
                </div>
              )}
              {viewApp.reviewNotes && <div className="rounded bg-blue-50 p-3"><span className="text-gray-500">Review Notes</span><p>{viewApp.reviewNotes}</p></div>}
              {viewApp.rejectionReason && <div className="rounded bg-red-50 p-3"><span className="text-gray-500">Rejection Reason</span><p>{viewApp.rejectionReason}</p></div>}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Review dialog */}
      <Dialog open={!!reviewApp} onOpenChange={o => !o && setReviewApp(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Review Application — {reviewApp?.applicationNo}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Decision</label>
              <Select value={reviewAction} onValueChange={v => setReviewAction(v as ReviewAction)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="APPROVED">Approve</SelectItem>
                  <SelectItem value="REJECTED">Reject</SelectItem>
                  <SelectItem value="WAITLISTED">Waitlist</SelectItem>
                  <SelectItem value="CORRECTION_REQUESTED">Request Correction</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Notes</label>
              <Textarea value={reviewNotes} onChange={e => setReviewNotes(e.target.value)} placeholder="Optional notes for the applicant" rows={3} />
            </div>
            {reviewAction === "REJECTED" && (
              <div>
                <label className="text-sm font-medium mb-1 block text-red-600">Rejection Reason <span className="text-red-500">*</span></label>
                <Textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} placeholder="Reason for rejection (required)" rows={2} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewApp(null)}>Cancel</Button>
            <Button
              onClick={() => reviewApp && reviewMutation.mutate({ id: reviewApp.id, action: reviewAction, notes: reviewNotes, reason: rejectionReason })}
              disabled={reviewMutation.isPending || (reviewAction === "REJECTED" && !rejectionReason.trim())}
              className={reviewAction === "APPROVED" ? "bg-green-600 hover:bg-green-700" : reviewAction === "REJECTED" ? "bg-red-600 hover:bg-red-700" : ""}
            >
              {reviewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirm {reviewAction.replace("_"," ")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New application dialog */}
      <Dialog open={newAppOpen} onOpenChange={setNewAppOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Admission Application</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-5">
            <section>
              <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-500 mb-3">Student Information</h4>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-sm font-medium">First Name *</label><Input value={form.firstName} onChange={e => setForm(f => ({...f, firstName: e.target.value}))} required className="mt-1" /></div>
                <div><label className="text-sm font-medium">Last Name *</label><Input value={form.lastName} onChange={e => setForm(f => ({...f, lastName: e.target.value}))} required className="mt-1" /></div>
                <div><label className="text-sm font-medium">Date of Birth *</label><Input type="date" value={form.dateOfBirth} onChange={e => setForm(f => ({...f, dateOfBirth: e.target.value}))} required className="mt-1" /></div>
                <div>
                  <label className="text-sm font-medium">Gender *</label>
                  <Select value={form.gender} onValueChange={v => setForm(f => ({...f, gender: v}))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="MALE">Male</SelectItem><SelectItem value="FEMALE">Female</SelectItem></SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Grade Level *</label>
                  <Select value={form.gradeLevelId} onValueChange={v => setForm(f => ({...f, gradeLevelId: v}))}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Select grade" /></SelectTrigger>
                    <SelectContent>{((gradeLevelsData as any)?.data ?? []).map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><label className="text-sm font-medium">Phone</label><Input value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} className="mt-1" /></div>
                <div><label className="text-sm font-medium">Email</label><Input type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} className="mt-1" /></div>
                <div><label className="text-sm font-medium">Previous School</label><Input value={form.previousSchool} onChange={e => setForm(f => ({...f, previousSchool: e.target.value}))} className="mt-1" /></div>
                <div className="col-span-2"><label className="text-sm font-medium">Address</label><Input value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} className="mt-1" /></div>
              </div>
            </section>
            <section>
              <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-500 mb-3">Parent / Guardian</h4>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-sm font-medium">First Name *</label><Input value={form.parentFirstName} onChange={e => setForm(f => ({...f, parentFirstName: e.target.value}))} required className="mt-1" /></div>
                <div><label className="text-sm font-medium">Last Name *</label><Input value={form.parentLastName} onChange={e => setForm(f => ({...f, parentLastName: e.target.value}))} required className="mt-1" /></div>
                <div>
                  <label className="text-sm font-medium">Relationship</label>
                  <Select value={form.parentRelationship} onValueChange={v => setForm(f => ({...f, parentRelationship: v}))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>{["Father","Mother","Guardian","Uncle","Aunt","Grandparent","Other"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><label className="text-sm font-medium">Phone *</label><Input value={form.parentPhone} onChange={e => setForm(f => ({...f, parentPhone: e.target.value}))} required className="mt-1" /></div>
                <div className="col-span-2"><label className="text-sm font-medium">Email</label><Input type="email" value={form.parentEmail} onChange={e => setForm(f => ({...f, parentEmail: e.target.value}))} className="mt-1" /></div>
              </div>
            </section>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewAppOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Create Application
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmDelete} onOpenChange={o => !o && setConfirmDelete(null)}
        title="Delete Application" description="Permanently delete this application? This cannot be undone."
        confirmLabel="Delete" variant="danger"
        onConfirm={() => confirmDelete && deleteMutation.mutate(confirmDelete)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
