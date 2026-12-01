import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Calendar, Clock, Users, BookOpen, Building2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface TimetableEntry {
  id: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
  semesterId: string;
  semesterName: string;
  academicYearName: string;
}

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const mockTimetable: TimetableEntry[] = [
  {
    id: "1",
    classId: "1",
    className: "9A",
    subjectId: "1",
    subjectName: "Mathematics",
    teacherId: "t1",
    teacherName: "Mr. Yohannes Bekele",
    dayOfWeek: 1,
    startTime: "08:00",
    endTime: "08:45",
    room: "Room 101",
    semesterId: "2",
    semesterName: "Semester 2",
    academicYearName: "2024-2025",
  },
  {
    id: "2",
    classId: "1",
    className: "9A",
    subjectId: "2",
    subjectName: "English",
    teacherId: "t2",
    teacherName: "Ms. Tigist Haile",
    dayOfWeek: 1,
    startTime: "08:50",
    endTime: "09:35",
    room: "Room 101",
    semesterId: "2",
    semesterName: "Semester 2",
    academicYearName: "2024-2025",
  },
  {
    id: "3",
    classId: "1",
    className: "9A",
    subjectId: "3",
    subjectName: "Amharic",
    teacherId: "t3",
    teacherName: "Mr. Dawit Mulugeta",
    dayOfWeek: 1,
    startTime: "09:40",
    endTime: "10:25",
    room: "Room 102",
    semesterId: "2",
    semesterName: "Semester 2",
    academicYearName: "2024-2025",
  },
];

const columns: Column<TimetableEntry>[] = [
  {
    key: "className",
    header: "Class",
    render: (value, row) => (
      <div className="font-medium">{value}</div>
    ),
  },
  {
    key: "dayOfWeek",
    header: "Day",
    render: (value) => daysOfWeek[value - 1] || value,
  },
  {
    key: "startTime",
    header: "Time",
    render: (value, row) => `${value} - ${row.endTime}`,
  },
  { key: "subjectName", header: "Subject" },
  { key: "teacherName", header: "Teacher" },
  { key: "room", header: "Room" },
  { key: "semesterName", header: "Semester" },
];

export function AdminTimetablePage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [formData, setFormData] = useState({
    classId: "1",
    subjectId: "1",
    teacherId: "t1",
    dayOfWeek: 1,
    startTime: "08:00",
    endTime: "08:45",
    room: "",
    semesterId: "2",
  });

  const filteredTimetable = mockTimetable.filter((t) => {
    const matchesSearch = t.className.toLowerCase().includes(search.toLowerCase()) ||
      t.subjectName.toLowerCase().includes(search.toLowerCase()) ||
      t.teacherName.toLowerCase().includes(search.toLowerCase());
    const matchesClass = classFilter === "all" || t.classId === classFilter;
    const matchesDay = dayFilter === "all" || t.dayOfWeek === parseInt(dayFilter);
    const matchesSemester = semesterFilter === "all" || t.semesterId === semesterFilter;
    return matchesSearch && matchesClass && matchesDay && matchesSemester;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingEntry) {
      toast({ title: "Timetable entry updated", description: `Entry for ${formData.classId} has been updated.` });
    } else {
      toast({ title: "Timetable entry created", description: `New entry added for ${formData.classId}.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ classId: "1", subjectId: "1", teacherId: "t1", dayOfWeek: 1, startTime: "08:00", endTime: "08:45", room: "", semesterId: "2" });
    setEditingEntry(null);
  };

  const handleEdit = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setFormData({
      classId: entry.classId,
      subjectId: entry.subjectId,
      teacherId: entry.teacherId,
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
      room: entry.room,
      semesterId: entry.semesterId,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (entry: TimetableEntry) => {
    if (confirm(`Are you sure you want to delete this timetable entry?`)) {
      toast({ title: "Entry deleted", description: `Timetable entry has been removed.` });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable Management"
        description="Manage class timetables, periods, and room assignments"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Entry
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingEntry ? "Edit Timetable Entry" : "Add Timetable Entry"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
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
                    icon={<Users className="h-4 w-4" />}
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
                      { value: "t3", label: "Mr. Dawit Mulugeta" },
                    ]}
                    icon={<Users className="h-4 w-4" />}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <FormField
                    label="Day"
                    name="dayOfWeek"
                    as="select"
                    value={formData.dayOfWeek}
                    onChange={(e) => setFormData({ ...formData, dayOfWeek: parseInt(e.target.value) })}
                    required
                    options={daysOfWeek.map((d, i) => ({ value: i + 1, label: d }))}
                    icon={<Calendar className="h-4 w-4" />}
                  />
                  <FormField
                    label="Start Time"
                    name="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    required
                    icon={<Clock className="h-4 w-4" />}
                  />
                  <FormField
                    label="End Time"
                    name="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    required
                    icon={<Clock className="h-4 w-4" />}
                  />
                </div>
                <FormField
                  label="Room"
                  name="room"
                  value={formData.room}
                  onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                  required
                  placeholder="e.g., Room 101"
                  icon={<Building2 className="h-4 w-4" />}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingEntry ? "Update" : "Create"}</Button>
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
                placeholder="Search timetable..."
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
                <SelectItem value="1">9A</SelectItem>
                <SelectItem value="2">9B</SelectItem>
                <SelectItem value="3">11NS-A</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dayFilter} onValueChange={setDayFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Days" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Days</SelectItem>
                {daysOfWeek.map((d, i) => (
                  <SelectItem key={i} value={i + 1}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={semesterFilter} onValueChange={setSemesterFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Semesters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Semesters</SelectItem>
                <SelectItem value="1">Semester 1 (2024-2025)</SelectItem>
                <SelectItem value="2">Semester 2 (2024-2025)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredTimetable}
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
              <p className="text-gray-500 dark:text-gray-400">No timetable entries found</p>
            </div>
          }
        />
      </div>
    </div>
  );
}