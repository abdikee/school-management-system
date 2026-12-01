import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, BookOpen, GraduationCap, Award } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface Subject {
  id: string;
  name: string;
  code: string;
  gradeLevelId: string;
  gradeLevelName: string;
  departmentId: string;
  departmentName: string;
  isCore: boolean;
  credits: number;
  isActive: boolean;
}

const mockSubjects: Subject[] = [
  {
    id: "1",
    name: "Amharic",
    code: "AMH",
    gradeLevelId: "1",
    gradeLevelName: "Grade 9",
    departmentId: "1",
    departmentName: "Languages",
    isCore: true,
    credits: 4,
    isActive: true,
  },
  {
    id: "2",
    name: "English",
    code: "ENG",
    gradeLevelId: "1",
    gradeLevelName: "Grade 9",
    departmentId: "1",
    departmentName: "Languages",
    isCore: true,
    credits: 4,
    isActive: true,
  },
  {
    id: "3",
    name: "Mathematics",
    code: "MAT",
    gradeLevelId: "1",
    gradeLevelName: "Grade 9",
    departmentId: "2",
    departmentName: "Mathematics",
    isCore: true,
    credits: 5,
    isActive: true,
  },
  {
    id: "4",
    name: "Physics",
    code: "PHY",
    gradeLevelId: "3",
    gradeLevelName: "Grade 11",
    departmentId: "3",
    departmentName: "Natural Sciences",
    isCore: false,
    credits: 4,
    isActive: true,
  },
  {
    id: "5",
    name: "Chemistry",
    code: "CHM",
    gradeLevelId: "3",
    gradeLevelName: "Grade 11",
    departmentId: "3",
    departmentName: "Natural Sciences",
    isCore: false,
    credits: 4,
    isActive: true,
  },
];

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
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    gradeLevelId: "1",
    departmentId: "1",
    isCore: true,
    credits: 4,
    isActive: true,
  });

  const filteredSubjects = mockSubjects.filter((s) => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.code.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = gradeFilter === "all" || s.gradeLevelId === gradeFilter;
    const matchesDept = deptFilter === "all" || s.departmentId === deptFilter;
    const matchesType = typeFilter === "all" || (typeFilter === "core" && s.isCore) || (typeFilter === "elective" && !s.isCore);
    return matchesSearch && matchesGrade && matchesDept && matchesType;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSubject) {
      toast({ title: "Subject updated", description: `${formData.name} has been updated.` });
    } else {
      toast({ title: "Subject created", description: `${formData.name} has been added.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ name: "", code: "", gradeLevelId: "1", departmentId: "1", isCore: true, credits: 4, isActive: true });
    setEditingSubject(null);
  };

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setFormData({
      name: subject.name,
      code: subject.code,
      gradeLevelId: subject.gradeLevelId,
      departmentId: subject.departmentId,
      isCore: subject.isCore,
      credits: subject.credits,
      isActive: subject.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (subject: Subject) => {
    if (confirm(`Are you sure you want to delete ${subject.name}?`)) {
      toast({ title: "Subject deleted", description: `${subject.name} has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects"
        description="Manage subjects, codes, credits, and department assignments"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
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
                    options={[
                      { value: "1", label: "Grade 9" },
                      { value: "2", label: "Grade 10" },
                      { value: "3", label: "Grade 11" },
                      { value: "4", label: "Grade 12" },
                    ]}
                    icon={<GraduationCap className="h-4 w-4" />}
                  />
                  <FormField
                    label="Department"
                    name="departmentId"
                    as="select"
                    value={formData.departmentId}
                    onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                    required
                    options={[
                      { value: "1", label: "Languages" },
                      { value: "2", label: "Mathematics" },
                      { value: "3", label: "Natural Sciences" },
                      { value: "4", label: "Social Sciences" },
                      { value: "5", label: "Technology" },
                      { value: "6", label: "Arts & Physical Education" },
                    ]}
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
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingSubject ? "Update" : "Create"}</Button>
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
              <p className="text-gray-500 dark:text-gray-400">No subjects found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}