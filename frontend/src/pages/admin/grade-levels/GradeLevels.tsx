import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, GraduationCap, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useGradeLevels, useCreateGradeLevel, useUpdateGradeLevel, useDeleteGradeLevel } from "@/hooks/useAcademic";
import type { GradeLevel } from "@/types/api";

const columns: Column<GradeLevel>[] = [
  {
    key: "name",
    header: "Grade Level",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.code} • Order {row.order}</div>
      </div>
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
  { key: "order", header: "Order" },
];

export function AdminGradeLevelsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeLevel | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    order: 9,
    description: "",
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: gradeLevelsResponse, isLoading, error, refetch } = useGradeLevels(schoolId || "");
  const createMutation = useCreateGradeLevel();
  const updateMutation = useUpdateGradeLevel();
  const deleteMutation = useDeleteGradeLevel();

  const gradeLevels = gradeLevelsResponse?.data || [];
  const total = gradeLevelsResponse?.meta?.total || gradeLevels.length;

  const filteredGrades = gradeLevels.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase()) ||
    g.code.toLowerCase().includes(search.toLowerCase())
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
        code: formData.code,
        order: formData.order,
        isActive: formData.isActive,
      };
      if (editingGrade) {
        await updateMutation.mutateAsync({ id: editingGrade.id, data: submitData });
        toast("Grade level updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ schoolId, data: submitData });
        toast("Grade level created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save grade level" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", order: 9, description: "", isActive: true });
    setEditingGrade(null);
  };

  const handleEdit = (grade: GradeLevel) => {
    setEditingGrade(grade);
    setFormData({
      name: grade.name,
      code: grade.code,
      order: grade.order,
      description: grade.description || "",
      isActive: grade.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (grade: GradeLevel) => {
    if (confirm(`Are you sure you want to delete ${grade.name}?`)) {
      try {
        await deleteMutation.mutateAsync(grade.id);
        toast("Grade level deleted", { description: `${grade.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete grade level" });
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
        title="Grade Levels"
        description="Manage grade levels (Grades 9-12) and their configuration"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Grade Level
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingGrade ? "Edit Grade Level" : "Add Grade Level"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Grade Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Grade 9"
                  />
                  <FormField
                    label="Code"
                    name="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                    placeholder="e.g., G9"
                    maxLength={10}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Order Number"
                    name="order"
                    type="number"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) })}
                    required
                    min={1}
                    max={12}
                  />
                  <FormField
                    label="Status"
                    name="isActive"
                    type="select"
                    value={formData.isActive.toString()}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.value === "true" })}
                    required
                    options={[
                      { value: "true", label: "Active" },
                      { value: "false", label: "Inactive" },
                    ]}
                  />
                </div>
                <FormField
                  label="Description"
                  name="description"
                  type="textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Optional description"
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingGrade ? "Update" : "Create"}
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
              placeholder="Search grade levels..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 w-64"
            />
          </div>
        </div>
        <DataTable
          data={filteredGrades}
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
          emptyMessage={isLoading ? "Loading..." : "No grade levels found"}
          loading={isLoading}
        />
      </div>
      
      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load grade levels: {error.message}
        </div>
      )}
    </div>
  );
}
