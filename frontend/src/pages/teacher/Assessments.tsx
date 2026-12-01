import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { gradesApi, academicApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, FileText, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Assessment, AssessmentType, Class, Subject } from "@/types/api";
import { formatDate } from "@/lib/utils";

function statusBadge(isPublished: boolean) {
  return isPublished ? (
    <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
      Published
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
      Draft
    </span>
  );
}

const EMPTY_FORM = {
  name: "",
  typeId: "",
  classId: "",
  subjectId: "",
  maxScore: 100,
  date: new Date().toISOString().split("T")[0],
  description: "",
};

export function TeacherAssessments() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Assessment | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  // My classes
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ["my-classes"],
    queryFn: () => academicApi.getMyClasses({ take: 100 }),
  });

  // Subjects for selected filter class
  const { data: filterSubjectsData } = useQuery({
    queryKey: ["class-subjects", filterClassId],
    queryFn: () => academicApi.getSubjectsByClass(filterClassId),
    enabled: !!filterClassId,
  });

  // Subjects for form class
  const { data: formSubjectsData } = useQuery({
    queryKey: ["class-subjects", form.classId],
    queryFn: () => academicApi.getSubjectsByClass(form.classId),
    enabled: !!form.classId,
  });

  // Assessment types
  const { data: typesData } = useQuery({
    queryKey: ["assessment-types"],
    queryFn: () => gradesApi.getAssessmentTypes(),
  });

  // Assessments list
  const {
    data: assessmentsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "teacher-assessments",
      filterClassId,
      filterSubjectId,
      page,
      pageSize,
    ],
    queryFn: () =>
      gradesApi.getAssessments({
        skip: (page - 1) * pageSize,
        take: pageSize,
        classId: filterClassId || undefined,
        subjectId: filterSubjectId || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (data: typeof EMPTY_FORM) => gradesApi.createAssessment(data),
    onSuccess: () => {
      toast.success("Assessment created");
      queryClient.invalidateQueries({ queryKey: ["teacher-assessments"] });
      setDialogOpen(false);
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || "Failed to create assessment"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof EMPTY_FORM> }) =>
      gradesApi.updateAssessment(id, data),
    onSuccess: () => {
      toast.success("Assessment updated");
      queryClient.invalidateQueries({ queryKey: ["teacher-assessments"] });
      setDialogOpen(false);
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || "Failed to update assessment"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => gradesApi.deleteAssessment(id),
    onSuccess: () => {
      toast.success("Assessment deleted");
      queryClient.invalidateQueries({ queryKey: ["teacher-assessments"] });
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.message || "Failed to delete assessment"),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  };

  const openEdit = (a: Assessment) => {
    setEditing(a);
    setForm({
      name: a.name,
      typeId: a.typeId,
      classId: "",
      subjectId: a.subjectId || "",
      maxScore: a.maxScore,
      date: a.date.split("T")[0],
      description: a.description || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!form.name || !form.typeId || !form.maxScore || !form.date) {
      toast.error("Name, type, max score, and date are required");
      return;
    }
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const columns: Column<Assessment>[] = [
    {
      key: "name",
      header: "Title",
      accessor: (a) => <span className="font-medium">{a.name}</span>,
      sortable: true,
    },
    {
      key: "type",
      header: "Type",
      accessor: (a) => a.type?.name ?? "—",
    },
    {
      key: "subject",
      header: "Subject",
      accessor: (a) => a.subject?.name ?? "—",
    },
    {
      key: "maxScore",
      header: "Max Marks",
      accessor: (a) => a.maxScore,
      align: "center",
    },
    {
      key: "date",
      header: "Due Date",
      accessor: (a) => formatDate(a.date),
      sortable: true,
    },
    {
      key: "isPublished",
      header: "Status",
      accessor: (a) => statusBadge(a.isPublished),
      align: "center",
    },
  ];

  const assessments: Assessment[] = assessmentsData?.data ?? [];
  const total: number = assessmentsData?.meta?.total ?? 0;

  if (isLoading && !filterClassId) {
    return <LoadingState message="Loading assessments..." />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Failed to load assessments"
        message="An error occurred while fetching assessments."
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments"
        description="Manage your class assessments and exam schedules."
        action={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Assessment
          </Button>
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="w-full sm:w-56">
              <Label className="mb-1 block text-sm font-medium">Class</Label>
              <Select
                value={filterClassId}
                onValueChange={(v) => {
                  setFilterClassId(v);
                  setFilterSubjectId("");
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Classes</SelectItem>
                  {classesData?.data?.map((c: Class) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.gradeLevel?.name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-56">
              <Label className="mb-1 block text-sm font-medium">Subject</Label>
              <Select
                value={filterSubjectId}
                onValueChange={(v) => {
                  setFilterSubjectId(v);
                  setPage(1);
                }}
                disabled={!filterClassId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All subjects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Subjects</SelectItem>
                  {filterSubjectsData?.map((s: Subject) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {isLoading ? (
        <LoadingState message="Loading assessments..." />
      ) : assessments.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-10 w-10 text-gray-400" />}
          title="No assessments found"
          description="Create your first assessment to get started."
          action={
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Create Assessment
            </Button>
          }
        />
      ) : (
        <DataTable<Assessment>
          data={assessments}
          columns={columns}
          keyExtractor={(a) => a.id}
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: (s) => { setPageSize(s); setPage(1); },
          }}
          actions={(a) => (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => openEdit(a)}
                aria-label="Edit assessment"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteMutation.mutate(a.id)}
                disabled={deleteMutation.isPending}
                aria-label="Delete assessment"
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </>
          )}
        />
      )}

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Assessment" : "Create Assessment"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="a-name">Title *</Label>
              <Input
                id="a-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Mid-term Exam"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="a-type">Type *</Label>
                <Select
                  value={form.typeId}
                  onValueChange={(v) => setForm({ ...form, typeId: v })}
                >
                  <SelectTrigger id="a-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {typesData?.data?.map((t: AssessmentType) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="a-maxscore">Max Marks *</Label>
                <Input
                  id="a-maxscore"
                  type="number"
                  min={1}
                  value={form.maxScore}
                  onChange={(e) =>
                    setForm({ ...form, maxScore: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="a-class">Class</Label>
                <Select
                  value={form.classId}
                  onValueChange={(v) =>
                    setForm({ ...form, classId: v, subjectId: "" })
                  }
                >
                  <SelectTrigger id="a-class">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classesData?.data?.map((c: Class) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="a-subject">Subject</Label>
                <Select
                  value={form.subjectId}
                  onValueChange={(v) => setForm({ ...form, subjectId: v })}
                  disabled={!form.classId}
                >
                  <SelectTrigger id="a-subject">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {formSubjectsData?.map((s: Subject) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="a-date">Due Date *</Label>
              <Input
                id="a-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="a-desc">Description</Label>
              <Input
                id="a-desc"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Optional description"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {editing ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
