import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, GitBranch, GraduationCap, Users } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface Stream {
  id: string;
  name: string;
  code: string;
  gradeLevelId: string;
  gradeLevelName: string;
  description?: string;
  capacity: number;
  currentEnrollment: number;
  isActive: boolean;
}

const mockStreams: Stream[] = [
  {
    id: "1",
    name: "Natural Science",
    code: "NS",
    gradeLevelId: "3",
    gradeLevelName: "Grade 11",
    description: "Focus on Physics, Chemistry, Biology, Mathematics",
    capacity: 120,
    currentEnrollment: 105,
    isActive: true,
  },
  {
    id: "2",
    name: "Social Science",
    code: "SS",
    gradeLevelId: "3",
    gradeLevelName: "Grade 11",
    description: "Focus on History, Geography, Economics, Civics",
    capacity: 120,
    currentEnrollment: 98,
    isActive: true,
  },
  {
    id: "3",
    name: "Natural Science",
    code: "NS",
    gradeLevelId: "4",
    gradeLevelName: "Grade 12",
    description: "Advanced Physics, Chemistry, Biology, Mathematics",
    capacity: 120,
    currentEnrollment: 112,
    isActive: true,
  },
  {
    id: "4",
    name: "Social Science",
    code: "SS",
    gradeLevelId: "4",
    gradeLevelName: "Grade 12",
    description: "Advanced History, Geography, Economics, Civics",
    capacity: 120,
    currentEnrollment: 89,
    isActive: true,
  },
];

const columns: Column<Stream>[] = [
  {
    key: "name",
    header: "Stream",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.code} • {row.gradeLevelName}</div>
      </div>
    ),
  },
  { key: "description", header: "Description" },
  {
    key: "currentEnrollment",
    header: "Enrollment",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value} / {row.capacity}</div>
        <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
          <div
            className="bg-blue-600 h-1.5 rounded-full"
            style={{ width: `${Math.min((value / row.capacity) * 100, 100)}%` }}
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
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingStream, setEditingStream] = useState<Stream | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    gradeLevelId: "3",
    description: "",
    capacity: 120,
    isActive: true,
  });

  const filteredStreams = mockStreams.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = gradeFilter === "all" || s.gradeLevelId === gradeFilter;
    return matchesSearch && matchesGrade;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingStream) {
      toast({ title: "Stream updated", description: `${formData.name} has been updated.` });
    } else {
      toast({ title: "Stream created", description: `${formData.name} has been added.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", gradeLevelId: "3", description: "", capacity: 120, isActive: true });
    setEditingStream(null);
  };

  const handleEdit = (stream: Stream) => {
    setEditingStream(stream);
    setFormData({
      name: stream.name,
      code: stream.code,
      gradeLevelId: stream.gradeLevelId,
      description: stream.description || "",
      capacity: stream.capacity,
      isActive: stream.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (stream: Stream) => {
    if (confirm(`Are you sure you want to delete ${stream.name}?`)) {
      toast({ title: "Stream deleted", description: `${stream.name} has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Streams"
        description="Manage academic streams for Grades 11-12 (Natural Science, Social Science)"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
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
                  options={[
                    { value: "3", label: "Grade 11" },
                    { value: "4", label: "Grade 12" },
                  ]}
                  icon={<GraduationCap className="h-4 w-4" />}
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
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingStream ? "Update" : "Create"}</Button>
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
          rowKey="id"
          actions={[
            { label: "Edit", icon: <Edit className="h-4 w-4" />, onClick: handleEdit },
            { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onClick: handleDelete, variant: "destructive" },
          ]}
          pagination={{
            pageSize: 10,
            showPageSizeSelector: true,
          }}
          emptyState={
            <div className="py-12 text-center">
              <p className="text-gray-500 dark:text-gray-400">No streams found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}