import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Search, Edit, Trash2, Calendar, Clock, Users, BookOpen, Building2, Loader2, AlertCircle, CheckCircle2, Layers } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import {
  useClasses,
  useSubjects,
  useAcademicTimetable,
  useAcademicCreateTimetableEntry,
  useAcademicUpdateTimetableEntry,
  useAcademicDeleteTimetableEntry,
  useGradeLevels,
  useAcademicYears,
  useSemesters,
  useSchoolDays,
  useUpsertSchoolDays,
  usePeriods,
  useCreatePeriod,
  useDeletePeriod,
  useClassrooms,
  useCreateClassroom,
  useDeleteClassroom,
  useTimetables,
  useCreateTimetable,
  usePublishTimetable,
} from "@/hooks/useAcademic";
import { useTeachers } from "@/hooks/useUsers";
import type { Class, Teacher, Subject, GradeLevel, TimetableEntry, Semester, Period, Classroom, ClassroomType } from "@/types/api";

const defaultDays = [
  { dayOfWeek: 1, name: "Monday", isActive: true, order: 1 },
  { dayOfWeek: 2, name: "Tuesday", isActive: true, order: 2 },
  { dayOfWeek: 3, name: "Wednesday", isActive: true, order: 3 },
  { dayOfWeek: 4, name: "Thursday", isActive: true, order: 4 },
  { dayOfWeek: 5, name: "Friday", isActive: true, order: 5 },
  { dayOfWeek: 6, name: "Saturday", isActive: false, order: 6 },
  { dayOfWeek: 0, name: "Sunday", isActive: false, order: 7 },
];

const daysOfWeekNames: Record<number, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

interface TimetableEntryDisplay extends TimetableEntry {
  subjectName: string;
  teacherName: string;
  className: string;
  classroomLabel: string;
  semesterName: string;
}

const columns: Column<TimetableEntryDisplay>[] = [
  {
    key: "className",
    header: "Class",
    render: (value) => <div className="font-medium">{value}</div>,
  },
  {
    key: "dayOfWeek",
    header: "Day",
    render: (value) => daysOfWeekNames[value] || value,
  },
  {
    key: "startTime",
    header: "Time",
    render: (value, row) => `${value} - ${row.endTime}`,
  },
  { key: "subjectName", header: "Subject" },
  { key: "teacherName", header: "Teacher" },
  { key: "classroomLabel", header: "Classroom / Room" },
  { key: "semesterName", header: "Semester" },
];

