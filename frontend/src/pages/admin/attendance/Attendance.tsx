import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, Calendar, Users, Clock, CheckCircle, XCircle, MinusCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  date: string;
  status: "present" | "absent" | "late" | "excused";
  recordedBy: string;
  period?: string;
  note?: string;
}

const mockAttendance: AttendanceRecord[] = [
  {
    id: "1",
    studentId: "s1",
    studentName: "Abebe Kebede",
    className: "9A",
    date: "2024-11-18",
    status: "present",
    recordedBy: "Mr. Yohannes Bekele",
    period: "1st Period",
  },
  {
    id: "2",
    studentId: "s2",
    studentName: "Mekdes Alemu",
    className: "9A",
    date: "2024-11-18",
    status: "absent",
    recordedBy: "Mr. Yohannes Bekele",
    period: "1st Period",
    note: "Sick leave",
  },
  {
    id: "3",
    studentId: "s3",
    studentName: "Tadesse Lemma",
    className: "9B",
    date: "2024-11-18",
    status: "late",
    recordedBy: "Ms. Tigist Haile",
    period: "1st Period",
    note: "Arrived 15 min late",
  },
];

const statusColors = {
  present: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  absent: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  late: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  excused: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const statusIcons = {
  present: <CheckCircle className="h-4 w-4" />,
  absent: <XCircle className="h-4 w-4" />,
  late: <Clock className="h-4 w-4" />,
  excused: <MinusCircle className="h-4 w-4" />,
};

const columns: Column<AttendanceRecord>[] = [
  { key: "date", header: "Date", sortable: true },
  { key: "studentName", header: "Student" },
  { key: "className", header: "Class" },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value as keyof typeof statusColors]}`}>
        {statusIcons[value as keyof typeof statusIcons]}
        {value.charAt(0).toUpperCase() + value.slice(1)}
      </span>
    ),
  },
  { key: "period", header: "Period" },
  { key: "recordedBy", header: "Recorded By" },
  { key: "note", header: "Note" },
];

export function AdminAttendancePage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [activeTab, setActiveTab] = useState("records");
  const [formData, setFormData] = useState({
    studentId: "",
    classId: "1",
    date: new Date().toISOString().split("T")[0],
    status: "present",
    period: "1st Period",
    note: "",
  });

  const filteredAttendance = mockAttendance.filter((a) => {
    const matchesSearch = a.studentName.toLowerCase().includes(search.toLowerCase());
    const matchesDate = !dateFilter || a.date === dateFilter;
    const matchesClass = classFilter === "all" || a.className === classFilter;
    const matchesStatus = statusFilter === "all" || a.status === statusFilter;
    return matchesSearch && matchesDate && matchesClass && matchesStatus;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRecord) {
      toast("Attendance updated", { description: `Record for ${formData.studentId} has been updated.` });
    } else {
      toast("Attendance recorded", { description: `Attendance for ${formData.studentId} has been recorded.` });
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ studentId: "", classId: "1", date: new Date().toISOString().split("T")[0], status: "present", period: "1st Period", note: "" });
    setEditingRecord(null);
  };

  const handleEdit = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setFormData({
      studentId: record.studentId,
      classId: "1",
      date: record.date,
      status: record.status,
      period: record.period || "1st Period",
      note: record.note || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (record: AttendanceRecord) => {
    if (confirm(`Are you sure you want to delete this attendance record?`)) {
      toast("Record deleted", { description: `Attendance record has been removed.` });
    }
  };

  const stats = [
    { label: "Present", value: mockAttendance.filter(a => a.status === "present").length, color: "text-green-600", icon: <CheckCircle className="h-5 w-5" /> },
    { label: "Absent", value: mockAttendance.filter(a => a.status === "absent").length, color: "text-red-600", icon: <XCircle className="h-5 w-5" /> },
    { label: "Late", value: mockAttendance.filter(a => a.status === "late").length, color: "text-amber-600", icon: <Clock className="h-5 w-5" /> },
    { label: "Excused", value: mockAttendance.filter(a => a.status === "excused").length, color: "text-blue-600", icon: <MinusCircle className="h-5 w-5" /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Monitor and manage student attendance records"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Record Attendance
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editingRecord ? "Edit Attendance" : "Record Attendance"}</DialogTitle>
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
                  />
                  <FormField
                    label="Class"
                    name="classId"
                    type="select"
                    value={formData.classId}
                    onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                    required
                    options={[
                      { value: "1", label: "9A" },
                      { value: "2", label: "9B" },
                      { value: "3", label: "11NS-A" },
                    ]}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Date"
                    name="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                  <FormField
                    label="Period"
                    name="period"
                    type="select"
                    value={formData.period}
                    onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                    required
                    options={[
                      { value: "1st Period", label: "1st Period" },
                      { value: "2nd Period", label: "2nd Period" },
                      { value: "3rd Period", label: "3rd Period" },
                      { value: "4th Period", label: "4th Period" },
                      { value: "5th Period", label: "5th Period" },
                      { value: "6th Period", label: "6th Period" },
                    ]}
                  />
                </div>
                <FormField
                  label="Status"
                  name="status"
                  type="select"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  required
                  options={[
                    { value: "present", label: "Present" },
                    { value: "absent", label: "Absent" },
                    { value: "late", label: "Late" },
                    { value: "excused", label: "Excused" },
                  ]}
                />
                <FormField
                  label="Note"
                  name="note"
                  type="textarea"
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  placeholder="Optional note"
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button type="submit">{editingRecord ? "Update" : "Record"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-4">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-gray-100 dark:bg-gray-800 ${stat.color}`}>
                {stat.icon}
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="records">Attendance Records</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="records">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search attendance..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-40"
                />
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
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                    <SelectItem value="late">Late</SelectItem>
                    <SelectItem value="excused">Excused</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DataTable
              data={filteredAttendance}
              columns={columns}
              keyExtractor={(row) => row.id}
              actions={(row) => (
                <div className="flex items-center justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => handleEdit(row)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleDelete(row)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
              pagination={{
                page: 1,
                pageSize: 10,
                total: filteredAttendance.length,
                onPageChange: () => {},
                onPageSizeChange: () => {},
                pageSizeOptions: [10, 25, 50, 100],
              }}
              emptyMessage="No attendance records found"
            />
          </div>
        </TabsContent>

        <TabsContent value="reports">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Attendance Reports</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Calendar className="h-8 w-8" />
                <span>Daily Report</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Calendar className="h-8 w-8" />
                <span>Weekly Report</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Calendar className="h-8 w-8" />
                <span>Monthly Report</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Users className="h-8 w-8" />
                <span>Student Summary</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <Users className="h-8 w-8" />
                <span>Class Summary</span>
              </Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
                <AlertCircle className="h-8 w-8" />
                <span>Low Attendance</span>
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Attendance Settings</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Auto-mark absent after late threshold</p>
                  <p className="text-sm text-gray-500">Mark students absent if they arrive more than X minutes late</p>
                </div>
                <Input type="number" value="15" className="w-24" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Require note for excused absences</p>
                  <p className="text-sm text-gray-500">Mandatory note when marking absence as excused</p>
                </div>
                <Button variant="outline">Enabled</Button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Parent notification on absence</p>
                  <p className="text-sm text-gray-500">Automatically notify parents when student is marked absent</p>
                </div>
                <Button variant="outline">Enabled</Button>
              </div>
            </div>
          </div>
        </TabsContent>
    </Tabs>
    </div>
  );
}