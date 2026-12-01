import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, UserCheck, BookOpen, Users, GraduationCap, Calendar } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface TeacherAssignment {
  id: string;
  teacherId: string;
  teacherName: string;
  subjectId: string;
  subjectName: string;
  classId: string;
  className: string;
  gradeLevelName: string;
  academicYearId: string;
  academicYearName: string;
  semesterId: string;
  semesterName: string;
  isHomeroom: boolean;
  hoursPerWeek: number;
}

const mockAssignments: TeacherAssignment[] = [
  {
    id: "1",
    teacherId: "t1",
    teacherName: "Mr. Yohannes Bekele",
    subjectId: "1",
    subjectName: "Mathematics",
    classId: "1",
    className: "9A",
    gradeLevelName: "Grade 9",
    academicYearId: "1",
    academicYearName: "2024-2025",
    semesterId: "2",
    semesterName: "Semester 2",
    isHomeroom: true,
    hoursPerWeek: 5,
  },
  {
    id: "2",
    teacherId: "t1",
    teacherName: "Mr. Yohannes Bekele",
    subjectId: "1",
    subjectName: "Mathematics",
    classId: "2",
    className: "9B",
    gradeLevelName: "Grade 9",
    academicYearId: "1",
    academicYearName: "2024-2025",
    semesterId: "2",
    semesterName: "Semester 2",
    isHomeroom: false,
    hoursPerWeek: 5,
  },
  {
    id: "3",
    teacherId: "t2",
    teacherName: "Ms. Tigist Haile",
    subjectId: "2",
    subjectName: "English",
    classId: "1",
    className: "9A",
    gradeLevelName: "Grade 9",
    academicYearId: "1",
    academicYearName: "2024-2025",
    semesterId: "2",
    semesterName: "Semester 2",
    isHomeroom: false,
    hoursPerWeek: 4,
  },
  {
    id: "4",
    teacherId: "t3",
    teacherName: "Dr. Alemayehu Tadesse",
    subjectId: "4",
    subjectName: "Physics",
    classId: "3",
    className: "11NS-A",
    gradeLevelName: "Grade 11",
    academicYearId: "1",
    academicYearName: "2024-2025",
    semesterId: "2",
    semesterName: "Semester 2",
    isHomeroom: true,
    hoursPerWeek: 4,
  },
];

const columns: Column<TeacherAssignment>[] = [
  { key: "teacherName", header: "Teacher" },
  { key: "subjectName", header: "Subject" },
  { key: "className", header: "Class" },
  { key: "gradeLevelName", header: "Grade" },
  { key: "semesterName", header: "Semester" },
  {
    key: "isHomeroom",
    header: "Homeroom",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${value ? "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>
        {value ? "Yes" : "No"}
      </span>
    ),
  },
  { key: "hoursPerWeek", header: "Hours/Week" },
];

export function AdminTeacherAssignmentsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [teacherFilter, setTeacherFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<TeacherAssignment | null>(null);
  const [formData, setFormData] = useState({
    teacherId: "t1",
    subjectId: "1",
    classId: "1",
    semesterId: "2",
    isHomeroom: false,
    hoursPerWeek: 4,
  });

  const filteredAssignments = mockAssignments.filter((a) => {
    const matchesSearch = a.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      a.subjectName.toLowerCase().includes(search.toLowerCase()) ||
      a.className.toLowerCase().includes(search.toLowerCase());
    const matchesTeacher = teacherFilter === "all" || a.teacherId === teacherFilter;
    const matchesSubject = subjectFilter === "all" || a.subjectId === subjectFilter;
    const matchesClass = classFilter === "all" || a.classId === classFilter;
    const matchesSemester = semesterFilter === "all" || a.semesterId === semesterFilter;
    return matchesSearch && matchesTeacher && matchesSubject && matchesClass && matchesSemester;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAssignment) {
      toast({ title: "Assignment updated", description: `Assignment for ${formData.teacherId} has been updated.` });
    } else {
      toast({ title: "Assignment created", description: `New assignment added for ${formData.teacherId}.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ teacherId: "t1", subjectId: "1", classId: "1", semesterId: "2", isHomeroom: false, hoursPerWeek: 4 });
    setEditingAssignment(null);
  };

  const handleEdit = (assignment: TeacherAssignment) => {
    setEditingAssignment(assignment);
    setFormData({
      teacherId: assignment.teacherId,
      subjectId: assignment.subjectId,
      classId: assignment.classId,
      semesterId: assignment.semesterId,
      isHomeroom: assignment.isHomeroom,
      hoursPerWeek: assignment.hoursPerWeek,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (assignment: TeacherAssignment) => {
    if (confirm(`Are you sure you want to delete this assignment?`)) {
      toast({ title: "Assignment deleted", description: `Teacher assignment has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Assignments"
        description="Manage teacher-subject-class assignments and homeroom duties"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Assignment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingAssignment ? "Edit Assignment" : "Add Teacher Assignment"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Teacher"
                    name="teacherId"
                    as="select"
                    value={formData.teacherId}
                    onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                    required
                    options={[
                      { value: "t1", label: "Mr. Yohannes Bekele" },
                      { value: "t2", label: "Ms. Tigist Haile" },
                      { value: "t3", label: "Dr. Alemayehu Tadesse" },
                      { value: "t4", label: "Mr. Dawit Mulugeta" },
                    ]}
                    icon={<Users className="h-4 w-4" />}
                  />
                  <FormField
                    label="Subject"
                    name="subjectId"
                    as="select"
                    value={formData.subjectId}
                    onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}
                    required
                    options={[
                      { value: "1", label: "Mathematics" },
                      { value: "2", label: "English" },
                      { value: "3", label: "Amharic" },
                      { value: "4", label: "Physics" },
                      { value: "5", label: "Chemistry" },
                    ]}
                    icon={<BookOpen className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Class"
                    name="classId"
                    as="select"
                    value={formData.classId}
                    onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                    required
                    options={[
                      { value: "1", label: "9A (Grade 9)" },
                      { value: "2", label: "9B (Grade 9)" },
                      { value: "3", label: "11NS-A (Grade 11 - Natural Science)" },
                    ]}
                    icon={<GraduationCap className="h-4 w-4" />}
                  />
                  <FormField
                    label="Semester"
                    name="semesterId"
                    as="select"
                    value={formData.semesterId}
                    onChange={(e) => setFormData({ ...formData, semesterId: e.target.value })}
                    required
                    options={[
                      { value: "1", label: "Semester 1 (2024-2025)" },
                      { value: "2", label: "Semester 2 (2024-2025)" },
                    ]}
                    icon={<Calendar className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Homeroom Teacher"
                    name="isHomeroom"
                    as="checkbox"
                    checked={formData.isHomeroom}
                    onChange={(e) => setFormData({ ...formData, isHomeroom: e.target.checked })}
                    icon={<UserCheck className="h-4 w-4" />}
                  />
                  <FormField
                    label="Hours per Week"
                    name="hoursPerWeek"
                    type="number"
                    value={formData.hoursPerWeek}
                    onChange={(e) => setFormData({ ...formData, hoursPerWeek: parseInt(e.target.value) })}
                    required
                    min={1}
                    max={10}
                    icon={<Clock className="h-4 w-4" />}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingAssignment ? "Update" : "Create"}</Button>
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
                placeholder="Search assignments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={teacherFilter} onValueChange={setTeacherFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Teachers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teachers</SelectItem>
                <SelectItem value="t1">Mr. Yohannes Bekele</SelectItem>
                <SelectItem value="t2">Ms. Tigist Haile</SelectItem>
                <SelectItem value="t3">Dr. Alemayehu Tadesse</SelectItem>
                <SelectItem value="t4">Mr. Dawit Mulugeta</SelectItem>
              </SelectContent>
            </Select>
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                <SelectItem value="1">Mathematics</SelectItem>
                <SelectItem value="2">English</SelectItem>
                <SelectItem value="3">Amharic</SelectItem>
                <SelectItem value="4">Physics</SelectItem>
                <SelectItem value="5">Chemistry</SelectItem>
              </SelectContent>
            </Select>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                <SelectItem value="1">9A</SelectItem>
                <SelectItem value="2">9B</SelectItem>
                <SelectItem value="3">11NS-A</SelectItem>
              </SelectContent>
            </Select>
            <Select value={semesterFilter} onValueChange={setSemesterFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Semesters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Semesters</SelectItem>
                <SelectItem value="1">Semester 1</SelectItem>
                <SelectItem value="2">Semester 2</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredAssignments}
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
              <p className="text-gray-500 dark:text-gray-400">No teacher assignments found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}