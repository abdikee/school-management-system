import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Calendar, Check, X, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useAcademicYears, useCreateAcademicYear, useUpdateAcademicYear, useDeleteAcademicYear } from "@/hooks/useAcademic";
import type { AcademicYear } from "@/types/api";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  completed: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  upcoming: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  draft: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  closed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  archived: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

const statusOptions = [
  { value: "DRAFT" as const, label: "Draft" },
  { value: "ACTIVE" as const, label: "Active" },
  { value: "CLOSED" as const, label: "Closed" },
  { value: "ARCHIVED" as const, label: "Archived" },
] as const;

const columns: Column<AcademicYear>[] = [
  { key: "name", header: "Academic Year", sortable: true },
  { key: "startDate", header: "Start Date", sortable: true },
  { key: "endDate", header: "End Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => {
      const statusKey = (value as string).toLowerCase();
      return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[statusKey] || statusColors.upcoming}`}>
          {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()}
        </span>
      );
    },
  },
  {
    key: "isCurrent",
    header: "Current",
    render: (value) => (value ? <Check className="h-5 w-5 text-green-500 mx-auto" /> : <X className="h-5 w-5 text-gray-300 mx-auto" />),
  },
  {
    key: "semesters",
    header: "Semesters",
    render: (value) => value?.length || 0,
  },
];

export function AdminAcademicYearsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    startDate: "",
    endDate: "",
    status: "DRAFT" as "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: academicYearsResponse, isLoading, error, refetch } = useAcademicYears(schoolId || "");
  const createMutation = useCreateAcademicYear();
  const updateMutation = useUpdateAcademicYear();
  const deleteMutation = useDeleteAcademicYear();

  const academicYears = academicYearsResponse?.data || [];
  const total = academicYearsResponse?.meta?.total || academicYears.length;

  const filteredYears = academicYears.filter((y) =>
    y.name.toLowerCase().includes(search.toLowerCase())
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
        startDate: formData.startDate,
        endDate: formData.endDate,
        status: formData.status,
      };
      if (editingYear) {
        await updateMutation.mutateAsync({ id: editingYear.id, data: submitData });
        toast("Academic year updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ schoolId, data: submitData });
        toast("Academic year created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save academic year" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", startDate: "", endDate: "", status: "DRAFT" });
    setEditingYear(null);
  };

  const handleEdit = (year: AcademicYear) => {
    setEditingYear(year);
    setFormData({
      name: year.name,
      startDate: year.startDate.split("T")[0],
      endDate: year.endDate.split("T")[0],
      status: year.status as "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (year: AcademicYear) => {
    if (confirm(`Are you sure you want to delete ${year.name}?`)) {
      try {
        await deleteMutation.mutateAsync(year.id);
        toast("Academic year deleted", { description: `${year.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete academic year" });
      }
    }
  };

  const handleSetCurrent = async (year: AcademicYear) => {
    try {
      await updateMutation.mutateAsync({ id: year.id, data: { isCurrent: true } });
      toast("Current year set", { description: `${year.name} is now the current academic year.` });
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to set current year" });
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
        title="Academic Years"
        description="Manage academic years and their status"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Academic Year
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingYear ? "Edit Academic Year" : "Add Academic Year"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <FormField
                  label="Academic Year Name"
                  name="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g., 2024-2025"
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Start Date"
                    name="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required
                  />
                  <FormField
                    label="End Date"
                    name="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required
                  />
                </div>
                <FormField
                  label="Status"
                  name="status"
                  type="select"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED" })}
                  required
                  options={statusOptions}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingYear ? "Update" : "Create"}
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
              placeholder="Search academic years..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 w-64"
            />
          </div>
        </div>
        <DataTable
          data={filteredYears}
          columns={columns}
          keyExtractor={(row) => row.id}
          actions={(row) => (
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => handleEdit(row)} disabled={isLoading || isSubmitting}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleSetCurrent(row)} disabled={isLoading || isSubmitting || row.isCurrent}>
                <Check className="h-4 w-4" />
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
          emptyMessage={isLoading ? "Loading..." : "No academic years found"}
          loading={isLoading}
        />
      </div>
      
      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load academic years: {error.message}
        </div>
      )}
    </div>
  );
}
