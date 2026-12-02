import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, Settings, Scale, Loader2, Copy, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useAcademicYears } from "@/hooks/useAcademic";
import { useGradingPolicies, useCreateGradingPolicy, useUpdateGradingPolicy, useDeleteGradingPolicy } from "@/hooks/useAcademic";
import type { GradingPolicyVersion, AcademicYear } from "@/types/api";

const defaultAssessmentWeights: Record<string, number> = {
  classwork: 10,
  homework: 10,
  quiz: 10,
  midterm: 30,
  final: 40,
};

const defaultGradingScale: Record<string, { min: number; max: number; label: string }> = {
  "A+": { min: 97, max: 100, label: "Excellent" },
  "A": { min: 93, max: 96, label: "Excellent" },
  "A-": { min: 90, max: 92, label: "Excellent" },
  "B+": { min: 87, max: 89, label: "Very Good" },
  "B": { min: 83, max: 86, label: "Very Good" },
  "B-": { min: 80, max: 82, label: "Very Good" },
  "C+": { min: 77, max: 79, label: "Good" },
  "C": { min: 73, max: 76, label: "Good" },
  "C-": { min: 70, max: 72, label: "Good" },
  "D+": { min: 67, max: 69, label: "Satisfactory" },
  "D": { min: 63, max: 66, label: "Satisfactory" },
  "D-": { min: 60, max: 62, label: "Satisfactory" },
  "F": { min: 0, max: 59, label: "Fail" },
};

const defaultSemesterWeights: Record<string, number> = {
  semester1: 50,
  semester2: 50,
};

const columns: Column<GradingPolicyVersion>[] = [
  {
    key: "name",
    header: "Policy Name",
    render: (value, row) => (
      <div>
        <div className="font-medium">{value}</div>
        <div className="text-sm text-gray-500 dark:text-gray-400">v{row.version} • {row.gradeLevelId ? `Grade ${row.gradeLevelId}` : "All Grades"}</div>
      </div>
    ),
  },
  {
    key: "academicYearId",
    header: "Academic Year",
  },
  {
    key: "assessmentWeights",
    header: "Assessment Weights",
    render: (value) => {
      const weights = value as Record<string, number>;
      return (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {Object.entries(weights).map(([k, v]) => (
            <span key={k} className="mr-2">{k}: {v}%</span>
          ))}
        </div>
      );
    },
  },
  {
    key: "createdAt",
    header: "Created",
    render: (value) => new Date(value as string).toLocaleDateString(),
  },
];

