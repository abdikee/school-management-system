import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, BookOpen, GraduationCap, Award, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useSubjects, useCreateSubject, useUpdateSubject, useDeleteSubject } from "@/hooks/useAcademic";
import type { Subject } from "@/types/api";

const columns: Column<Subject>[] = [
  {
    key: "name",
    header: "Subject",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.code} • {row.credits} credits</div>
      </div>
    ),
  },
  { key: "gradeLevelName", header: "Grade Level" },
  { key: "departmentName", header: "Department" },
  {
    key: "isCore",
    header: "Type",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${value ? "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>
        {value ? "Core" : "Elective"}
      </span>
    ),
  },
  {
    key: "isActive",
    header: "Status",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${value ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>
        {value ? "Active" : "Inactive"}
      </span>
    ),
  },
];

export function AdminSubjectsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    gradeLevelId: "",
    departmentId: "",
    isCore: true,
    credits: 4,
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch grade levels for the filter and form
  const gradeLevelOptions = [
    { value: "", label: "Select Grade Level" },
    { value: "1", label: "Grade 9" },
    { value: "2", label: "Grade 10" },
    { value: "3", label: "Grade 11" },
    { value: "4", label: "Grade 12" },
  ];

  const departmentOptions = [
    { value: "", label: "Select Department" },
    { value: "1", label: "Languages" },
    { value: "2", label: "Mathematics" },
    { value: "3", label: "Natural Sciences" },
    { value: "4", label: "Social Sciences" },
    { value: "5", label: "Technology" },
    { value: "6", label: "Arts & Physical Education" },
  ];

  // Fetch subjects for selected grade level
  const { data: subjectsResponse, isLoading, error, refetch } = useSubjects(gradeFilter && gradeFilter !== "all" ? gradeFilter : "");
  const createMutation = useCreateSubject();
  const updateMutation = useUpdateSubject();
  const deleteMutation = useDeleteSubject();

  const subjects = subjectsResponse?.data || [];
  const total = subjectsResponse?.meta?.total || subjects.length;

  const filteredSubjects = subjects.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    const matchesDept = deptFilter === "all" || s.departmentId === deptFilter;
    const matchesType = typeFilter === "all" || (typeFilter === "core" && s.isCore) || (typeFilter === "elective" && !s.isCore);
    return matchesSearch && matchesDept && matchesType;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeFilter || gradeFilter === "all") {
      toast("Error", { description: "Please select a grade level first." });
      return;
    }
    if (!formData.gradeLevelId) {
      toast("Error", { description: "Please select a grade level." });
      return;
    }
    if (!formData.departmentId) {
      toast("Error", { description: "Please select a department." });
      return;
    }

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        code: formData.code.toUpperCase(),
        description: "",
        isCore: formData.isCore,
        credits: formData.credits,
        isActive: formData.isActive,
      };
      if (editingSubject) {
        await updateMutation.mutateAsync({ id: editingSubject.id, data: submitData });
        toast("Subject updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ gradeLevelId: formData.gradeLevelId, data: submitData });
        toast("Subject created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save subject" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", gradeLevelId: "", departmentId: "", isCore: true, credits: 4, isActive: true });
    setEditingSubject(null);
  };

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormData({
      name: subject.name,
      code: subject.code,
      gradeLevelId: subject.gradeLevelId,
      departmentId: subject.departmentId || "",
      isCore: subject.isCore,
      credits: subject.credits,
      isActive: subject.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (subject: Subject) => {
    if (confirm(`Are you sure you want to delete ${subject.name}?`)) {
      try {
        await deleteMutation.mutateAsync(subject.id);
        toast("Subject deleted", { description: `${subject.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete subject" });
      }
    }
  };

  if (!schoolId) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <div className="text-red-500">No school ID found. Please contact your administrator.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        description="Manage subjects, codes, credits, and department assignments"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={!gradeFilter || gradeFilter === "all"}>
                <Plus className="h-4 w-4 mr-2" />
                Add Subject
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingSubject ? "Edit Subject" : "Add Subject"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Subject Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Mathematics"
                    icon={<BookOpen className="h-4 w-4" />}
                  />
                  <FormField
                    label="Subject Code"
                    name="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                    placeholder="e.g., MAT"
                    maxLength={10}
                    icon={<BookOpen className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Grade Level"
                    name="gradeLevelId"
                    as="select"
                    value={formData.gradeLevelId}
                    onChange={(e) => setFormData({ ...formData, gradeLevelId: e.target.value })}
                    required
                    options={gradeLevelOptions}
                    icon={<GraduationCap className="h-4 w-4" />}
                    disabled={!!editingSubject}
                  />
                  <FormField
                    label="Department"
                    name="departmentId"
                    as="select"
                    value={formData.departmentId}
                    onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                    required
                    options={departmentOptions}
                    icon={<Award className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <FormField
                    label="Type"
                    name="isCore"
                    as="select"
                    value={formData.isCore.toString()}
                    onChange={(e) => setFormData({ ...formData, isCore: e.target.value === "true" })}
                    required
                    options={[
                      { value: "true", label: "Core" },
                      { value: "false", label: "Elective" },
                    ]}
                    icon={<BookOpen className="h-4 w-4" />}
                  />
                  <FormField
                    label="Credits"
                    name="credits"
                    type="number"
                    value={formData.credits}
                    onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) })}
                    required
                    min={1}
                    max={6}
                    icon={<Award className="h-4 w-4" />}
                  />
                  <FormField
                    label="Status"
                    name="isActive"
                    as="select"
                    value={formData.isActive.toString()}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.value === "true" })}
                    required
                    options={[
                      { value: "true", label: "Active" },
                      { value: "false", label: "Inactive" },
                    ]}
                    icon={<BookOpen className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting || !gradeFilter || gradeFilter === "all"}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingSubject ? "Update" : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search subjects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={gradeFilter} onValueChange={setGradeFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Grades" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Grades</SelectItem>
                <SelectItem value="1">Grade 9</SelectItem>
                <SelectItem value="2">Grade 10</SelectItem>
                <SelectItem value="3">Grade 11</SelectItem>
                <SelectItem value="4">Grade 12</SelectItem>
              </SelectContent>
            </Select>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                <SelectItem value="1">Languages</SelectItem>
                <SelectItem value="2">Mathematics</SelectItem>
                <SelectItem value="3">Natural Sciences</SelectItem>
                <SelectItem value="4">Social Sciences</SelectItem>
                <SelectItem value="5">Technology</SelectItem>
                <SelectItem value="6">Arts & PE</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="core">Core</SelectItem>
                <SelectItem value="elective">Elective</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredSubjects}
          columns={columns}
          keyExtractor={(row) => row.id}
          actions={(row) => (
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => handleEdit(row)} disabled={isLoading || isSubmitting}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="destructive" size="sm" onClick={() => handleDelete(row)} disabled={isLoading || isSubmitting}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
          pagination={{
            page: 1,
            pageSize: 10,
            total,
            onPageChange: () => {},
            onPageSizeChange: () => {},
            pageSizeOptions: [10, 25, 50, 100],
          }}
          emptyMessage={isLoading ? "Loading..." : "No subjects found. Select a grade level to view subjects."}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load subjects: {error.message}
        </div>
      )}
    </div>
  );
}