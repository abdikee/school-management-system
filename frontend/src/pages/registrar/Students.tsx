import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { usersApi, academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import type { Student } from "@/types/api";
import { Eye, Search } from "lucide-react";

export function RegistrarStudents() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";
  const [search, setSearch] = useState("");
  const [gradeLevelFilter, setGradeLevelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewStudent, setViewStudent] = useState<Student | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["registrar-students", search, gradeLevelFilter, statusFilter],
    queryFn: () => usersApi.getStudents({
      take: 100,
      search: search || undefined,
      gradeLevelId: gradeLevelFilter !== "all" ? gradeLevelFilter : undefined,
    }),
  });

  const { data: gradeLevelsData } = useQuery({
    queryKey: ["grade-levels-for-students", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const { data: guardianData, isLoading: guardianLoading } = useQuery({
    queryKey: ["guardians", viewStudent?.id],
    queryFn: () => usersApi.getGuardianLinks(viewStudent!.id),
    enabled: !!viewStudent,
  });

  const { data: enrollmentData } = useQuery({
    queryKey: ["enrollment-history", viewStudent?.id],
    queryFn: () => usersApi.getEnrollmentHistory({ studentId: viewStudent!.id }),
    enabled: !!viewStudent,
  });

  const columns: Column<Student>[] = [
    { key: "studentId", header: "Student ID", sortable: true, render: v => <span className="font-mono text-xs font-medium">{v}</span> },
    {
      key: "user", header: "Name", sortable: true,
      render: (_, row) => (
        <div>
          <div className="font-medium">{(row as any).user?.firstName} {(row as any).user?.lastName}</div>
          <div className="text-xs text-gray-500">{(row as any).user?.email}</div>
        </div>
      ),
    },
    { key: "gradeLevel", header: "Grade", render: (_, row) => (row as any).gradeLevel?.name ?? (row as any).class?.gradeLevel?.name ?? "—" },
    { key: "class", header: "Class", render: (_, row) => (row as any).class?.name ?? "—" },
    { key: "enrollmentDate", header: "Enrolled", render: v => v ? new Date(v).toLocaleDateString() : "—" },
    {
      key: "status", header: "Status",
      render: (_, row) => {
        const status = (row as any).user?.status ?? "ACTIVE";
        return <StatusBadge status={status === "ACTIVE" ? "active" : "inactive"} label={status} />;
      },
    },
  ];

  const students = (data?.data ?? []).filter(s => {
    if (statusFilter === "all") return true;
    return ((s as any).user?.status ?? "ACTIVE") === statusFilter;
  });

  if (isLoading) return <LoadingState message="Loading students…" />;
  if (error) return <ErrorState message="Failed to load students" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Enrolled Students" description="All currently enrolled students and their records" />

      <div className="flex flex-wrap gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder="Search by name or ID…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-64" />
        </div>
        <Select value={gradeLevelFilter} onValueChange={setGradeLevelFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="All Grades" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {((gradeLevelsData as any)?.data ?? []).map((g: any) =>
              <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {students.length === 0 ? (
        <EmptyState title="No students found" description="Enrolled students will appear here" illustration="users" />
      ) : (
        <DataTable
          data={students} columns={columns} keyExtractor={r => r.id}
          emptyMessage="No students match your filters"
          actions={row => (
            <Button size="sm" variant="ghost" onClick={() => setViewStudent(row)}>
              <Eye className="h-4 w-4" />
            </Button>
          )}
        />
      )}

      {/* Student detail dialog */}
      <Dialog open={!!viewStudent} onOpenChange={o => !o && setViewStudent(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{(viewStudent as any)?.user?.firstName} {(viewStudent as any)?.user?.lastName}</DialogTitle>
          </DialogHeader>
          {viewStudent && (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-gray-500">Student ID</span><p className="font-medium font-mono">{viewStudent.studentId}</p></div>
                <div><span className="text-gray-500">Email</span><p className="font-medium">{(viewStudent as any).user?.email ?? "—"}</p></div>
                <div><span className="text-gray-500">Date of Birth</span><p className="font-medium">{viewStudent.dateOfBirth ? new Date(viewStudent.dateOfBirth).toLocaleDateString() : "—"}</p></div>
                <div><span className="text-gray-500">Gender</span><p className="font-medium">{viewStudent.gender}</p></div>
                <div><span className="text-gray-500">Grade</span><p className="font-medium">{(viewStudent as any).gradeLevel?.name ?? (viewStudent as any).class?.gradeLevel?.name ?? "—"}</p></div>
                <div><span className="text-gray-500">Class</span><p className="font-medium">{(viewStudent as any).class?.name ?? "—"}</p></div>
                <div><span className="text-gray-500">Address</span><p className="font-medium">{viewStudent.address ?? "—"}</p></div>
                <div><span className="text-gray-500">Status</span><StatusBadge status={(viewStudent as any).user?.status === "ACTIVE" ? "active" : "inactive"} label={(viewStudent as any).user?.status ?? "ACTIVE"} /></div>
              </div>

              {/* Guardians */}
              <div>
                <h4 className="font-semibold mb-2">Guardians</h4>
                {guardianLoading ? <p className="text-gray-400 text-xs">Loading…</p> : (guardianData ?? []).length === 0 ? (
                  <p className="text-gray-400 text-xs">No guardians linked</p>
                ) : (
                  <div className="space-y-2">
                    {(guardianData ?? []).map((g: any) => (
                      <div key={g.id} className="rounded border p-3 flex items-start justify-between">
                        <div>
                          <p className="font-medium">{g.parent?.user?.firstName} {g.parent?.user?.lastName}</p>
                          <p className="text-xs text-gray-500">{g.relationship} · {g.parent?.user?.email}</p>
                        </div>
                        <StatusBadge status={g.isVerified ? "approved" : "pending"} label={g.isVerified ? "Verified" : "Unverified"} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Enrollment history */}
              <div>
                <h4 className="font-semibold mb-2">Enrollment History</h4>
                {(enrollmentData?.data ?? []).length === 0 ? (
                  <p className="text-gray-400 text-xs">No enrollment records</p>
                ) : (
                  <div className="space-y-2">
                    {(enrollmentData?.data ?? []).map((e: any) => (
                      <div key={e.id} className="rounded border p-3 flex items-start justify-between">
                        <div>
                          <p className="font-medium">{e.academicYear?.name} — {e.gradeLevel?.name}</p>
                          <p className="text-xs text-gray-500">Class: {e.class?.name ?? "Not assigned"} · Enrolled: {new Date(e.enrolledAt).toLocaleDateString()}</p>
                        </div>
                        <StatusBadge status={e.status === "ACTIVE" ? "active" : "inactive"} label={e.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
