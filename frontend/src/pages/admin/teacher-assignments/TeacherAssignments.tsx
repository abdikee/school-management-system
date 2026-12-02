import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, BookOpen, Users, Building2, Calendar, Loader2, AlertCircle, BadgeCheck, Flag, CheckCircle, XCircle, FileText, History } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import {
  useTeacherAssignments,
  useCreateTeacherAssignment,
  useUpdateTeacherAssignment,
  useDeleteTeacherAssignment,
  useProposeTeacherAssignment,
  useApproveTeacherAssignment,
  useRejectTeacherAssignment,
  usePublishTeacherAssignment,
  useTeacherAssignmentHistory,
  useSubjects,
  useDepartments,
  useAcademicYears,
} from "@/hooks/useAcademic";
import { useTeachers } from "@/hooks/useUsers";
import type { TeacherAssignment, Teacher, Subject, Department, AcademicYear, AssignmentWorkflowStatus } from "@/types/api";

type AssignmentStatus = AssignmentWorkflowStatus;

interface TeacherAssignmentDisplay extends TeacherAssignment {
  teacherName: string;
  teacherQualification: string;
  teacherEmploymentStatus: string;
  subjectName: string;
  departmentName: string;
  academicYearName: string;
  isActiveStatus: string;
  workflowStatus: AssignmentStatus;
}