export function AdminGradingPoliciesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<GradingPolicyVersion | null>(null);
  const [activeTab, setActiveTab] = useState("assessment");
  const [formData, setFormData] = useState<{
    name: string;
    academicYearId: string;
    gradeLevelId: string;
    version: number;
    assessmentWeights: Record<string, number>;
    gradingScale: Record<string, { min: number; max: number; label: string }>;
    semesterWeights: Record<string, number>;
  }>({
    name: "",
    academicYearId: "",
    gradeLevelId: "",
    version: 1,
    assessmentWeights: { ...defaultAssessmentWeights },
    gradingScale: { ...defaultGradingScale },
    semesterWeights: { ...defaultSemesterWeights },
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch academic years for the filter and form
  const { data: academicYearsResponse } = useAcademicYears(schoolId || "");
  const academicYears = academicYearsResponse?.data || [];
  const yearOptions = academicYears.map(ay => ({ value: ay.id, label: ay.name }));
  yearOptions.unshift({ value: "", label: "Select Academic Year" });

  const gradeLevelOptions = [
    { value: "", label: "All Grades (Default)" },
    { value: "1", label: "Grade 9" },
    { value: "2", label: "Grade 10" },
    { value: "3", label: "Grade 11" },
    { value: "4", label: "Grade 12" },
  ];

  // Fetch grading policies for selected academic year
  const { data: policiesResponse, isLoading, error, refetch } = useGradingPolicies(yearFilter);
  const createMutation = useCreateGradingPolicy();
  const updateMutation = useUpdateGradingPolicy();
  const deleteMutation = useDeleteGradingPolicy();

  const policies = policiesResponse || [];
  const total = policies.length;

  const filteredPolicies = policies.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearFilter || yearFilter === "all") {
      toast("Error", { description: "Please select an academic year first." });
      return;
    }
    if (!formData.name) {
      toast("Error", { description: "Policy name is required." });
      return;
    }

    // Validate weights sum to 100
    const assessmentSum = Object.values(formData.assessmentWeights).reduce((a, b) => a + b, 0);
    const semesterSum = Object.values(formData.semesterWeights).reduce((a, b) => a + b, 0);

    if (assessmentSum !== 100) {
      toast("Error", { description: `Assessment weights must sum to 100% (currently ${assessmentSum}%)` });
      return;
    }
    if (semesterSum !== 100) {
      toast("Error", { description: `Semester weights must sum to 100% (currently ${semesterSum}%)` });
      return;
    }

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        gradeLevelId: formData.gradeLevelId || undefined,
        version: formData.version,
        assessmentWeights: formData.assessmentWeights,
        gradingScale: formData.gradingScale,
        semesterWeights: formData.semesterWeights,
      };
      if (editingPolicy) {
        await updateMutation.mutateAsync({ id: editingPolicy.id, data: submitData });
        toast("Grading policy updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ academicYearId: yearFilter, data: submitData });
        toast("Grading policy created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save grading policy" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      academicYearId: yearFilter,
      gradeLevelId: "",
      version: 1,
      assessmentWeights: { ...defaultAssessmentWeights },
      gradingScale: { ...defaultGradingScale },
      semesterWeights: { ...defaultSemesterWeights },
    });
    setEditingPolicy(null);
  };

  const handleEdit = (policy: GradingPolicyVersion) => {
    setEditingPolicy(policy);
    setFormData({
      name: policy.name,
      academicYearId: policy.academicYearId,
      gradeLevelId: policy.gradeLevelId || "",
      version: policy.version,
      assessmentWeights: (policy.assessmentWeights as Record<string, number>) || defaultAssessmentWeights,
      gradingScale: (policy.gradingScale as Record<string, { min: number; max: number; label: string }>) || defaultGradingScale,
      semesterWeights: (policy.semesterWeights as Record<string, number>) || defaultSemesterWeights,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (policy: GradingPolicyVersion) => {
    if (confirm(`Are you sure you want to delete ${policy.name}? This action cannot be undone.`)) {
      try {
        await deleteMutation.mutateAsync(policy.id);
        toast("Grading policy deleted", { description: `${policy.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete grading policy" });
      }
    }
  };

  const handleWeightChange = (category: "assessmentWeights" | "semesterWeights", key: string, value: number) => {
    setFormData(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: Math.max(0, Math.min(100, value)),
      },
    }));
  };

  const handleGradingScaleChange = (grade: string, field: "min" | "max", value: number) => {
    setFormData(prev => ({
      ...prev,
      gradingScale: {
        ...prev.gradingScale,
        [grade]: {
          ...prev.gradingScale[grade],
          [field]: Math.max(0, Math.min(100, value)),
        },
      },
    }));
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
        title="Grading Policies"
        description="Manage grading scales, assessment weights, and semester weights for each academic year"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={!yearFilter || yearFilter === "all"}>
                <Plus className="h-4 w-4 mr-2" />
                Add Grading Policy
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingPolicy ? "Edit Grading Policy" : "Add Grading Policy"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 p-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <FormField
                    label="Policy Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Standard Grading 2024-2025"
                    icon={<Settings className="h-4 w-4" />}
                  />
                  <FormField
                    label="Academic Year"
                    name="academicYearId"
                    as="select"
                    value={formData.academicYearId}
                    onChange={(e) => setFormData({ ...formData, academicYearId: e.target.value })}
                    required
                    options={yearOptions}
                    disabled={!!editingPolicy}
                    icon={<Settings className="h-4 w-4" />}
                  />
                  <FormField
                    label="Grade Level"
                    name="gradeLevelId"
                    as="select"
                    value={formData.gradeLevelId}
                    onChange={(e) => setFormData({ ...formData, gradeLevelId: e.target.value })}
                    options={gradeLevelOptions}
                    icon={<Settings className="h-4 w-4" />}
                    disabled={!!editingPolicy}
                  />
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                  <TabsList>
                    <TabsTrigger value="assessment">Assessment Weights</TabsTrigger>
                    <TabsTrigger value="grading">Grading Scale</TabsTrigger>
                    <TabsTrigger value="semester">Semester Weights</TabsTrigger>
                  </TabsList>

                  <TabsContent value="assessment">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">Assessment Type Weights</h4>
                        <div className="text-sm text-gray-500">
                          Total: {Object.values(formData.assessmentWeights).reduce((a, b) => a + b, 0)}%
                          {Object.values(formData.assessmentWeights).reduce((a, b) => a + b, 0) !== 100 && (
                            <AlertTriangle className="h-4 w-4 text-yellow-500 ml-2 inline" />
                          )}
                        </div>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {Object.entries(defaultAssessmentWeights).map(([key, defaultValue]) => (
                          <FormField
                            key={key}
                            label={key.charAt(0).toUpperCase() + key.slice(1)}
                            name={`assessmentWeights.${key}`}
                            type="number"
                            value={formData.assessmentWeights[key]}
                            onChange={(e) => handleWeightChange("assessmentWeights", key, parseInt(e.target.value) || 0)}
                            min={0}
                            max={100}
                            icon={<Scale className="h-4 w-4" />}
                          />
                        ))}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="grading">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">Letter Grade Scale</h4>
                        <p className="text-sm text-gray-500">Define min/max percentage for each letter grade</p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700">
                              <th className="text-left p-2 font-medium">Grade</th>
                              <th className="text-left p-2 font-medium">Min %</th>
                              <th className="text-left p-2 font-medium">Max %</th>
                              <th className="text-left p-2 font-medium">Label</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(defaultGradingScale).map(([grade, scale]) => (
                              <tr key={grade} className="border-b border-gray-100 dark:border-gray-800">
                                <td className="p-2 font-medium">{grade}</td>
                                <td className="p-2">
                                  <Input
                                    type="number"
                                    value={formData.gradingScale[grade]?.min || scale.min}
                                    onChange={(e) => handleGradingScaleChange(grade, "min", parseInt(e.target.value) || 0)}
                                    min={0}
                                    max={100}
                                    className="w-20"
                                  />
                                </td>
                                <td className="p-2">
                                  <Input
                                    type="number"
                                    value={formData.gradingScale[grade]?.max || scale.max}
                                    onChange={(e) => handleGradingScaleChange(grade, "max", parseInt(e.target.value) || 0)}
                                    min={0}
                                    max={100}
                                    className="w-20"
                                  />
                                </td>
                                <td className="p-2">
                                  <Input
                                    type="text"
                                    value={formData.gradingScale[grade]?.label || scale.label}
                                    onChange={(e) => setFormData(prev => ({
                                      ...prev,
                                      gradingScale: {
                                        ...prev.gradingScale,
                                        [grade]: { ...prev.gradingScale[grade], label: e.target.value },
                                      },
                                    }))}
                                    className="w-32"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="semester">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">Semester Weights</h4>
                        <div className="text-sm text-gray-500">
                          Total: {Object.values(formData.semesterWeights).reduce((a, b) => a + b, 0)}%
                          {Object.values(formData.semesterWeights).reduce((a, b) => a + b, 0) !== 100 && (
                            <AlertTriangle className="h-4 w-4 text-yellow-500 ml-2 inline" />
                          )}
                        </div>
                      </div>
                      <div className="grid gap-4 md:grid-cols-2">
                        <FormField
                          label="Semester 1 Weight"
                          name="semesterWeights.semester1"
                          type="number"
                          value={formData.semesterWeights.semester1}
                          onChange={(e) => handleWeightChange("semesterWeights", "semester1", parseInt(e.target.value) || 0)}
                          min={0}
                          max={100}
                          icon={<Scale className="h-4 w-4" />}
                        />
                        <FormField
                          label="Semester 2 Weight"
                          name="semesterWeights.semester2"
                          type="number"
                          value={formData.semesterWeights.semester2}
                          onChange={(e) => handleWeightChange("semesterWeights", "semester2", parseInt(e.target.value) || 0)}
                          min={0}
                          max={100}
                          icon={<Scale className="h-4 w-4" />}
                        />
                      </div>
                      <p className="text-sm text-gray-500">Semester weights determine how semester results are combined into the annual result.</p>
                    </div>
                  </TabsContent>
                </Tabs>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={resetForm} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting || !yearFilter || yearFilter === "all"}>
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    {editingPolicy ? "Update" : "Create"}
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
                placeholder="Search grading policies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="All Academic Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Academic Years</SelectItem>
                {yearOptions.slice(1).map(opt => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DataTable
          data={filteredPolicies}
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
          emptyMessage={isLoading ? "Loading..." : "No grading policies found. Select an academic year to view policies."}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load grading policies: {error.message}
        </div>
      )}
    </div>
  );
}