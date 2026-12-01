import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, FileText, Award, GraduationCap, Calculator, BarChart2, Upload, Download } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  subjectName: string;
  assessmentType: string;
  score: number;
  maxScore: number;
  percentage: number;
  letterGrade: string;
  date: string;
  recordedBy: string;
}

const mockGrades: GradeRecord[] = [
  {
    id: "1",
    studentId: "s1",
    studentName: "Abebe Kebede",
    className: "9A",
    subjectName: "Mathematics",
    assessmentType: "Midterm Exam",
    score: 85,
    maxScore: 100,
    percentage: 85,
    letterGrade: "A",
    date: "2024-11-15",
    recordedBy: "Mr. Yohannes Bekele",
  },
  {
    id: "2",
    studentId: "s2",
    studentName: "Mekdes Alemu",
    className: "9A",
    subjectName: "Mathematics",
    assessmentType: "Midterm Exam",
    score: 72,
    maxScore: 100,
    percentage: 72,
    letterGrade: "B",
    date: "2024-11-15",
    recordedBy: "Mr. Yohannes Bekele",
  },
  {
    id: "3",
    studentId: "s3",
    studentName: "Tadesse Lemma",
    className: "9B",
    subjectName: "English",
    assessmentType: "Quiz 1",
    score: 18,
    maxScore: 20,
    percentage: 90,
    letterGrade: "A+",
    date: "2024-11-10",
    recordedBy: "Ms. Tigist Haile",
  },
];

