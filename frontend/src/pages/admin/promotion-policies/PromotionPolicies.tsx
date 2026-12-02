import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, Settings, ArrowRightLeft, Loader2, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useAcademicYears } from "@/hooks/useAcademic";
import { usePromotionPolicies, useCreatePromotionPolicy, useUpdatePromotionPolicy, useDeletePromotionPolicy } from "@/hooks/useAcademic";
import type { PromotionPolicyVersion, AcademicYear } from "@/types/api";

const defaultPromotionRules: Record<string, any> = {
  passAllSubjects: true,
  minimumPassMark: 50,
  allowConditionalPromotion: true,
  maxFailedSubjectsForConditional: 2,
  requireMinimumAttendance: true,
  minimumAttendancePercent: 80,
  repetitionAllowed: true,
  maxRepetitions: 2,
  exceptionalReviewEnabled: true,
};

const columns: Column<PromotionPolicyVersion>[] = [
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
    key: "rules",
    header: "Key Rules",
    render: (value) => {
      const rules = value as Record<string, any>;
      return (
        <div className="text-sm text-gray-600 dark:text-gray-400">
          <span>Pass Mark: {rules.minimumPassMark || 50}%</span>
          <span className="mx-2">•</span>
          <span>Pass All: {rules.passAllSubjects ? "Yes" : "No"}</span>
          <span className="mx-2">•</span>
          <span>Conditional: {rules.allowConditionalPromotion ? "Yes" : "No"}</span>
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

export function AdminPromotionPoliciesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<PromotionPolicyVersion | null>(null);
  const [activeTab, setActiveTab] = useState("general");
  const [formData, setFormData] = useState<{
    name: string;
    academicYearId: string;
    gradeLevelId: string;
    version: number;
    rules: Record<string, any>;
  }>({
    name: "",
    academicYearId: "",
    gradeLevelId: "",
    version: 1,
    rules: { ...defaultPromotionRules },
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

  // Fetch promotion policies for selected academic year
  const { data: policiesResponse, isLoading, error, refetch } = usePromotionPolicies(yearFilter);
  const createMutation = useCreatePromotionPolicy();
  const updateMutation = useUpdatePromotionPolicy();
  const deleteMutation = useDeletePromotionPolicy();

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

    setIsSubmitting(true);
    try {
      const submitData = {
        name: formData.name,
        gradeLevelId: formData.gradeLevelId || undefined,
        version: formData.version,
        rules: formData.rules,
      };
      if (editingPolicy) {
        await updateMutation.mutateAsync({ id: editingPolicy.id, data: submitData });
        toast("Promotion policy updated", { description: `${formData.name} has been updated.` });
      } else {
        await createMutation.mutateAsync({ academicYearId: yearFilter, data: submitData });
        toast("Promotion policy created", { description: `${formData.name} has been added.` });
      }
      setIsDialogOpen(false);
      resetForm();
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save promotion policy" });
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
      rules: { ...defaultPromotionRules },
    });
    setEditingPolicy(null);
  };

  const handleEdit = (policy: PromotionPolicyVersion) => {
    setEditingPolicy(policy);
    setFormData({
      name: policy.name,
      academicYearId: policy.academicYearId,
      gradeLevelId: policy.gradeLevelId || "",
      version: policy.version,
      rules: (policy.rules as Record<string, any>) || defaultPromotionRules,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (policy: PromotionPolicyVersion) => {
    if (confirm(`Are you sure you want to delete ${policy.name}? This action cannot be undone.`)) {
      try {
        await deleteMutation.mutateAsync(policy.id);
        toast("Promotion policy deleted", { description: `${policy.name} has been removed.` });
        refetch();
      } catch (err: any) {
        toast("Error", { description: err?.response?.data?.message || "Failed to delete promotion policy" });
      }
    }
  };

  const handleRuleChange = (key: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      rules: {
        ...prev.rules,
        [key]: value,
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
        title="Promotion Policies"
        description="Manage promotion, repetition, and conditional promotion rules for each academic year"
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button disabled={!yearFilter || yearFilter === "all"}>
                <Plus className="h-4 w-4 mr-2" />
                Add Promotion Policy
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingPolicy ? "Edit Promotion Policy" : "Add Promotion Policy"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 p-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <FormField
                    label="Policy Name"
                    name="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    placeholder="e.g., Standard Promotion 2024-2025"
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
                    <TabsTrigger value="general">General Rules</TabsTrigger>
                    <TabsTrigger value="attendance">Attendance</TabsTrigger>
                    <TabsTrigger value="repetition">Repetition</TabsTrigger>
                  </TabsList>

                  <TabsContent value="general">
                    <div className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <FormField
                          label="Minimum Pass Mark (%)"
                          name="rules.minimumPassMark"
                          type="number"
                          value={formData.rules.minimumPassMark}
                          onChange={(e) => handleRuleChange("minimumPassMark", parseInt(e.target.value) || 0)}
                          min={0}
                          max={100}
                          icon={<ArrowRightLeft className="h-4 w-4" />}
                        />
                        <FormField
                          label="Version"
                          name="version"
                          type="number"
                          value={formData.version}
                          onChange={(e) => setFormData({ ...formData, version: parseInt(e.target.value) || 1 })}
                          min={1}
                          icon={<Settings className="h-4 w-4" />}
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.rules.passAllSubjects}
                            onChange={(e) => handleRuleChange("passAllSubjects", e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm">Student must pass ALL required subjects to be promoted</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.rules.allowConditionalPromotion}
                            onChange={(e) => handleRuleChange("allowConditionalPromotion", e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm">Allow conditional promotion (with conditions)</span>
                        </label>
                        <div className="ml-6">
                          <FormField
                            label="Max Failed Subjects for Conditional Promotion"
                            name="rules.maxFailedSubjectsForConditional"
                            type="number"
                            value={formData.rules.maxFailedSubjectsForConditional}
                            onChange={(e) => handleRuleChange("maxFailedSubjectsForConditional", parseInt(e.target.value) || 0)}
                            min={0}
                            max={5}
                            icon={<AlertTriangle className="h-4 w-4" />}
                          />
                        </div>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.rules.exceptionalReviewEnabled}
                            onChange={(e) => handleRuleChange("exceptionalReviewEnabled", e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm">Enable exceptional review by principal for special cases</span>
                        </label>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="attendance">
                    <div className="space-y-4">
                      <div className="space-y-3">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.rules.requireMinimumAttendance}
                            onChange={(e) => handleRuleChange("requireMinimumAttendance", e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm">Require minimum attendance percentage for promotion</span>
                        </label>
                        <div className="ml-6">
                          <FormField
                            label="Minimum Attendance Percentage"
                            name="rules.minimumAttendancePercent"
                            type="number"
                            value={formData.rules.minimumAttendancePercent}
                            onChange={(e) => handleRuleChange("minimumAttendancePercent", parseInt(e.target.value) || 0)}
                            min={0}
                            max={100}
                            icon={<ArrowRightLeft className="h-4 w-4" />}
                          />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Students who don't meet the minimum attendance may be ineligible for promotion regardless of academic performance.</p>
                    </div>
                  </TabsContent>

                  <TabsContent value="repetition">
                    <div className="space-y-4">
                      <div className="space-y-3">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={formData.rules.repetitionAllowed}
                            onChange={(e) => handleRuleChange("repetitionAllowed", e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm">Allow grade repetition</span>
                        </label>
                        <div className="ml-6">
                          <FormField
                            label="Maximum Repetitions Allowed"
                            name="rules.maxRepetitions"
                            type="number"
                            value={formData.rules.maxRepetitions}
                            onChange={(e) => handleRuleChange("maxRepetitions", parseInt(e.target.value) || 0)}
                            min={0}
                            max={5}
                            icon={<ArrowRightLeft className="h-4 w-4" />}
                          />
                        </div>
                      </div>
                      <p className="text-sm text-gray-500">Students who fail to meet promotion criteria may repeat the grade, up to the maximum allowed repetitions.</p>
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
                placeholder="Search promotion policies..."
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
          emptyMessage={isLoading ? "Loading..." : "No promotion policies found. Select an academic year to view policies."}
          loading={isLoading}
        />
      </div>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load promotion policies: {error.message}
        </div>
      )}
    </div>
  );
}