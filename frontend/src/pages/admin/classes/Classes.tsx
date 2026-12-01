import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Users, GraduationCap, GitBranch, Building2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface Class {
  id: string;
  name: string;
  gradeLevelId: string;
  gradeLevelName: string;
  streamId?: string;
  streamName?: string;
  homeroomTeacherId?: string;
  homeroomTeacherName?: string;
  capacity: number;
  currentEnrollment: number;
  academicYearId: string;
  academicYearName: string;
  isActive: boolean;
}

const mockClasses: Class[] = [
  {
    id: "1",
    name: "9A",
    gradeLevelId: "1",
    gradeLevelName: "Grade 9",
    streamId: "",
    streamName: "",
    homeroomTeacherId: "t1",
    homeroomTeacherName: "Mr. Yohannes Bekele",
    capacity: 45,
    currentEnrollment: 42,
    academicYearId: "1",
    academicYearName: "2024-2025",
    isActive: true,
  },
  {
    id: "2",
    name: "9B",
    gradeLevelId: "1",
    gradeLevelName: "Grade 9",
    streamId: "",
    streamName: "",
    homeroomTeacherId: "t2",
    homeroomTeacherName: "Ms. Tigist Haile",
    capacity: 45,
    currentEnrollment: 44,
    academicYearId: "1",
    academicYearName: "2024-2025",
    isActive: true,
  },
  {
    id: "3",
    name: "11NS-A",
    gradeLevelId: "3",
    gradeLevelName: "Grade 11",
    streamId: "1",
    streamName: "Natural Science",
    homeroomTeacherId: "t3",
    homeroomTeacherName: "Dr. Alemayehu Tadesse",
    capacity: 40,
    currentEnrollment: 38,
    academicYearId: "1",
    academicYearName: "2024-2025",
    isActive: true,
  },
];

const columns: Column<Class>[] = [
  {
    key: "name",
    header: "Class",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">{row.gradeLevelName}{row.streamName ? ` • ${row.streamName}` : ""}</div>
      </div>
    ),
  },
  { key: "academicYearName", header: "Academic Year" },
  { key: "homeroomTeacherName", header: "Homeroom Teacher" },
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

export function AdminClassesPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [streamFilter, setStreamFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    gradeLevelId: "1",
    streamId: "",
    homeroomTeacherId: "",
    capacity: 45,
    academicYearId: "1",
    isActive: true,
  });

  const filteredClasses = mockClasses.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = gradeFilter === "all" || c.gradeLevelId === gradeFilter;
    const matchesStream = streamFilter === "all" || c.streamId === streamFilter;
    const matchesYear = yearFilter === "all" || c.academicYearId === yearFilter;
    return matchesSearch && matchesGrade && matchesStream && matchesYear;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingClass) {
      toast("Class updated", { description: `${formData.name} has been updated.` });
    } else {
      toast("Class created", { description: `${formData.name} has been added.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ name: "", gradeLevelId: "1", streamId: "", homeroomTeacherId: "", capacity: 45, academicYearId: "1", isActive: true });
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

  const handleDelete = (cls: Class) => {
    if (confirm(`Are you sure you want to delete ${cls.name}?`)) {
      toast("Class deleted", { description: `${cls.name} has been removed.` });
    }
  };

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
                    options={[
                      { value: "1", label: "2024-2025" },
                      { value: "2", label: "2023-2024" },
                      { value: "3", label: "2025-2026" },
                    ]}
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
                    options={[
                      { value: "1", label: "Grade 9" },
                      { value: "2", label: "Grade 10" },
                      { value: "3", label: "Grade 11" },
                      { value: "4", label: "Grade 12" },
                    ]}
                    icon={<GraduationCap className="h-4 w-4" />}
                  />
                  <FormField
                    label="Stream (Grades 11-12)"
                    name="streamId"
                    as="select"
                    value={formData.streamId}
                    onChange={(e) => setFormData({ ...formData, streamId: e.target.value })}
                    options={[
                      { value: "", label: "None (Grades 9-10)" },
                      { value: "1", label: "Natural Science" },
                      { value: "2", label: "Social Science" },
                    ]}
                    icon={<GitBranch className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Homeroom Teacher"
                    name="homeroomTeacherId"
                    value={formData.homeroomTeacherId}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacherId: e.target.value })}
                    placeholder="Teacher ID (optional)"
                    icon={<Users className="h-4 w-4" />}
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
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingClass ? "Update" : "Create"}</Button>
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
              <p className="text-gray-500 dark:text-gray-400">No classes found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}