const gradeColors = {
  "A+": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  "A": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  "B+": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "B": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "C+": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "C": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "D": "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  "F": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const columns: Column<GradeRecord>[] = [
  { key: "date", header: "Date", sortable: true },
  { key: "studentName", header: "Student" },
  { key: "className", header: "Class" },
  { key: "subjectName", header: "Subject" },
  { key: "assessmentType", header: "Assessment" },
  {
    key: "score",
    header: "Score",
    render: (value, row) => `${value} / ${row.maxScore} (${row.percentage}%)`,
  },
  {
    key: "letterGrade",
    header: "Grade",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${gradeColors[value as keyof typeof gradeColors] || "bg-gray-100 text-gray-800"}`}>
        {value}
      </span>
    ),
  },
  { key: "recordedBy", header: "Recorded By" },
];

export function AdminGradesPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [assessmentFilter, setAssessmentFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeRecord | null>(null);
  const [activeTab, setActiveTab] = useState("records");
  const [formData, setFormData] = useState({
    studentId: "",
    classId: "1",
    subjectId: "1",
    assessmentType: "Midterm Exam",
    score: 0,
    maxScore: 100,
    date: new Date().toISOString().split("T")[0],
  });

  const filteredGrades = mockGrades.filter((g) => {
    const matchesSearch = g.studentName.toLowerCase().includes(search.toLowerCase()) || g.subjectName.toLowerCase().includes(search.toLowerCase());
    const matchesClass = classFilter === "all" || g.className === classFilter;
    const matchesSubject = subjectFilter === "all" || g.subjectName === subjectFilter;
    const matchesAssessment = assessmentFilter === "all" || g.assessmentType === assessmentFilter;
    return matchesSearch && matchesClass && matchesSubject && matchesAssessment;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const percentage = Math.round((formData.score / formData.maxScore) * 100);
    if (editingGrade) {
      toast("Grade updated", { description: `Grade for ${formData.studentId} has been updated.` });
    } else {
      toast("Grade recorded", { description: `Grade for ${formData.studentId} has been recorded (${percentage}%).` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ studentId: "", classId: "1", subjectId: "1", assessmentType: "Midterm Exam", score: 0, maxScore: 100, date: new Date().toISOString().split("T")[0] });
    setEditingGrade(null);
  };

  const handleEdit = (grade: GradeRecord) => {
    setEditingGrade(grade);
    setFormData({
      studentId: grade.studentId,
      classId: "1",
      subjectId: "1",
      assessmentType: grade.assessmentType,
      score: grade.score,
      maxScore: grade.maxScore,
      date: grade.date,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (grade: GradeRecord) => {
    if (confirm(`Are you sure you want to delete this grade record?`)) {
      toast("Grade deleted", { description: `Grade record has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grades Management"
        description="Manage student grades, assessments, and report cards"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button variant="outline" size="sm">
              <Upload className="h-4 w-4 mr-2" />
              Import
            </Button>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Grade
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editingGrade ? "Edit Grade" : "Add Grade"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Student"
                      name="studentId"
                      value={formData.studentId}
                      onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                      required
                      placeholder="Student ID"
                      icon={<GraduationCap className="h-4 w-4" />}
                    />
                    <FormField
                      label="Class"
                      name="classId"
                      as="select"
                      value={formData.classId}
                      onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                      required
                      options={[
                        { value: "1", label: "9A" },
                        { value: "2", label: "9B" },
                        { value: "3", label: "11NS-A" },
                      ]}
                      icon={<GraduationCap className="h-4 w-4" />}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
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
                      icon={<FileText className="h-4 w-4" />}
                    />
                    <FormField
                      label="Assessment Type"
                      name="assessmentType"
                      as="select"
                      value={formData.assessmentType}
                      onChange={(e) => setFormData({ ...formData, assessmentType: e.target.value })}
                      required
                      options={[
                        { value: "Quiz 1", label: "Quiz 1" },
                        { value: "Quiz 2", label: "Quiz 2" },
                        { value: "Midterm Exam", label: "Midterm Exam" },
                        { value: "Final Exam", label: "Final Exam" },
                        { value: "Assignment", label: "Assignment" },
                        { value: "Project", label: "Project" },
                      ]}
                      icon={<Award className="h-4 w-4" />}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    <FormField
                      label="Score"
                      name="score"
                      type="number"
                      value={formData.score}
                      onChange={(e) => setFormData({ ...formData, score: parseFloat(e.target.value) })}
                      required
                      min={0}
                      icon={<Calculator className="h-4 w-4" />}
                    />
                    <FormField
                      label="Max Score"
                      name="maxScore"
                      type="number"
                      value={formData.maxScore}
                      onChange={(e) => setFormData({ ...formData, maxScore: parseFloat(e.target.value) })}
                      required
                      min={1}
                      icon={<Calculator className="h-4 w-4" />}
                    />
                    <FormField
                      label="Date"
                      name="date"
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      required
                      icon={<Calendar className="h-4 w-4" />}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel
                    </Button>
                    <Button type="submit">{editingGrade ? "Update" : "Record"}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="records">Grade Records</TabsTrigger>
          <TabsTrigger value="report-cards">Report Cards</TabsTrigger>
          <TabsTrigger value="analysis">Analysis</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="records">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search grades..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All Classes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    <SelectItem value="9A">9A</SelectItem>
                    <SelectItem value="9B">9B</SelectItem>
                    <SelectItem value="11NS-A">11NS-A</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="All Subjects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Subjects</SelectItem>
                    <SelectItem value="Mathematics">Mathematics</SelectItem>
                    <SelectItem value="English">English</SelectItem>
                    <SelectItem value="Amharic">Amharic</SelectItem>
                    <SelectItem value="Physics">Physics</SelectItem>
                    <SelectItem value="Chemistry">Chemistry</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={assessmentFilter} onValueChange={setAssessmentFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="Quiz 1">Quiz 1</SelectItem>
                    <SelectItem value="Quiz 2">Quiz 2</SelectItem>
                    <SelectItem value="Midterm Exam">Midterm Exam</SelectItem>
                    <SelectItem value="Final Exam">Final Exam</SelectItem>
                    <SelectItem value="Assignment">Assignment</SelectItem>
                    <SelectItem value="Project">Project</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DataTable
              data={filteredGrades}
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
                  <p className="text-gray-500 dark:text-gray-400">No grade records found</p>
                </div>
              }
            />
          </div>
        </TabsContent>

        <TabsContent value="report-cards">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Report Card Generation</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <FileText className="h-8 w-8" />
                <span>Generate Report Cards</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <FileText className="h-8 w-8" />
                <span>Preview Report Card</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <BarChart2 className="h-8 w-8" />
                <span>Grade Distribution</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Award className="h-8 w-8" />
                <span>Honor Roll</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Download className="h-8 w-8" />
                <span>Export All (PDF)</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Upload className="h-8 w-8" />
                <span>Import Grades</span>
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="analysis">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Grade Analysis</h3>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Class Average</p>
                <p className="text-3xl font-bold text-blue-600">78.5%</p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Pass Rate</p>
                <p className="text-3xl font-bold text-green-600">92%</p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">A Grades</p>
                <p className="text-3xl font-bold text-purple-600">28%</p>
              </div>
              <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">At Risk</p>
                <p className="text-3xl font-bold text-red-600">5%</p>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Grading Settings</h3>
            <div className="space-y-4">
              <h4 className="font-medium">Grading Scale</h4>
              <div className="grid gap-2 md:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Input type="text" value="A+" className="w-16" readOnly />
                  <Input type="text" value="97-100%" className="w-32" readOnly />
                  <span className="text-sm text-gray-500">Excellent</span>
                </div>
                <div className="flex items-center gap-2">
                  <Input type="text" value="A" className="w-16" readOnly />
                  <Input type="text" value="93-96%" className="w-32" readOnly />
                  <span className="text-sm text-gray-500">Excellent</span>
                </div>
                <div className="flex items-center gap-2">
                  <Input type="text" value="B+" className="w-16" readOnly />
                  <Input type="text" value="87-92%" className="w-32" readOnly />
                  <span className="text-sm text-gray-500">Good</span>
                </div>
                <div className="flex items-center gap-2">
                  <Input type="text" value="B" className="w-16" readOnly />
                  <Input type="text" value="83-86%" className="w-32" readOnly />
                  <span className="text-sm text-gray-500">Good</span>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}