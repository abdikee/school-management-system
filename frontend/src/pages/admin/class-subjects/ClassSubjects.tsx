import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Users, BookOpen, GraduationCap, Loader2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useClasses, useClassSubjects, useAssignSubjectToClass, useUpdateClassSubject, useRemoveSubjectFromClass, useSubjects, useGradeLevels } from "@/hooks/useAcademic";
import { useTeachers } from "@/hooks/useUsers";
import type { Class, Teacher, Subject, GradeLevel, PaginatedResponse } from "@/types/api";

interface ClassSubjectDisplay {
  id: string;
  classId: string;
  className: string;
  gradeLevelName: string;
  subjectId: string;
  subjectName: string;
  teacherId?: string;
  teacherName: string;
}

const columns: Column<ClassSubjectDisplay>[] = [
  { key: "className", header: "Class" },
  { key: "gradeLevelName", header: "Grade" },
  { key: "subjectName", header: "Subject" },
  { key: "teacherName", header: "Teacher" },
];

export function AdminClassSubjectsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const schoolId = user?.schoolId;

  // State for filters and form
  const [search, setSearch] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<ClassSubjectDisplay | null>(null);
  const [formData, setFormData] = useState({
    classId: "",
    subjectId: "",
    teacherId: "",
  });

  // Fetch classes
  const { data: classesData, isLoading: classesLoading } = useClasses({ take: 200 });

  // Fetch class subjects when a class is selected
  const { data: classSubjectsData, isLoading: subjectsLoading, refetch: refetchSubjects } = useClassSubjects(
    selectedClassId
  );

  // Fetch teachers for dropdown
  const { data: teachersData, isLoading: teachersLoading } = useTeachers({ take: 200 });

  // Fetch subjects for dropdown (need a grade level - we'll use the first one)
  const firstGradeLevelId = classesData?.data?.[0]?.gradeLevelId || "";
  const { data: subjectsData, isLoading: allSubjectsLoading } = useSubjects(firstGradeLevelId, { take: 200 });

  // Fetch grade levels for display
  const { data: gradeLevelsData, isLoading: gradeLevelsLoading } = useGradeLevels(schoolId || "", { take: 20 });

  // Transform class subjects to include display names
  const classSubjects: ClassSubjectDisplay[] = (classSubjectsData || []).map((cs: any) => {
    const cls = classesData?.data?.find((c: Class) => c.id === cs.classId);
    const subject = subjectsData?.data?.find((s: Subject) => s.id === cs.subjectId);
    const teacher = teachersData?.data?.find((t: Teacher) => t.id === cs.teacherId);
    const gradeLevel = gradeLevelsData?.data?.find((g: GradeLevel) => g.id === cls?.gradeLevelId);

    return {
      id: cs.id,
      classId: cs.classId,
      className: cls?.name || "Unknown Class",
      gradeLevelName: gradeLevel?.name || "Unknown Grade",
      subjectId: cs.subjectId,
      subjectName: subject?.name || "Unknown Subject",
      teacherId: cs.teacherId,
      teacherName: cs.teacherId && teacher?.user
        ? `${teacher.user.firstName} ${teacher.user.lastName}`
        : "Unassigned",
    };
  });

  // Filter class subjects
  const filteredSubjects = classSubjects.filter((cs) => {
    const matchesSearch = cs.className.toLowerCase().includes(search.toLowerCase()) ||
      cs.subjectName.toLowerCase().includes(search.toLowerCase()) ||
      cs.teacherName.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  // Mutations
  const assignMutation = useAssignSubjectToClass();
  const updateMutation = useUpdateClassSubject();
  const removeMutation = useRemoveSubjectFromClass();

  const isMutating = assignMutation.isPending || updateMutation.isPending || removeMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingSubject) {
        // Update - use updateClassSubject with the classSubject id
        await updateMutation.mutateAsync({ id: editingSubject.id, data: formData });
        toast("Subject updated", { description: "Class subject assignment has been updated." });
      } else {
        // Create - use assignSubjectToClass
        await assignMutation.mutateAsync({ classId: formData.classId, data: { subjectId: formData.subjectId, teacherId: formData.teacherId || undefined } });
        toast("Subject assigned", { description: "Subject has been assigned to the class." });
      }
      setIsDialogOpen(false);
      resetForm();
      refetchSubjects();
    } catch (error) {
      toast("Error", { description: "Failed to save assignment. Please try again." });
    }
  };

  const resetForm = () => {
    setFormData({ classId: selectedClassId, subjectId: "", teacherId: "" });
    setEditingSubject(null);
  };

  const handleEdit = (subject: ClassSubjectDisplay) => {
    setEditingSubject(subject);
    setFormData({
      classId: subject.classId,
      subjectId: subject.subjectId,
      teacherId: subject.teacherId || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (subject: ClassSubjectDisplay) => {
    if (confirm(`Are you sure you want to remove ${subject.subjectName} from ${subject.className}?`)) {
      try {
        await removeMutation.mutateAsync({ classId: subject.classId, subjectId: subject.subjectId });
        toast("Subject removed", { description: `${subject.subjectName} has been removed from ${subject.className}.` });
        refetchSubjects();
      } catch (error) {
        toast("Error", { description: "Failed to remove subject. Please try again." });
      }
    }
  };

  // Build options for selects
  const classOptions = (classesData?.data || []).map((c: Class) => {
    const gradeLevel = gradeLevelsData?.data?.find((g: GradeLevel) => g.id === c.gradeLevelId);
    return {
      value: c.id,
      label: `${c.name} (${gradeLevel?.name || "Unknown Grade"})`,
    };
  });

  const subjectOptions = (subjectsData?.data || []).map((s: Subject) => ({
    value: s.id,
    label: s.name,
  }));

  const teacherOptions = (teachersData?.data || []).map((t: Teacher) => ({
    value: t.id,
    label: t.user ? `${t.user.firstName} ${t.user.lastName}` : "Unknown Teacher",
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Class Subject Assignments"
        description="Manage which subjects are taught in each class and by which teacher"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={isMutating || !selectedClassId}>
                <Plus className="h-4 w-4 mr-2" />
                Add Subject
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingSubject ? "Edit Subject Assignment" : "Add Subject to Class"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {(assignMutation.isError || updateMutation.isError) && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4 mr-1 inline" />
                    Failed to save. Please check your inputs and try again.
                  </div>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Class"
                    name="classId"
                    as="select"
                    value={formData.classId}
                    onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                    required
                    options={classOptions}
                    icon={<GraduationCap className="h-4 w-4" />}
                    disabled={classesLoading || !!editingSubject}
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
                    disabled={allSubjectsLoading || !!editingSubject}
                  />
                </div>
                <FormField
                  label="Teacher (Optional)"
                  name="teacherId"
                  as="select"
                  value={formData.teacherId}
                  onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                  options={[
                    { value: "", label: "No teacher assigned" },
                    ...teacherOptions,
                  ]}
                  icon={<Users className="h-4 w-4" />}
                  disabled={teachersLoading}
                />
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
                    ) : editingSubject ? (
                      "Update"
                    ) : (
                      "Assign"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Class Selector */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Select Class:</label>
          <Select value={selectedClassId} onValueChange={setSelectedClassId} disabled={classesLoading}>
            <SelectTrigger className="w-72">
              <SelectValue placeholder={classesLoading ? "Loading..." : "Select a class..."} />
            </SelectTrigger>
            <SelectContent>
              {classOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedClassId && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {classSubjects.length} subject(s) assigned
            </span>
          )}
        </div>
      </div>

      {/* Subjects Table */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search subjects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
        {!selectedClassId ? (
          <div className="p-12 text-center text-gray-500 dark:text-gray-400">
            Please select a class to view and manage its subject assignments
          </div>
        ) : subjectsLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        ) : filteredSubjects.length === 0 ? (
          <div className="p-12 text-center text-gray-500 dark:text-gray-400">
            No subjects assigned to this class yet. Click "Add Subject" to assign subjects.
          </div>
        ) : (
          <DataTable
            data={filteredSubjects}
            columns={columns}
            keyExtractor={(r: any) => r.id}
            actions={[
              { label: "Edit", icon: <Edit className="h-4 w-4" />, onClick: handleEdit },
              { label: "Remove", icon: <Trash2 className="h-4 w-4" />, onClick: handleDelete, variant: "destructive" },
            ]}
          />
        )}
      </div>
    </div>
  );
}