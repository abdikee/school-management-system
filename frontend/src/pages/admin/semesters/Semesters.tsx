import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Check, X, Loader2, Calendar } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useAcademicYears, useCurrentAcademicYear } from "@/hooks/useAcademic";
import { useSemesters, useCreateSemester, useUpdateSemester, useDeleteSemester } from "@/hooks/useAcademic";
import type { Semester, AcademicYear } from "@/types/api";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  completed: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  upcoming: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  draft: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  closed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  archived: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

const semesterOptions = [
  { value: "SEMESTER_1" as const, label: "Semester 1" },
  { value: "SEMESTER_2" as const, label: "Semester 2" },
] as const;

const statusOptions = [
  { value: "DRAFT" as const, label: "Draft" },
  { value: "ACTIVE" as const, label: "Active" },
  { value: "CLOSED" as const, label: "Closed" },
  { value: "ARCHIVED" as const, label: "Archived" },
] as const;

const columns: Column<Semester>[] = [
  { key: "name", header: "Semester", sortable: true },
  { key: "startDate", header: "Start Date", sortable: true },
  { key: "endDate", header: "End Date", sortable: true },
  {
    key: "status",
    header: "Status",
    render: (value) => {
      const statusKey = (value as string).toLowerCase();
      return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[statusKey] || statusColors.upcoming}`}>
          {value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replace("_", " ")}
        </span>
      );
    },
  },
  {
    key: "name",
    header: "Order",
    render: (value, row) => (row as Semester).name === "SEMESTER_1" ? "1" : "2",
  },
];

export function AdminSemestersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<Semester | null>(null);
  const [formData, setFormData] = useState({
    name: "SEMESTER_1" as "SEMESTER_1" | "SEMESTER_2",
    startDate: "",
    endDate: "",
    status: "DRAFT" as "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch academic years for the dropdown
  const { data: academicYearsResponse, refetch: refetchAcademicYears } = useAcademicYears(schoolId || "");
  const { data: currentAcademicYear } = useCurrentAcademicYear(schoolId || "");
  
  const academicYears = academicYearsResponse?.data || [];
  const yearOptions = academicYears.map(ay => ({ value: ay.id, label: ay.name }));
  
  // Default to current academic year
  if (!selectedAcademicYearId && currentAcademicYear?.id) {
    setSelectedAcademicYearId(currentAcademicYear.id);
  }

  // Fetch semesters for selected academic year
  const { data: semestersResponse, isLoading, error, refetch } = useSemesters(selectedAcademicYearId);
  const createMutation = useCreateSemester();
  const updateMutation = useUpdateSemester();
  const deleteMutation = useDeleteSemester();

  const semesters = semestersResponse || [];

  const filteredSemesters = semesters.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAcademicYearId) {
      toast("Error", { description: "Please select an academic year first." });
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
      if (editingSemester) {
        await updateMutation.mutateAsync({ id: editingSemester.id, data: submitData });
        toast("Semester updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ academicYearId: selectedAcademicYearId, data: submitData });
        toast("Semester created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save semester" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "SEMESTER_1", startDate: "", endDate: "", status: "DRAFT" });
    setEditingSemester(null);
  };

  const handleEdit = (semester: Semester) => {
    setEditingSemester(semester);
    setFormData({
      name: semester.name,
      startDate: semester.startDate.split("T")[0],
      endDate: semester.endDate.split("T")[0],
      status: semester.status as "DRAFT" | "ACTIVE" | "CLOSED" | "ARCHIVED",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (semester: Semester) => {
    if (confirm(`Are you sure you want to delete ${semester.name}?`)) {
      try {
        await deleteMutation.mutateAsync(semester.id);
        toast("Semester deleted", { description: `${semester.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete semester" });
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
        title="Semesters"
        description="Manage semesters within academic years"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={!selectedAcademicYearId}>
                <Plus className="h-4 w-4 mr-2" />
                Add Semester
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingSemester ? "Edit Semester" : "Add Semester"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <FormField
                  label="Academic Year"
                  name="academicYearId"
                  type="select"
                  value={selectedAcademicYearId}
                  onChange={(e) => setSelectedAcademicYearId(e.target.value)}
                  required
                  options={yearOptions}
                  disabled={!!editingSemester}
                />
                <FormField
                  label="Semester"
                  name="name"
                  type="select"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value as "SEMESTER_1" | "SEMESTER_2" })}
                  required
                  options={semesterOptions}
                  disabled={!!editingSemester}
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
                  <Button type="submit" disabled={isSubmitting || !selectedAcademicYearId}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingSemester ? "Update" : "Create"}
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
                placeholder="Search semesters..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <FormField
              label="Academic Year"
              name="academicYearFilter"
              type="select"
              value={selectedAcademicYearId}
              onChange={(e) => setSelectedAcademicYearId(e.target.value)}
              options={yearOptions}
              className="w-48"
            />
          </div>
        </div>
        <DataTable
          data={filteredSemesters}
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
            total: filteredSemesters.length,
            onPageChange: () => {},
            onPageSizeChange: () => {},
            pageSizeOptions: [10, 25, 50, 100],
          }}
          emptyMessage={isLoading ? "Loading..." : "No semesters found"}
          loading={isLoading}
        />
      </div>
      
      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load semesters: {error.message}
        </div>
      )}
    </div>
  );
}
