import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Building2, Users, Award, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useDepartments, useCreateDepartment, useUpdateDepartment, useDeleteDepartment } from "@/hooks/useAcademic";
import type { Department } from "@/types/api";

const statusColors: Record<string, string> = {
  true: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  false: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

const columns: Column<Department>[] = [
  {
    key: "name",
    header: "Department",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.code}</div>
      </div>
    ),
  },
  { key: "description", header: "Description" },
  { key: "headName", header: "Department Head" },
  {
    key: "_count",
    header: "Subjects",
    render: (value) => value?.subjects || 0,
  },
  {
    key: "_count",
    header: "Teachers",
    render: (value) => value?.teacherAssigns || 0,
  },
  {
    key: "isActive",
    header: "Status",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value ? "true" : "false"]}`}>
        {value ? "Active" : "Inactive"}
      </span>
    ),
  },
];

export function AdminDepartmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    headId: "",
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: departmentsResponse, isLoading, error, refetch } = useDepartments(schoolId || "");
  const createMutation = useCreateDepartment();
  const updateMutation = useUpdateDepartment();
  const deleteMutation = useDeleteDepartment();

  const departments = departmentsResponse?.data || [];
  const total = departmentsResponse?.meta?.total || departments.length;

  const filteredDepts = departments.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.code.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast("Error", { description: "School ID not found. Please contact administrator." });
      return;
    }

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        code: formData.code.toUpperCase(),
        description: formData.description,
        headId: formData.headId || undefined,
        isActive: formData.isActive,
      };
      if (editingDept) {
        await updateMutation.mutateAsync({ id: editingDept.id, data: submitData });
        toast("Department updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ schoolId, data: submitData });
        toast("Department created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save department" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", description: "", headId: "", isActive: true });
    setEditingDept(null);
  };

  const handleEdit = (dept: Department) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      code: dept.code,
      description: dept.description || "",
      headId: dept.headId || "",
      isActive: dept.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (dept: Department) => {
    if (confirm(`Are you sure you want to delete ${dept.name}?`)) {
      try {
        await deleteMutation.mutateAsync(dept.id);
        toast("Department deleted", { description: `${dept.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete department" });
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
        title="Departments"
        description="Manage academic departments and their heads"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Department
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingDept ? "Edit Department" : "Add Department"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Department Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Languages"
                    icon={<Building2 className="h-4 w-4" />}
                  />
                  <FormField
                    label="Code"
                    name="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                    placeholder="e.g., LANG"
                    maxLength={10}
                    icon={<Building2 className="h-4 w-4" />}
                  />
                </div>
                <FormField
                  label="Description"
                  name="description"
                  as="textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Optional description"
                  icon={<Building2 className="h-4 w-4" />}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Department Head"
                    name="headId"
                    value={formData.headId}
                    onChange={(e) => setFormData({ ...formData, headId: e.target.value })}
                    placeholder="Teacher ID (optional)"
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
                    icon={<Award className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingDept ? "Update" : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
            </Dialog>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search departments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 w-64"
            />
          </div>
        </div>
        <DataTable
          data={filteredDepts}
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
          emptyMessage={isLoading ? "Loading..." : "No departments found"}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load departments: {error.message}
        </div>
      )}
    </div>
  );
}