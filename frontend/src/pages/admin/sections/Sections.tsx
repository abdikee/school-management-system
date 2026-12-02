import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Users, GraduationCap, Building2, Hash, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useClasses, useCreateClass, useUpdateClass, useDeleteClass } from "@/hooks/useAcademic";
import type { Class } from "@/types/api";

interface Section extends Class {
  gradeLevelName: string;
  academicYearName: string;
  homeroomTeacherName?: string;
}

const columns: Column<Section>[] = [
  {
    key: "name",
    header: "Section",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.gradeLevelName}</div>
      </div>
    ),
  },
  { key: "academicYearName", header: "Academic Year" },
  { key: "homeroomTeacherName", header: "Homeroom Teacher" },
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

export function AdminSectionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    gradeLevelId: "",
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

  // Fetch classes/sections with filters
  const { data: classesResponse, isLoading, error, refetch } = useClasses({
    gradeLevelId: gradeFilter && gradeFilter !== "all" ? gradeFilter : undefined,
    academicYearId: yearFilter && yearFilter !== "all" ? yearFilter : undefined,
    search: search || undefined,
  });
  const createMutation = useCreateClass();
  const updateMutation = useUpdateClass();
  const deleteMutation = useDeleteClass();

  const sections = (classesResponse?.data || []).map(cls => ({
    ...cls,
    gradeLevelName: cls.gradeLevel?.name || `Grade ${cls.gradeLevelId}`,
    academicYearName: cls.academicYear?.name || cls.academicYearId,
    homeroomTeacherName: cls.homeroomTeacher?.user?.firstName
      ? `${cls.homeroomTeacher.user.firstName} ${cls.homeroomTeacher.user.lastName}`
      : cls.homeroomTeacherId || "Unassigned",
  })) as Section[];

  const total = classesResponse?.meta?.total || sections.length;

  const filteredSections = sections.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = gradeFilter === "all" || s.gradeLevelId === gradeFilter;
    const matchesYear = yearFilter === "all" || s.academicYearId === yearFilter;
    return matchesSearch && matchesGrade && matchesYear;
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
      if (editingSection) {
        await updateMutation.mutateAsync({ id: editingSection.id, data: submitData });
        toast("Section updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync(submitData);
        toast("Section created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save section" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", gradeLevelId: "", homeroomTeacherId: "", capacity: 45, academicYearId: "", isActive: true });
    setEditingSection(null);
  };

  const handleEdit = (section: Section) => {
    setEditingSection(section);
    setFormData({
      name: section.name,
      gradeLevelId: section.gradeLevelId,
      homeroomTeacherId: section.homeroomTeacherId || "",
      capacity: section.capacity,
      academicYearId: section.academicYearId,
      isActive: section.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (section: Section) => {
    if (confirm(`Are you sure you want to delete ${section.name}?`)) {
      try {
        await deleteMutation.mutateAsync(section.id);
        toast("Section deleted", { description: `${section.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete section" });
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
        title="Sections"
        description="Manage class sections, homeroom assignments, and student enrollment"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Section
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingSection ? "Edit Section" : "Add Section"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Section Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., 9A, 11NS-A"
                    icon={<Hash className="h-4 w-4" />}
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
                    label="Homeroom Teacher"
                    name="homeroomTeacherId"
                    value={formData.homeroomTeacherId}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacherId: e.target.value })}
                    placeholder="Teacher ID (optional)"
                    icon={<Users className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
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
                    icon={<Hash className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingSection ? "Update" : "Create"}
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
                placeholder="Search sections..."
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
          data={filteredSections}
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
          emptyMessage={isLoading ? "Loading..." : "No sections found"}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load sections: {error.message}
        </div>
      )}
    </div>
  );
}