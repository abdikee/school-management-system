import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Users, GraduationCap, GitBranch, Building2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useClasses, useCreateClass, useUpdateClass, useDeleteClass } from "@/hooks/useAcademic";
import { useTeachers } from "@/hooks/useUsers";
import type { Class, Teacher } from "@/types/api";

const columns: Column<Class>[] = [
  {
    key: "name",
    header: "Class",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.gradeLevel?.name || `Grade ${row.gradeLevelId}`}{row.streamName ? ` • ${row.streamName}` : ""}</div>
      </div>
    ),
  },
  { key: "academicYear?.name", header: "Academic Year" },
  { key: "homeroomTeacher?.user?.firstName", header: "Homeroom Teacher" },
  {
    key: "_count?.students",
    header: "Enrollment",
    render: (value, row) => {
      const current = row._count?.students || value || 0;
      const capacity = row.capacity || 45;
      return (
        <div>
          <div className="font-medium">{current} / {capacity}</div>
          <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
            <div
              className="bg-blue-600 h-1.5 rounded-full"
              style={{ width: `${Math.min((current / capacity) * 100, 100)}%` }}
            />
          </div>
        </div>
      );
    },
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

export function AdminClassesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [streamFilter, setStreamFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    gradeLevelId: "",
    streamId: "",
    homeroomTeacherId: "",
    capacity: 45,
    academicYearId: "",
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch academic years for the filter and form
  const academicYearOptions = [
    { value: "", label: "Select Academic Year" },
    { value: "1", label: "2024-2025" },
    { value: "2", label: "2023-2024" },
    { value: "3", label: "2025-2026" },
  ];

  const gradeLevelOptions = [
    { value: "", label: "Select Grade Level" },
    { value: "1", label: "Grade 9" },
    { value: "2", label: "Grade 10" },
    { value: "3", label: "Grade 11" },
    { value: "4", label: "Grade 12" },
  ];

  const streamOptions = [
    { value: "", label: "None (Grades 9-10)" },
    { value: "1", label: "Natural Science" },
    { value: "2", label: "Social Science" },
  ];

  // Fetch classes with filters
  const { data: classesResponse, isLoading, error, refetch } = useClasses({
    gradeLevelId: gradeFilter && gradeFilter !== "all" ? gradeFilter : undefined,
    academicYearId: yearFilter && yearFilter !== "all" ? yearFilter : undefined,
    search: search || undefined,
  });
  const createMutation = useCreateClass();
  const updateMutation = useUpdateClass();
  const deleteMutation = useDeleteClass();

  // Fetch teachers for homeroom teacher dropdown
  const { data: teachersData, isLoading: teachersLoading } = useTeachers({ take: 200 });

  const classes = classesResponse?.data || [];
  const total = classesResponse?.meta?.total || classes.length;

  const filteredClasses = classes.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = gradeFilter === "all" || c.gradeLevelId === gradeFilter;
    const matchesStream = streamFilter === "all" || c.streamId === streamFilter;
    const matchesYear = yearFilter === "all" || c.academicYearId === yearFilter;
    return matchesSearch && matchesGrade && matchesStream && matchesYear;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast("Error", { description: "School ID not found. Please contact administrator." });
      return;
    }
    if (!formData.gradeLevelId) {
      toast("Error", { description: "Please select a grade level." });
      return;
    }
    if (!formData.academicYearId) {
      toast("Error", { description: "Please select an academic year." });
      return;
    }

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        gradeLevelId: formData.gradeLevelId,
        academicYearId: formData.academicYearId,
        homeroomTeacherId: formData.homeroomTeacherId || undefined,
        capacity: formData.capacity,
        isActive: formData.isActive,
      };
      if (editingClass) {
        await updateMutation.mutateAsync({ id: editingClass.id, data: submitData });
        toast("Class updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync(submitData);
        toast("Class created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save class" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", gradeLevelId: "", streamId: "", homeroomTeacherId: "", capacity: 45, academicYearId: "", isActive: true });
    setEditingClass(null);
  };

  const handleEdit = (cls: Class) => {
    setEditingClass(cls);
    setFormData({
      name: cls.name,
      gradeLevelId: cls.gradeLevelId,
      streamId: cls.streamId || "",
      homeroomTeacherId: cls.homeroomTeacherId || "",
      capacity: cls.capacity,
      academicYearId: cls.academicYearId,
      isActive: cls.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (cls: Class) => {
    if (confirm(`Are you sure you want to delete ${cls.name}?`)) {
      try {
        await deleteMutation.mutateAsync(cls.id);
        toast("Class deleted", { description: `${cls.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete class" });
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
        title="Classes"
        description="Manage class sections, homeroom teachers, and student capacity"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Class
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingClass ? "Edit Class" : "Add Class"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Class Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., 9A, 11NS-A"
                    icon={<Users className="h-4 w-4" />}
                  />
                  <FormField
                    label="Academic Year"
                    name="academicYearId"
                    as="select"
                    value={formData.academicYearId}
                    onChange={(e) => setFormData({ ...formData, academicYearId: e.target.value })}
                    required
                    options={academicYearOptions}
                    icon={<Building2 className="h-4 w-4" />}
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
                  />
                  <FormField
                    label="Stream (Grades 11-12)"
                    name="streamId"
                    as="select"
                    value={formData.streamId}
                    onChange={(e) => setFormData({ ...formData, streamId: e.target.value })}
                    options={streamOptions}
                    icon={<GitBranch className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Homeroom Teacher"
                    name="homeroomTeacherId"
                    as="select"
                    value={formData.homeroomTeacherId}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacherId: e.target.value })}
                    options={[
                      { value: "", label: "No homeroom teacher assigned" },
                      ...(teachersData?.data || []).map((t: Teacher) => ({
                        value: t.id,
                        label: t.user ? `${t.user.firstName} ${t.user.lastName}` : "Unknown Teacher",
                      })),
                    ]}
                    icon={<Users className="h-4 w-4" />}
                    disabled={teachersLoading}
                  />
                  <FormField
                    label="Capacity"
                    name="capacity"
                    type="number"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
                    required
                    min={1}
                    max={50}
                    icon={<Users className="h-4 w-4" />}
                  />
                </div>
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
                  icon={<Users className="h-4 w-4" />}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingClass ? "Update" : "Create"}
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
                placeholder="Search classes..."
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
            <Select value={streamFilter} onValueChange={setStreamFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Streams" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Streams</SelectItem>
                <SelectItem value="">None (Grades 9-10)</SelectItem>
                <SelectItem value="1">Natural Science</SelectItem>
                <SelectItem value="2">Social Science</SelectItem>
              </SelectContent>
            </Select>
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                <SelectItem value="1">2024-2025</SelectItem>
                <SelectItem value="2">2023-2024</SelectItem>
                <SelectItem value="3">2025-2026</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredClasses}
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
          emptyMessage={isLoading ? "Loading..." : "No classes found"}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load classes: {error.message}
        </div>
      )}
    </div>
  );
}