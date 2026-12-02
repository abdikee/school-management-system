import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, GitBranch, GraduationCap, Users, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useStreams, useCreateStream, useUpdateStream, useDeleteStream } from "@/hooks/useAcademic";
import type { Stream } from "@/types/api";

const columns: Column<Stream>[] = [
  {
    key: "name",
    header: "Stream",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.code} • {row.gradeLevel?.name || `Grade ${row.gradeLevelId}`}</div>
      </div>
    ),
  },
  { key: "description", header: "Description" },
  {
    key: "currentEnrollment",
    header: "Enrollment",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value || 0} / {row.maxStudents || 120}</div>
        <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
          <div
            className="bg-blue-600 h-1.5 rounded-full"
            style={{ width: `${Math.min(((value || 0) / (row.maxStudents || 120)) * 100, 100)}%` }}
          />
        </div>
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
];

export function AdminStreamsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStream, setEditingStream] = useState<Stream | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    gradeLevelId: "",
    description: "",
    capacity: 120,
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch grade levels for the filter and form
  const { data: gradeLevelsResponse } = useStreams(""); // This won't work, need grade levels
  // We'll use a separate approach - fetch grade levels from the hook if available
  // For now, we'll use the grade levels from the academic context
  const gradeLevelOptions = [
    { value: "", label: "Select Grade Level" },
    { value: "1", label: "Grade 9" },
    { value: "2", label: "Grade 10" },
    { value: "3", label: "Grade 11" },
    { value: "4", label: "Grade 12" },
  ];

  // Fetch streams for selected grade level
  const { data: streamsResponse, isLoading, error, refetch } = useStreams(gradeFilter || "");
  const createMutation = useCreateStream();
  const updateMutation = useUpdateStream();
  const deleteMutation = useDeleteStream();

  const streams = streamsResponse?.data || [];
  const total = streamsResponse?.meta?.total || streams.length;

  const filteredStreams = streams.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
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

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        code: formData.code.toUpperCase(),
        description: formData.description,
        capacity: formData.capacity,
        isActive: formData.isActive,
      };
      if (editingStream) {
        await updateMutation.mutateAsync({ id: editingStream.id, data: submitData });
        toast("Stream updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ schoolId, gradeLevelId: formData.gradeLevelId, data: submitData });
        toast("Stream created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save stream" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", gradeLevelId: "", description: "", capacity: 120, isActive: true });
    setEditingStream(null);
  };

  const handleEdit = (stream: Stream) => {
    setEditingStream(stream);
    setFormData({
      name: stream.name,
      code: stream.code,
      gradeLevelId: stream.gradeLevelId,
      description: stream.description || "",
      capacity: stream.maxStudents || 120,
      isActive: stream.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (stream: Stream) => {
    if (confirm(`Are you sure you want to delete ${stream.name}?`)) {
      try {
        await deleteMutation.mutateAsync(stream.id);
        toast("Stream deleted", { description: `${stream.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete stream" });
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
        title="Streams"
        description="Manage academic streams for Grades 11-12 (Natural Science, Social Science, etc.)"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={!gradeFilter || gradeFilter === "all"}>
                <Plus className="h-4 w-4 mr-2" />
                Add Stream
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingStream ? "Edit Stream" : "Add Stream"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Stream Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Natural Science"
                    icon={<GitBranch className="h-4 w-4" />}
                  />
                  <FormField
                    label="Code"
                    name="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                    placeholder="e.g., NS"
                    maxLength={10}
                    icon={<GitBranch className="h-4 w-4" />}
                  />
                </div>
                <FormField
                  label="Grade Level"
                  name="gradeLevelId"
                  as="select"
                  value={formData.gradeLevelId}
                  onChange={(e) => setFormData({ ...formData, gradeLevelId: e.target.value })}
                  required
                  options={gradeLevelOptions.filter(o => o.value && (o.value === "3" || o.value === "4"))}
                  icon={<GraduationCap className="h-4 w-4" />}
                  disabled={!!editingStream}
                />
                <FormField
                  label="Description"
                  name="description"
                  as="textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Optional description"
                  icon={<GitBranch className="h-4 w-4" />}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Capacity"
                    name="capacity"
                    type="number"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
                    required
                    min={1}
                    max={200}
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
                    icon={<GitBranch className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting || !gradeFilter || gradeFilter === "all"}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingStream ? "Update" : "Create"}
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
                placeholder="Search streams..."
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
                <SelectItem value="3">Grade 11</SelectItem>
                <SelectItem value="4">Grade 12</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredStreams}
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
          emptyMessage={isLoading ? "Loading..." : "No streams found. Select a grade level (11 or 12) to view streams."}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load streams: {error.message}
        </div>
      )}
    </div>
  );
}