const getStatusBadge = (status: AssignmentStatus) => {
  const styles: Record<AssignmentStatus, string> = {
    DRAFT: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
    PROPOSED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    APPROVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    PUBLISHED: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  };
  const icons: Record<AssignmentStatus, React.ReactNode> = {
    DRAFT: <FileText className="h-3 w-3 mr-1" />,
    PROPOSED: <Flag className="h-3 w-3 mr-1" />,
    APPROVED: <CheckCircle className="h-3 w-3 mr-1" />,
    REJECTED: <XCircle className="h-3 w-3 mr-1" />,
    PUBLISHED: <BadgeCheck className="h-3 w-3 mr-1" />,
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status]}`}>
      {icons[status]}
      {status}
    </span>
  );
};

const getStatusActions = (status: AssignmentStatus) => {
  switch (status) {
    case "DRAFT":
      return ["propose"];
    case "PROPOSED":
      return ["approve", "reject"];
    case "APPROVED":
      return ["publish", "reject"];
    case "REJECTED":
      return ["propose"]; // Can re-propose after rejection
    case "PUBLISHED":
      return []; // Published assignments are immutable
    default:
      return [];
  }
};

const columns: Column<TeacherAssignmentDisplay>[] = [
  { key: "teacherName", header: "Teacher" },
  { key: "teacherQualification", header: "Qualification" },
  { key: "teacherEmploymentStatus", header: "Employment" },
  { key: "subjectName", header: "Subject" },
  { key: "departmentName", header: "Department" },
  { key: "academicYearName", header: "Academic Year" },
  {
    key: "workflowStatus",
    header: "Workflow Status",
    render: (value) => getStatusBadge(value),
  },
  {
    key: "isActiveStatus",
    header: "Active",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${value === "Active" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>
        {value}
      </span>
    ),
  },
];

export function AdminTeacherAssignmentsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const schoolId = user?.schoolId;

  // State for filters
  const [search, setSearch] = useState("");
  const [teacherFilter, setTeacherFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [academicYearFilter, setAcademicYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<TeacherAssignmentDisplay | null>(null);
  const [formData, setFormData] = useState({
    teacherId: "",
    subjectId: "",
    departmentId: "",
    academicYearId: "",
    isActive: true,
  });

  // Fetch data
  const { data: assignmentsData, isLoading: assignmentsLoading, refetch: refetchAssignments } = useTeacherAssignments({
    take: 100,
    ...(teacherFilter !== "all" && { teacherId: teacherFilter }),
    ...(departmentFilter !== "all" && { departmentId: departmentFilter }),
    ...(academicYearFilter !== "all" && { academicYearId: academicYearFilter }),
  });

  const { data: teachersData, isLoading: teachersLoading } = useTeachers({ take: 200 });
  const { data: subjectsData, isLoading: subjectsLoading } = useSubjects("", { take: 200 });
  const { data: departmentsData, isLoading: departmentsLoading } = useDepartments(schoolId || "", { take: 50 });
  const { data: academicYearsData, isLoading: academicYearsLoading } = useAcademicYears(schoolId || "", { take: 20 });

  // State for workflow & history
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [workflowDialogOpen, setWorkflowDialogOpen] = useState(false);
  const [workflowAction, setWorkflowAction] = useState<"propose" | "approve" | "reject" | "publish" | null>(null);
  const [workflowAssignment, setWorkflowAssignment] = useState<TeacherAssignmentDisplay | null>(null);
  const [workflowNotes, setWorkflowNotes] = useState("");
  const [historyAssignmentId, setHistoryAssignmentId] = useState<string>("");

  const { data: historyData, isLoading: historyLoading } = useTeacherAssignmentHistory(historyAssignmentId);

  const assignments: TeacherAssignmentDisplay[] = (assignmentsData?.data || []).map((assignment) => {
    const teacher = assignment.teacher || teachersData?.data?.find((t: Teacher) => t.id === assignment.teacherId);
    const subject = assignment.subject || subjectsData?.data?.find((s: Subject) => s.id === assignment.subjectId);
    const department = assignment.department || departmentsData?.data?.find((d: Department) => d.id === assignment.departmentId);
    const academicYear = assignment.academicYear || academicYearsData?.data?.find((ay: AcademicYear) => ay.id === assignment.academicYearId);
    const workflowStatus: AssignmentStatus = assignment.status || "DRAFT";

    return {
      ...assignment,
      teacherName: teacher?.user ? `${teacher.user.firstName} ${teacher.user.lastName}` : "Unknown Teacher",
      teacherQualification: teacher?.qualification || "—",
      teacherEmploymentStatus: teacher?.employmentStatus || "ACTIVE",
      subjectName: subject?.name || "All / Department",
      departmentName: department?.name || "Unknown Department",
      academicYearName: academicYear?.name || "Unknown Academic Year",
      isActiveStatus: assignment.isActive ? "Active" : "Inactive",
      workflowStatus,
    };
  });

  // Filter assignments
  const filteredAssignments = assignments.filter((a) => {
    const matchesSearch = a.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      a.subjectName.toLowerCase().includes(search.toLowerCase()) ||
      a.departmentName.toLowerCase().includes(search.toLowerCase());
    const matchesTeacher = teacherFilter === "all" || a.teacherId === teacherFilter;
    const matchesSubject = subjectFilter === "all" || a.subjectId === subjectFilter;
    const matchesDepartment = departmentFilter === "all" || a.departmentId === departmentFilter;
    const matchesAcademicYear = academicYearFilter === "all" || a.academicYearId === academicYearFilter;
    const matchesStatus = statusFilter === "all" || a.workflowStatus === statusFilter;
    return matchesSearch && matchesTeacher && matchesSubject && matchesDepartment && matchesAcademicYear && matchesStatus;
  });

  // Mutations
  const createMutation = useCreateTeacherAssignment();
  const updateMutation = useUpdateTeacherAssignment();
  const deleteMutation = useDeleteTeacherAssignment();
  const proposeMutation = useProposeTeacherAssignment();
  const approveMutation = useApproveTeacherAssignment();
  const rejectMutation = useRejectTeacherAssignment();
  const publishMutation = usePublishTeacherAssignment();

  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    proposeMutation.isPending ||
    approveMutation.isPending ||
    rejectMutation.isPending ||
    publishMutation.isPending;

  // Workflow action handlers
  const handleWorkflowAction = (action: "propose" | "approve" | "reject" | "publish", assignment: TeacherAssignmentDisplay) => {
    setWorkflowAction(action);
    setWorkflowAssignment(assignment);
    setWorkflowNotes("");
    setWorkflowDialogOpen(true);
  };

  const handleWorkflowSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workflowAssignment || !workflowAction) return;

    try {
      if (workflowAction === "propose") {
        await proposeMutation.mutateAsync({ id: workflowAssignment.id, notes: workflowNotes || undefined });
      } else if (workflowAction === "approve") {
        await approveMutation.mutateAsync({ id: workflowAssignment.id, notes: workflowNotes || undefined });
      } else if (workflowAction === "reject") {
        await rejectMutation.mutateAsync({ id: workflowAssignment.id, reason: workflowNotes.trim() });
      } else if (workflowAction === "publish") {
        await publishMutation.mutateAsync({ id: workflowAssignment.id, notes: workflowNotes || undefined });
      }

      const actionLabels: Record<"propose" | "approve" | "reject" | "publish", string> = {
        propose: "proposed",
        approve: "approved",
        reject: "rejected",
        publish: "published",
      };

      toast("Assignment updated", { description: `Assignment has been ${actionLabels[workflowAction]}.` });
      setWorkflowDialogOpen(false);
      setWorkflowAssignment(null);
      setWorkflowAction(null);
      setWorkflowNotes("");
      refetchAssignments();
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to update assignment workflow." });
    }
  };

  const handleWorkflowCancel = () => {
    setWorkflowDialogOpen(false);
    setWorkflowAssignment(null);
    setWorkflowAction(null);
    setWorkflowNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingAssignment) {
        await updateMutation.mutateAsync({ id: editingAssignment.id, data: formData });
        toast("Assignment updated", { description: "Teacher assignment has been updated successfully." });
      } else {
        await createMutation.mutateAsync(formData);
        toast("Assignment created", { description: "New teacher assignment added successfully." });
      }
      setIsDialogOpen(false);
      resetForm();
      refetchAssignments();
    } catch (error) {
      toast("Error", { description: "Failed to save assignment. Please try again." });
    }
  };

  const resetForm = () => {
    setFormData({ teacherId: "", subjectId: "", departmentId: "", academicYearId: "", isActive: true });
    setEditingAssignment(null);
  };

  const handleEdit = (assignment: TeacherAssignmentDisplay) => {
    setEditingAssignment(assignment);
    setFormData({
      teacherId: assignment.teacherId,
      subjectId: assignment.subjectId || "",
      departmentId: assignment.departmentId,
      academicYearId: assignment.academicYearId,
      isActive: assignment.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (assignment: TeacherAssignmentDisplay) => {
    if (confirm(`Are you sure you want to delete this assignment for ${assignment.teacherName}?`)) {
      try {
        await deleteMutation.mutateAsync(assignment.id);
        toast("Assignment deleted", { description: "Teacher assignment has been removed." });
        refetchAssignments();
      } catch (error) {
        toast("Error", { description: "Failed to delete assignment. Please try again." });
      }
    }
  };

  // Build options for selects
  const teacherOptions = (teachersData?.data || []).map((t: Teacher) => ({
    value: t.id,
    label: t.user ? `${t.user.firstName} ${t.user.lastName}` : "Unknown Teacher",
  }));

  const subjectOptions = (subjectsData?.data || []).map((s: Subject) => ({
    value: s.id,
    label: s.name,
  }));

  const departmentOptions = (departmentsData?.data || []).map((d: Department) => ({
    value: d.id,
    label: d.name,
  }));

  const academicYearOptions = (academicYearsData?.data || []).map((ay: AcademicYear) => ({
    value: ay.id,
    label: ay.name,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Assignments"
        description="Manage teacher-department-subject assignments for academic years"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={isMutating}>
                <Plus className="h-4 w-4 mr-2" />
                Add Assignment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingAssignment ? "Edit Assignment" : "Add Teacher Assignment"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {(createMutation.isError || updateMutation.isError) && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4 mr-1 inline" />
                    Failed to save. Please check your inputs and try again.
                  </div>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Teacher"
                    name="teacherId"
                    as="select"
                    value={formData.teacherId}
                    onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                    required
                    options={teacherOptions}
                    icon={<Users className="h-4 w-4" />}
                    disabled={teachersLoading}
                  />
                  <FormField
                    label="Subject"
                    name="subjectId"
                    as="select"
                    value={formData.subjectId}
                    onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}
                    required
                    options={subjectOptions}
                    icon={<BookOpen className="h-4 w-4" />}
                    disabled={subjectsLoading}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Department"
                    name="departmentId"
                    as="select"
                    value={formData.departmentId}
                    onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                    required
                    options={departmentOptions}
                    icon={<Building2 className="h-4 w-4" />}
                    disabled={departmentsLoading}
                  />
                  <FormField
                    label="Academic Year"
                    name="academicYearId"
                    as="select"
                    value={formData.academicYearId}
                    onChange={(e) => setFormData({ ...formData, academicYearId: e.target.value })}
                    required
                    options={academicYearOptions}
                    icon={<Calendar className="h-4 w-4" />}
                    disabled={academicYearsLoading}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Active"
                    name="isActive"
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    icon={<BadgeCheck className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isMutating}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isMutating}>
                    {isMutating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Saving...
                      </>
                    ) : editingAssignment ? (
                      "Update"
                    ) : (
                      "Create"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search assignments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={teacherFilter} onValueChange={setTeacherFilter} disabled={teachersLoading}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={teachersLoading ? "Loading..." : "All Teachers"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teachers</SelectItem>
                {teacherOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={subjectFilter} onValueChange={setSubjectFilter} disabled={subjectsLoading}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={subjectsLoading ? "Loading..." : "All Subjects"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjectOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter} disabled={departmentsLoading}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={departmentsLoading ? "Loading..." : "All Departments"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departmentOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={academicYearFilter} onValueChange={setAcademicYearFilter} disabled={academicYearsLoading}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={academicYearsLoading ? "Loading..." : "All Academic Years"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Academic Years</SelectItem>
                {academicYearOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="PROPOSED">Proposed</SelectItem>
                <SelectItem value="APPROVED">Approved</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
                <SelectItem value="PUBLISHED">Published</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {assignmentsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        ) : filteredAssignments.length === 0 ? (
          <div className="p-12 text-center text-gray-500 dark:text-gray-400">
            No teacher assignments found
          </div>
        ) : (
          <DataTable
            data={filteredAssignments}
            columns={columns}
            keyExtractor={(r: any) => r.id}
            actions={(row) => {
              const availableActions = getStatusActions(row.workflowStatus);
              const actionComponents: React.ReactNode[] = [];

              // Standard actions (only for non-published assignments)
              if (row.workflowStatus !== "PUBLISHED") {
                actionComponents.push(
                  <Button
                    key="edit"
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(row)}
                  >
                    <Edit className="h-4 w-4" />
                    Edit
                  </Button>
                );
                actionComponents.push(
                  <Button
                    key="delete"
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(row)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                );
              }

              // Workflow actions
              if (availableActions.includes("propose")) {
                actionComponents.push(
                  <Button
                    key="propose"
                    variant="outline"
                    size="sm"
                    onClick={() => handleWorkflowAction("propose", row)}
                  >
                    <Flag className="h-4 w-4" />
                    Propose
                  </Button>
                );
              }
              if (availableActions.includes("approve")) {
                actionComponents.push(
                  <Button
                    key="approve"
                    variant="default"
                    size="sm"
                    onClick={() => handleWorkflowAction("approve", row)}
                  >
                    <CheckCircle className="h-4 w-4" />
                    Approve
                  </Button>
                );
              }
              if (availableActions.includes("reject")) {
                actionComponents.push(
                  <Button
                    key="reject"
                    variant="destructive"
                    size="sm"
                    onClick={() => handleWorkflowAction("reject", row)}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                );
              }
              if (availableActions.includes("publish")) {
                actionComponents.push(
                  <Button
                    key="publish"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleWorkflowAction("publish", row)}
                  >
                    <BadgeCheck className="h-4 w-4" />
                    Publish
                  </Button>
                );
              }

              actionComponents.push(
                <Button
                  key="history"
                  variant="ghost"
                  size="sm"
                  onClick={() => setHistoryAssignmentId(row.id)}
                >
                  <History className="h-4 w-4" />
                  History
                </Button>
              );

              return <div className="flex items-center gap-1 flex-wrap">{actionComponents}</div>;
            }}
          />
        )}

      </div>

      {/* Workflow Action Dialog */}
      <Dialog open={workflowDialogOpen} onOpenChange={setWorkflowDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {workflowAction === "propose" && "Propose Assignment"}
              {workflowAction === "approve" && "Approve Assignment"}
              {workflowAction === "reject" && "Reject Assignment"}
              {workflowAction === "publish" && "Publish Assignment"}
            </DialogTitle>
            <DialogDescription>
              {workflowAssignment && (
                <>
                  <span className="block font-medium">{workflowAssignment.teacherName}</span>
                  <span className="block text-sm text-gray-500">
                    {workflowAssignment.subjectName} - {workflowAssignment.departmentName} ({workflowAssignment.academicYearName})
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleWorkflowSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Notes (Required for rejection, optional otherwise)
              </label>
              <textarea
                value={workflowNotes}
                onChange={(e) => setWorkflowNotes(e.target.value)}
                rows={4}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                required={workflowAction === "reject"}
                placeholder={workflowAction === "reject" ? "Please provide a reason for rejection..." : "Optional notes..."}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleWorkflowCancel} disabled={isMutating}>
                Cancel
              </Button>
              <Button type="submit" disabled={isMutating || (workflowAction === "reject" && !workflowNotes.trim())}>
                {workflowAction === "propose" && "Propose"}
                {workflowAction === "approve" && "Approve"}
                {workflowAction === "reject" && "Reject"}
                {workflowAction === "publish" && "Publish"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assignment History Dialog */}
      <Dialog open={!!historyAssignmentId} onOpenChange={(open) => !open && setHistoryAssignmentId("")}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assignment History</DialogTitle>
            <DialogDescription>Audit trail of status transitions for this assignment</DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-green-600" />
            </div>
          ) : !historyData || historyData.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">No workflow history recorded yet.</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {historyData.map((item) => (
                <div key={item.id} className="rounded-md border p-3 text-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {item.previousStatus ? `${item.previousStatus} → ${item.newStatus}` : item.newStatus}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {item.reason && <p className="text-gray-600 dark:text-gray-300">{item.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}