export function AdminTimetablePage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const schoolId = user?.schoolId || "";

  const [activeTab, setActiveTab] = useState<"schedule" | "days" | "periods" | "classrooms">("schedule");
  const [search, setSearch] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("all");
  const [selectedTimetableId, setSelectedTimetableId] = useState<string>("legacy");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isVersionDialogOpen, setIsVersionDialogOpen] = useState(false);
  const [versionName, setVersionName] = useState("");
  const [editingEntry, setEditingEntry] = useState<TimetableEntryDisplay | null>(null);
  const [formData, setFormData] = useState({
    classId: "",
    subjectId: "",
    teacherId: "",
    periodId: "",
    classroomId: "",
    dayOfWeek: 1,
    startTime: "08:00",
    endTime: "08:45",
    room: "",
    semesterId: "",
  });

  // Config sub-forms
  const [newPeriod, setNewPeriod] = useState({ name: "", startTime: "08:00", endTime: "08:45", order: 1, isBreak: false });
  const [newClassroom, setNewClassroom] = useState<{ name: string; code: string; capacity: string; type: ClassroomType }>({
    name: "",
    code: "",
    capacity: "45",
    type: "CLASSROOM",
  });

  // Queries
  const { data: classesData, isLoading: classesLoading } = useClasses({ take: 200 });
  const { data: academicYearsData } = useAcademicYears(schoolId, { take: 20 });
  const activeYear = academicYearsData?.data?.find((y) => y.status === "ACTIVE" || y.isCurrent) || academicYearsData?.data?.[0];
  const firstAcademicYearId = activeYear?.id || "";
  const { data: semestersData, isLoading: semestersLoading } = useSemesters(firstAcademicYearId);

  const selectedClass = classesData?.data?.find((c: Class) => c.id === selectedClassId);
  const firstGradeLevelId = selectedClass?.gradeLevelId || classesData?.data?.[0]?.gradeLevelId || "";
  const { data: subjectsData, isLoading: subjectsLoading } = useSubjects(firstGradeLevelId, { take: 200 });
  const { data: teachersData, isLoading: teachersLoading } = useTeachers({ take: 200 });
  const { data: gradeLevelsData } = useGradeLevels(schoolId, { take: 20 });

  const { data: schoolDaysData } = useSchoolDays(schoolId);
  const { data: periodsData } = usePeriods(schoolId);
  const { data: classroomsData } = useClassrooms(schoolId);
  const { data: timetablesData, refetch: refetchTimetables } = useTimetables({
    schoolId,
    academicYearId: firstAcademicYearId || undefined,
  });

  const activeTimetableFilter = selectedTimetableId !== "legacy" ? selectedTimetableId : undefined;
  const { data: timetableData, isLoading: timetableLoading, refetch: refetchTimetable } = useAcademicTimetable(
    selectedClassId,
    activeTimetableFilter,
  );

  // Mutations
  const createMutation = useAcademicCreateTimetableEntry();
  const updateMutation = useAcademicUpdateTimetableEntry();
  const deleteMutation = useAcademicDeleteTimetableEntry();
  const upsertDaysMutation = useUpsertSchoolDays();
  const createPeriodMutation = useCreatePeriod();
  const deletePeriodMutation = useDeletePeriod();
  const createClassroomMutation = useCreateClassroom();
  const deleteClassroomMutation = useDeleteClassroom();
  const createTimetableMutation = useCreateTimetable();
  const publishTimetableMutation = usePublishTimetable();

  const isMutating = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const schoolDays = schoolDaysData && schoolDaysData.length > 0 ? schoolDaysData : defaultDays;
  const activeSchoolDays = schoolDays.filter((d) => d.isActive);
  const periods: Period[] = periodsData || [];
  const teachingPeriods = periods.filter((p) => !p.isBreak && p.isActive);
  const classrooms: Classroom[] = classroomsData || [];
  const timetables = timetablesData || [];
  const selectedTimetable = timetables.find((t) => t.id === selectedTimetableId);

  // Transform timetable entries
  const rawTimetableEntries: TimetableEntry[] = Array.isArray(timetableData)
    ? timetableData
    : ((timetableData as { data?: TimetableEntry[] } | undefined)?.data ?? []);
  const timetableEntries: TimetableEntryDisplay[] = rawTimetableEntries.map(
    (entry: TimetableEntry) => {
      const cls = classesData?.data?.find((c: Class) => c.id === entry.classId);
      const subject = entry.subject || subjectsData?.data?.find((s: Subject) => s.id === entry.subjectId);
      const teacher = entry.teacher || teachersData?.data?.find((t: Teacher) => t.id === entry.teacherId);
      const semester = semestersData?.find((sem: Semester) => sem.id === entry.semesterId);
      const classroom = entry.classroom || classrooms.find((r) => r.id === entry.classroomId);

      return {
        ...entry,
        className: cls?.name || "Unknown Class",
        subjectName: subject?.name || "Unknown Subject",
        teacherName: entry.teacherId && teacher?.user ? `${teacher.user.firstName} ${teacher.user.lastName}` : "Unassigned",
        classroomLabel: classroom ? `${classroom.name} (${classroom.code})` : entry.room || "—",
        semesterName: semester?.name || "All",
      };
    },
  );

  const filteredTimetable = timetableEntries.filter((t) => {
    const matchesSearch =
      t.className.toLowerCase().includes(search.toLowerCase()) ||
      t.subjectName.toLowerCase().includes(search.toLowerCase()) ||
      t.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      t.classroomLabel.toLowerCase().includes(search.toLowerCase());
    const matchesSemester = selectedSemesterId === "all" || t.semesterId === selectedSemesterId;
    return matchesSearch && matchesSemester;
  });

  const handlePeriodChange = (periodId: string) => {
    const period = periods.find((p) => p.id === periodId);
    setFormData((prev) => ({
      ...prev,
      periodId,
      startTime: period ? period.startTime : prev.startTime,
      endTime: period ? period.endTime : prev.endTime,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        subjectId: formData.subjectId,
        teacherId: formData.teacherId || undefined,
        timetableId: activeTimetableFilter,
        periodId: formData.periodId || undefined,
        classroomId: formData.classroomId || undefined,
        dayOfWeek: formData.dayOfWeek,
        startTime: formData.startTime,
        endTime: formData.endTime,
        room: formData.room || undefined,
        semesterId: formData.semesterId || undefined,
      };

      if (editingEntry) {
        await updateMutation.mutateAsync({ id: editingEntry.id, data: payload });
        toast("Timetable entry updated", { description: "Entry has been updated successfully." });
      } else {
        await createMutation.mutateAsync({ classId: formData.classId || selectedClassId, data: payload });
        toast("Timetable entry created", { description: "New entry added successfully." });
      }
      setIsDialogOpen(false);
      resetForm();
      refetchTimetable();
    } catch (error: any) {
      toast("Scheduling Conflict / Error", {
        description: error?.message || "Failed to save entry. Please check for conflicts.",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      classId: selectedClassId,
      subjectId: "",
      teacherId: "",
      periodId: "",
      classroomId: "",
      dayOfWeek: activeSchoolDays[0]?.dayOfWeek ?? 1,
      startTime: "08:00",
      endTime: "08:45",
      room: "",
      semesterId: selectedSemesterId !== "all" ? selectedSemesterId : semestersData?.[0]?.id || "",
    });
    setEditingEntry(null);
  };

  const handleEdit = (entry: TimetableEntryDisplay) => {
    setEditingEntry(entry);
    setFormData({
      classId: entry.classId,
      subjectId: entry.subjectId,
      teacherId: entry.teacherId || "",
      periodId: entry.periodId || "",
      classroomId: entry.classroomId || "",
      dayOfWeek: entry.dayOfWeek,
      startTime: entry.startTime,
      endTime: entry.endTime,
      room: entry.room || "",
      semesterId: entry.semesterId || "",
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (entry: TimetableEntryDisplay) => {
    if (confirm(`Are you sure you want to delete this timetable entry for ${entry.subjectName}?`)) {
      try {
        await deleteMutation.mutateAsync(entry.id);
        toast("Entry deleted", { description: "Timetable entry has been removed." });
        refetchTimetable();
      } catch (error: any) {
        toast("Error", { description: error?.message || "Failed to delete entry." });
      }
    }
  };

  const handleToggleDay = async (dayOfWeek: number) => {
    if (!schoolId) return;
    const updated = schoolDays.map((d) =>
      d.dayOfWeek === dayOfWeek
        ? { dayOfWeek: d.dayOfWeek, name: d.name, isActive: !d.isActive, order: d.order }
        : { dayOfWeek: d.dayOfWeek, name: d.name, isActive: d.isActive, order: d.order },
    );
    try {
      await upsertDaysMutation.mutateAsync({ schoolId, days: updated });
      toast("School days updated", { description: "Configured school days saved." });
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to save school days." });
    }
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    try {
      await createPeriodMutation.mutateAsync({ schoolId, data: newPeriod });
      toast("Period added", { description: `${newPeriod.name} has been created.` });
      setNewPeriod({ name: "", startTime: "08:00", endTime: "08:45", order: periods.length + 2, isBreak: false });
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to create period." });
    }
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    try {
      await createClassroomMutation.mutateAsync({
        schoolId,
        data: {
          name: newClassroom.name,
          code: newClassroom.code,
          capacity: newClassroom.capacity ? Number(newClassroom.capacity) : undefined,
          type: newClassroom.type,
        },
      });
      toast("Classroom added", { description: `${newClassroom.name} has been created.` });
      setNewClassroom({ name: "", code: "", capacity: "45", type: "CLASSROOM" });
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to create classroom." });
    }
  };

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !firstAcademicYearId || !versionName.trim()) return;
    try {
      const created = await createTimetableMutation.mutateAsync({
        schoolId,
        academicYearId: firstAcademicYearId,
        semesterId: selectedSemesterId !== "all" ? selectedSemesterId : undefined,
        name: versionName.trim(),
        cloneFromTimetableId: activeTimetableFilter,
      });
      setSelectedTimetableId(created.id);
      setVersionName("");
      setIsVersionDialogOpen(false);
      refetchTimetables();
      toast("Timetable version created", { description: `Draft v${created.version} created.` });
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to create timetable version." });
    }
  };

  const handlePublishTimetable = async () => {
    if (!selectedTimetable || selectedTimetable.status !== "DRAFT") return;
    try {
      await publishTimetableMutation.mutateAsync(selectedTimetable.id);
      refetchTimetables();
      toast("Timetable published", { description: `Version v${selectedTimetable.version} is now published.` });
    } catch (error: any) {
      toast("Error", { description: error?.message || "Failed to publish timetable." });
    }
  };

  const classOptions = (classesData?.data || []).map((c: Class) => {
    const gradeLevel = gradeLevelsData?.data?.find((g: GradeLevel) => g.id === c.gradeLevelId);
    return { value: c.id, label: `${c.name} (${gradeLevel?.name || "Unknown Grade"})` };
  });

  const subjectOptions = (subjectsData?.data || []).map((s: Subject) => ({ value: s.id, label: s.name }));
  const teacherOptions = (teachersData?.data || []).map((t: Teacher) => ({
    value: t.id,
    label: t.user ? `${t.user.firstName} ${t.user.lastName}` : "Unknown Teacher",
  }));
  const semesterOptions = (semestersData || []).map((s: Semester) => ({ value: s.id, label: s.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timetable Management"
        description="Configure school days, periods, classrooms, timetable versions, and conflict-free schedules"
        action={
          <div className="flex items-center gap-2">
            <Dialog open={isVersionDialogOpen} onOpenChange={setIsVersionDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" disabled={!schoolId || !firstAcademicYearId}>
                  <Layers className="h-4 w-4 mr-2" />
                  New Version
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create Timetable Version</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateVersion} className="space-y-4">
                  <FormField
                    label="Version Name"
                    name="versionName"
                    value={versionName}
                    onChange={(e) => setVersionName(e.target.value)}
                    placeholder="e.g., Semester 1 Draft"
                    required
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsVersionDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={createTimetableMutation.isPending}>
                      Create Draft
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {selectedTimetable?.status === "DRAFT" && (
              <Button variant="secondary" onClick={handlePublishTimetable} disabled={publishTimetableMutation.isPending}>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Publish v{selectedTimetable.version}
              </Button>
            )}

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button disabled={isMutating || !selectedClassId} onClick={resetForm}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Entry
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editingEntry ? "Edit Timetable Entry" : "Add Timetable Entry"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {(createMutation.isError || updateMutation.isError) && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                      <AlertCircle className="h-4 w-4 mr-1 inline" />
                      {((createMutation.error || updateMutation.error) as any)?.message || "Failed to save. Please check for conflicts."}
                    </div>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Class"
                      name="classId"
                      as="select"
                      value={formData.classId || selectedClassId}
                      onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                      required
                      options={classOptions}
                      icon={<Users className="h-4 w-4" />}
                      disabled={classesLoading || !!editingEntry}
                    />
                    <FormField
                      label="Semester"
                      name="semesterId"
                      as="select"
                      value={formData.semesterId}
                      onChange={(e) => setFormData({ ...formData, semesterId: e.target.value })}
                      options={[{ value: "", label: "All / Unspecified" }, ...semesterOptions]}
                      icon={<Calendar className="h-4 w-4" />}
                      disabled={semestersLoading}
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
                      options={subjectOptions}
                      icon={<BookOpen className="h-4 w-4" />}
                      disabled={subjectsLoading}
                    />
                    <FormField
                      label="Teacher"
                      name="teacherId"
                      as="select"
                      value={formData.teacherId}
                      onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                      options={[{ value: "", label: "No teacher assigned" }, ...teacherOptions]}
                      icon={<Users className="h-4 w-4" />}
                      disabled={teachersLoading}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Day"
                      name="dayOfWeek"
                      as="select"
                      value={String(formData.dayOfWeek)}
                      onChange={(e) => setFormData({ ...formData, dayOfWeek: parseInt(e.target.value) })}
                      required
                      options={activeSchoolDays.map((d) => ({ value: String(d.dayOfWeek), label: d.name }))}
                      icon={<Calendar className="h-4 w-4" />}
                    />
                    <FormField
                      label="Configured Period (Optional)"
                      name="periodId"
                      as="select"
                      value={formData.periodId}
                      onChange={(e) => handlePeriodChange(e.target.value)}
                      options={[
                        { value: "", label: "Custom Time Slot" },
                        ...teachingPeriods.map((p) => ({
                          value: p.id,
                          label: `${p.name} (${p.startTime}-${p.endTime})`,
                        })),
                      ]}
                      icon={<Clock className="h-4 w-4" />}
                    />
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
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
                  <div className="grid gap-4 md:grid-cols-2">
                    <FormField
                      label="Classroom (Configured)"
                      name="classroomId"
                      as="select"
                      value={formData.classroomId}
                      onChange={(e) => setFormData({ ...formData, classroomId: e.target.value })}
                      options={[
                        { value: "", label: "None / Free-text room" },
                        ...classrooms.filter((c) => c.isActive).map((c) => ({
                          value: c.id,
                          label: `${c.name} (${c.code})`,
                        })),
                      ]}
                      icon={<Building2 className="h-4 w-4" />}
                    />
                    <FormField
                      label="Room Label (Fallback)"
                      name="room"
                      value={formData.room}
                      onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                      placeholder="e.g., Room 101"
                      icon={<Building2 className="h-4 w-4" />}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isMutating}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isMutating}>
                      {isMutating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Saving...
                        </>
                      ) : editingEntry ? (
                        "Update"
                      ) : (
                        "Create"
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        {[
          { id: "schedule", label: "Class Timetable" },
          { id: "days", label: "School Days" },
          { id: "periods", label: "Periods & Breaks" },
          { id: "classrooms", label: "Classrooms" },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab(tab.id as any)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === "schedule" && (
        <>
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Select Class:</label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId} disabled={classesLoading}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder={classesLoading ? "Loading..." : "Select a class..."} />
                </SelectTrigger>
                <SelectContent>
                  {classOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedTimetableId} onValueChange={setSelectedTimetableId}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Timetable Version" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="legacy">Default (Unversioned)</SelectItem>
                  {timetables.map((tt) => (
                    <SelectItem key={tt.id} value={tt.id}>
                      v{tt.version} — {tt.name} ({tt.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedSemesterId} onValueChange={setSelectedSemesterId} disabled={semestersLoading}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder={semestersLoading ? "Loading..." : "All Semesters"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Semesters</SelectItem>
                  {semesterOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedClassId && (
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {timetableEntries.length} entries
                </span>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search timetable..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            {!selectedClassId ? (
              <div className="p-12 text-center text-gray-500 dark:text-gray-400">
                Please select a class to view and manage its timetable
              </div>
            ) : timetableLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-green-600" />
              </div>
            ) : filteredTimetable.length === 0 ? (
              <div className="p-12 text-center text-gray-500 dark:text-gray-400">
                No timetable entries for this class yet. Click "Add Entry" to create one.
              </div>
            ) : (
              <DataTable
                data={filteredTimetable}
                columns={columns}
                keyExtractor={(r: any) => r.id}
                actions={[
                  { label: "Edit", icon: <Edit className="h-4 w-4" />, onClick: handleEdit },
                  { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onClick: handleDelete, variant: "destructive" },
                ]}
              />
            )}
          </div>
        </>
      )}

      {activeTab === "days" && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h3 className="text-lg font-semibold">Configurable School Days</h3>
          <p className="text-sm text-gray-500">Toggle active school days allowed in timetable scheduling.</p>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {schoolDays.map((day) => (
              <button
                key={day.dayOfWeek}
                type="button"
                onClick={() => handleToggleDay(day.dayOfWeek)}
                className={`p-4 rounded-lg border text-left transition ${
                  day.isActive
                    ? "border-green-500 bg-green-50 dark:bg-green-950/30"
                    : "border-gray-200 dark:border-gray-700 opacity-70"
                }`}
              >
                <div className="font-medium">{day.name}</div>
                <div className="text-xs text-gray-500 mt-1">{day.isActive ? "Active School Day" : "Inactive"}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === "periods" && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          <form onSubmit={handleCreatePeriod} className="grid gap-4 md:grid-cols-6 items-end">
            <FormField
              label="Period Name"
              name="periodName"
              value={newPeriod.name}
              onChange={(e) => setNewPeriod({ ...newPeriod, name: e.target.value })}
              placeholder="Period 1 or Break"
              required
            />
            <FormField
              label="Start"
              name="periodStart"
              type="time"
              value={newPeriod.startTime}
              onChange={(e) => setNewPeriod({ ...newPeriod, startTime: e.target.value })}
              required
            />
            <FormField
              label="End"
              name="periodEnd"
              type="time"
              value={newPeriod.endTime}
              onChange={(e) => setNewPeriod({ ...newPeriod, endTime: e.target.value })}
              required
            />
            <FormField
              label="Order"
              name="periodOrder"
              type="number"
              value={String(newPeriod.order)}
              onChange={(e) => setNewPeriod({ ...newPeriod, order: Number(e.target.value) })}
              required
            />
            <label className="flex items-center gap-2 text-sm pb-2">
              <input
                type="checkbox"
                checked={newPeriod.isBreak}
                onChange={(e) => setNewPeriod({ ...newPeriod, isBreak: e.target.checked })}
              />
              Break Period
            </label>
            <Button type="submit" disabled={createPeriodMutation.isPending}>Add Period</Button>
          </form>

          <div className="space-y-2">
            {periods.length === 0 ? (
              <p className="text-sm text-gray-500">No periods configured yet.</p>
            ) : (
              periods.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 border rounded-md">
                  <div>
                    <span className="font-medium">{p.order}. {p.name}</span>{" "}
                    <span className="text-sm text-gray-500">({p.startTime} - {p.endTime})</span>
                    {p.isBreak && (
                      <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Break</span>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deletePeriodMutation.mutate(p.id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "classrooms" && (
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          <form onSubmit={handleCreateClassroom} className="grid gap-4 md:grid-cols-5 items-end">
            <FormField
              label="Room Name"
              name="roomName"
              value={newClassroom.name}
              onChange={(e) => setNewClassroom({ ...newClassroom, name: e.target.value })}
              placeholder="Grade 9A Room"
              required
            />
            <FormField
              label="Code"
              name="roomCode"
              value={newClassroom.code}
              onChange={(e) => setNewClassroom({ ...newClassroom, code: e.target.value })}
              placeholder="RM-101"
              required
            />
            <FormField
              label="Capacity"
              name="roomCapacity"
              type="number"
              value={newClassroom.capacity}
              onChange={(e) => setNewClassroom({ ...newClassroom, capacity: e.target.value })}
            />
            <FormField
              label="Type"
              name="roomType"
              as="select"
              value={newClassroom.type}
              onChange={(e) => setNewClassroom({ ...newClassroom, type: e.target.value as ClassroomType })}
              options={[
                { value: "CLASSROOM", label: "Classroom" },
                { value: "LAB", label: "Science Lab" },
                { value: "COMPUTER_LAB", label: "Computer Lab" },
                { value: "LIBRARY", label: "Library" },
                { value: "HALL", label: "Hall" },
              ]}
            />
            <Button type="submit" disabled={createClassroomMutation.isPending}>Add Classroom</Button>
          </form>

          <div className="space-y-2">
            {classrooms.length === 0 ? (
              <p className="text-sm text-gray-500">No classrooms configured yet.</p>
            ) : (
              classrooms.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-3 border rounded-md">
                  <div>
                    <span className="font-medium">{c.name}</span>{" "}
                    <span className="text-sm text-gray-500">({c.code} • {c.type}{c.capacity ? ` • Cap ${c.capacity}` : ""})</span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteClassroomMutation.mutate(c.id)}>
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
