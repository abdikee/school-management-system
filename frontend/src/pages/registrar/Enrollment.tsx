import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge, ConfirmDialog } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { usersApi, academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { EnrollmentHistory } from "@/types/api";
import { Plus, Loader2 } from "lucide-react";

export function RegistrarEnrollment() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const queryClient = useQueryClient();
  const [yearFilter, setYearFilter] = useState("all");
  const [newEnrollOpen, setNewEnrollOpen] = useState(false);
  const [form, setForm] = useState({ studentId: "", academicYearId: "", gradeLevelId: "", classId: "" });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["enrollment-history-list", yearFilter],
    queryFn: () => usersApi.getEnrollmentHistory({ academicYearId: yearFilter !== "all" ? yearFilter : undefined, take: 100 }),
  });

  const { data: academicYearsData } = useQuery({
    queryKey: ["academic-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const { data: studentsData } = useQuery({
    queryKey: ["students-for-enrollment"],
    queryFn: () => usersApi.getStudents({ take: 200 }),
  });

  const { data: gradeLevelsData } = useQuery({
    queryKey: ["grade-levels-enrollment", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const { data: classesData } = useQuery({
    queryKey: ["classes-enrollment", form.gradeLevelId],
    queryFn: () => academicApi.getClasses({ gradeLevelId: form.gradeLevelId, take: 100 }),
    enabled: !!form.gradeLevelId,
  });

  const createMutation = useMutation({
    mutationFn: (d: any) => usersApi.createEnrollmentHistory(d),
    onSuccess: () => {
      toast.success("Student enrolled");
      queryClient.invalidateQueries({ queryKey: ["enrollment-history-list"] });
      setNewEnrollOpen(false);
      setForm({ studentId: "", academicYearId: "", gradeLevelId: "", classId: "" });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Enrollment failed"),
  });

  const columns: Column<EnrollmentHistory>[] = [
    {
      key: "student", header: "Student",
      render: (_, row) => {
        const u = (row as any).student?.user;
        return <div><div className="font-medium">{u?.firstName} {u?.lastName}</div><div className="text-xs text-gray-500">{(row as any).student?.studentId}</div></div>;
      },
    },
    { key: "gradeLevel", header: "Grade", render: (_, row) => (row as any).gradeLevel?.name ?? "—" },
    { key: "class", header: "Class", render: (_, row) => (row as any).class?.name ?? "—" },
    { key: "academicYear", header: "Academic Year", render: (_, row) => (row as any).academicYear?.name ?? "—" },
    { key: "enrolledAt", header: "Enrolled", render: v => new Date(v).toLocaleDateString() },
    { key: "exitedAt", header: "Exited", render: v => v ? new Date(v).toLocaleDateString() : "—" },
    {
      key: "status", header: "Status",
      render: v => <StatusBadge status={v === "ACTIVE" ? "active" : "inactive"} label={v} />,
    },
  ];

  if (isLoading) return <LoadingState message="Loading enrollments…" />;
  if (error) return <ErrorState message="Failed to load enrollment records" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrollment"
        description="Manage student class enrollments and enrollment history"
        action={
          <Button onClick={() => setNewEnrollOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />New Enrollment
          </Button>
        }
      />

      <div className="flex gap-3">
        <Select value={yearFilter} onValueChange={setYearFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="All Academic Years" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Years</SelectItem>
            {((academicYearsData as any)?.data ?? []).map((y: any) =>
              <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      {(data?.data ?? []).length === 0 ? (
        <EmptyState title="No enrollments" description="Enrollment records will appear here"
          illustration="users" action={{ label: "New Enrollment", onClick: () => setNewEnrollOpen(true) }} />
      ) : (
        <DataTable
          data={data?.data ?? []} columns={columns} keyExtractor={r => r.id}
          emptyMessage="No enrollment records found"
        />
      )}

      {/* New enrollment dialog */}
      <Dialog open={newEnrollOpen} onOpenChange={setNewEnrollOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Enroll Student</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Student *</label>
              <Select value={form.studentId} onValueChange={v => setForm(f => ({...f, studentId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>
                  {(studentsData?.data ?? []).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.user?.firstName} {s.user?.lastName} ({s.studentId})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Academic Year *</label>
              <Select value={form.academicYearId} onValueChange={v => setForm(f => ({...f, academicYearId: v}))}>
                <SelectTrigger><SelectValue placeholder="Select year" /></SelectTrigger>
                <SelectContent>
                  {((academicYearsData as any)?.data ?? []).map((y: any) =>
                    <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Grade Level *</label>
              <Select value={form.gradeLevelId} onValueChange={v => setForm(f => ({...f, gradeLevelId: v, classId: ""}))}>
                <SelectTrigger><SelectValue placeholder="Select grade" /></SelectTrigger>
                <SelectContent>
                  {((gradeLevelsData as any)?.data ?? []).map((g: any) =>
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Class</label>
              <Select value={form.classId} onValueChange={v => setForm(f => ({...f, classId: v}))} disabled={!form.gradeLevelId}>
                <SelectTrigger><SelectValue placeholder="Select class (optional)" /></SelectTrigger>
                <SelectContent>
                  {((classesData as any)?.data ?? []).map((c: any) =>
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewEnrollOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createMutation.mutate({ studentId: form.studentId, academicYearId: form.academicYearId, gradeLevelId: form.gradeLevelId, classId: form.classId || undefined })}
              disabled={!form.studentId || !form.academicYearId || !form.gradeLevelId || createMutation.isPending}
            >
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Enroll
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
