import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { academicApi } from "@/services/api";
import type { School, GradingPolicyVersion, PromotionPolicyVersion, AssessmentType, AcademicYear } from "@/types/api";
import { Save, Wrench, AlertTriangle, GraduationCap, Scale, ListOrdered, Settings2, Plus, Edit2, Trash2, Copy } from "lucide-react";

type SchoolSettings = Pick<School, "name" | "address" | "phone" | "email" | "website" | "logo" | "academicYearStart" | "academicYearEnd" | "timezone" | "currency">;
const toSettings = (school: School): SchoolSettings => ({
  name: school.name,
  address: school.address ?? "",
  phone: school.phone ?? "",
  email: school.email ?? "",
  website: school.website ?? "",
  logo: school.logo ?? "",
  academicYearStart: school.academicYearStart,
  academicYearEnd: school.academicYearEnd,
  timezone: school.timezone,
  currency: school.currency,
});

export function SuperAdminSystemSettings() {
  const queryClient = useQueryClient();
  const schoolsQuery = useQuery({
    queryKey: ["super-admin-schools"],
    queryFn: () => academicApi.getSchools({ skip: 0, take: 100 }),
  });
  const [schoolId, setSchoolId] = useState("");
  const [form, setForm] = useState<SchoolSettings | null>(null);
  const selectedSchool = schoolsQuery.data?.data.find((school) => school.id === schoolId);
  const schools = schoolsQuery.data?.data ?? [];

  // Maintenance mode
  const maintenanceQuery = useQuery({
    queryKey: ["super-admin-maintenance"],
    queryFn: () => academicApi.getMaintenanceMode(),
    refetchInterval: 30_000,
  });
  const maintenanceMutation = useMutation({
    mutationFn: (data: { enabled: boolean; message?: string }) => academicApi.setMaintenanceMode(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["super-admin-maintenance"] });
      toast.success("Maintenance mode updated");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update maintenance mode"),
  });

  useEffect(() => {
    if (!schoolId && schools.length > 0) setSchoolId(schools[0].id);
  }, [schoolId, schools]);

  useEffect(() => {
    if (selectedSchool) setForm(toSettings(selectedSchool));
  }, [schoolId, selectedSchool]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!schoolId || !form) throw new Error("Select a school before saving settings");
      if (!form.name.trim() || !form.timezone.trim() || !form.currency.trim()) {
        throw new Error("School name, timezone, and currency are required");
      }
      if (!Number.isInteger(Number(form.academicYearStart)) || !Number.isInteger(Number(form.academicYearEnd)) || form.academicYearEnd <= form.academicYearStart) {
        throw new Error("Academic year end must be a whole year after its start");
      }
      return academicApi.updateSchool(schoolId, form);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["super-admin-schools"] });
      toast.success("School settings saved");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save school settings"),
  });
  const createMutation = useMutation({
    mutationFn: (data: SchoolSettings) => academicApi.createSchool(data),
    onSuccess: async (school) => {
      await queryClient.invalidateQueries({ queryKey: ["super-admin-schools"] });
      setSchoolId(school.id);
      toast.success("School profile created");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not create school profile"),
  });

  if (schoolsQuery.isLoading) return <LoadingState message="Loading school settings..." />;
  if (schoolsQuery.error) return <ErrorState message="Could not load schools" onRetry={() => void schoolsQuery.refetch()} />;

  const update = (key: keyof SchoolSettings, value: string | number) => setForm((current) => current ? { ...current, [key]: value } : current);

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Profile & Configuration"
        description="Manage your school identity, contact details and regional preferences."
        action={<span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Single school</span>}
      />
      {schools.length === 0 ? (
        <div className="max-w-5xl space-y-5 rounded-xl border border-[#e5ebe6] bg-white p-5 shadow-sm sm:p-6">
          <div><h2 className="font-semibold text-slate-900">Create school profile</h2><p className="mt-1 text-sm text-muted-foreground">Set the school identity and academic defaults to initialize the system.</p></div>
          <form className="grid gap-5 sm:grid-cols-2" onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const yearStart = Number(data.get("academicYearStart"));
            const yearEnd = Number(data.get("academicYearEnd"));
            if (!Number.isInteger(yearStart) || !Number.isInteger(yearEnd) || yearEnd <= yearStart) { toast.error("Enter a valid academic year range with the end after the start"); return; }
            createMutation.mutate({
              name: String(data.get("name")).trim(),
              address: String(data.get("address") || ""),
              phone: String(data.get("phone") || ""),
              email: String(data.get("email") || ""),
              website: String(data.get("website") || ""),
              logo: "",
              academicYearStart: yearStart,
              academicYearEnd: yearEnd,
              timezone: String(data.get("timezone")),
              currency: String(data.get("currency")).toUpperCase(),
            });
          }}>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="new-school-name">School name</Label><Input id="new-school-name" name="name" required maxLength={200} /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="new-school-address">Address</Label><Input id="new-school-address" name="address" /></div>
            <div className="space-y-2"><Label htmlFor="new-school-phone">Phone</Label><Input id="new-school-phone" name="phone" /></div>
            <div className="space-y-2"><Label htmlFor="new-school-email">Email</Label><Input id="new-school-email" name="email" type="email" /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="new-school-website">Website</Label><Input id="new-school-website" name="website" type="url" /></div>
            <div className="space-y-2"><Label htmlFor="new-school-timezone">Timezone</Label><Input id="new-school-timezone" name="timezone" required defaultValue="Africa/Addis_Ababa" /></div>
            <div className="space-y-2"><Label htmlFor="new-school-currency">Currency</Label><Input id="new-school-currency" name="currency" required maxLength={3} defaultValue="ETB" /></div>
            <div className="space-y-2"><Label htmlFor="new-year-start">Academic year start</Label><Input id="new-year-start" name="academicYearStart" type="number" required /></div>
            <div className="space-y-2"><Label htmlFor="new-year-end">Academic year end</Label><Input id="new-year-end" name="academicYearEnd" type="number" required /></div>
            <div className="sm:col-span-2"><Button type="submit" disabled={createMutation.isPending}><Save className="mr-2 h-4 w-4" />{createMutation.isPending ? "Creating..." : "Create school profile"}</Button></div>
          </form>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.95fr)]">
          <section className="rounded-xl border border-[#e5ebe6] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div><h2 className="font-semibold text-slate-900">School identity</h2><p className="mt-1 text-sm text-slate-500">Official information used across school documents and portals.</p></div>
              <div className="w-full sm:w-64">
                <Label htmlFor="school-select">School</Label>
                <Select value={schoolId || undefined} onValueChange={setSchoolId}>
                  <SelectTrigger id="school-select" className="mt-2"><SelectValue placeholder="Select a school" /></SelectTrigger>
                  <SelectContent>{schools.map((school) => <SelectItem key={school.id} value={school.id}>{school.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            {form && (
              <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); saveMutation.mutate(); }}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="school-name">Official school name</Label><Input id="school-name" required maxLength={200} value={form.name} onChange={(event) => update("name", event.target.value)} /></div>
                  <div className="space-y-2 sm:col-span-2"><Label htmlFor="school-address">School address</Label><Input id="school-address" value={form.address ?? ""} onChange={(event) => update("address", event.target.value)} /></div>
                  <div className="space-y-2"><Label htmlFor="school-logo">School logo URL</Label><Input id="school-logo" type="url" value={form.logo ?? ""} onChange={(event) => update("logo", event.target.value)} /></div>
                  <div className="space-y-2"><Label htmlFor="school-website">Website (optional)</Label><Input id="school-website" type="url" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} /></div>
                </div>
                <div className="border-t border-slate-100 pt-5">
                  <h3 className="font-semibold text-slate-800">Contact information</h3>
                  <p className="mt-1 text-sm text-slate-500">Official channels for school communication.</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label htmlFor="school-phone">Official phone number</Label><Input id="school-phone" type="tel" value={form.phone ?? ""} onChange={(event) => update("phone", event.target.value)} /></div>
                    <div className="space-y-2"><Label htmlFor="school-email">Official email</Label><Input id="school-email" type="email" value={form.email ?? ""} onChange={(event) => update("email", event.target.value)} /></div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-5">
                  <h3 className="font-semibold text-slate-800">Regional &amp; academic preferences</h3>
                  <p className="mt-1 text-sm text-slate-500">Defaults are applied to school-wide dates, amounts and academic year display.</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label htmlFor="school-timezone">Timezone</Label><Input id="school-timezone" required value={form.timezone} onChange={(event) => update("timezone", event.target.value)} placeholder="Africa/Addis_Ababa" /></div>
                    <div className="space-y-2"><Label htmlFor="school-currency">Default currency</Label><Input id="school-currency" required maxLength={3} value={form.currency} onChange={(event) => update("currency", event.target.value.toUpperCase())} /></div>
                    <div className="space-y-2"><Label htmlFor="year-start">Academic year start</Label><Input id="year-start" type="number" required value={form.academicYearStart} onChange={(event) => update("academicYearStart", Number(event.target.value))} /></div>
                    <div className="space-y-2"><Label htmlFor="year-end">Academic year end</Label><Input id="year-end" type="number" required value={form.academicYearEnd} onChange={(event) => update("academicYearEnd", Number(event.target.value))} /></div>
                  </div>
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Academic year dates and currency are persisted school settings. Grading policies and semester calendars are managed separately in academic configuration.</p>
                </div>
                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" onClick={() => setForm(selectedSchool ? toSettings(selectedSchool) : null)}>Discard</Button>
                  <Button type="submit" disabled={saveMutation.isPending}><Save className="mr-2 h-4 w-4" />{saveMutation.isPending ? "Saving..." : "Save changes"}</Button>
                </div>
              </form>
            )}
          </section>
          <section className="rounded-xl border border-[#e5ebe6] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <Wrench className="h-5 w-5 text-emerald-700" />
              <h2 className="font-semibold text-slate-900">Maintenance Mode</h2>
            </div>
            <p className="text-sm text-slate-500 mb-4">Temporarily restrict access to the system for all users except Super Administrators. Useful for system updates, database maintenance, or emergency situations.</p>
            {maintenanceQuery.isLoading ? (
              <LoadingState message="Loading maintenance status..." />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-slate-900">Maintenance Mode</h3>
                    <p className="text-sm text-slate-500">When enabled, all non-admin users will see a maintenance message and cannot access the system.</p>
                  </div>
                  <Switch
                    checked={maintenanceQuery.data?.enabled ?? false}
                    onCheckedChange={(enabled) => maintenanceMutation.mutate({ enabled, message: maintenanceQuery.data?.message })}
                    disabled={maintenanceMutation.isPending}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maintenance-message">Maintenance message (optional)</Label>
                  <Textarea
                    id="maintenance-message"
                    value={maintenanceQuery.data?.message ?? ""}
                    onChange={(e) => maintenanceMutation.mutate({ enabled: maintenanceQuery.data?.enabled ?? false, message: e.target.value })}
                    placeholder="Enter a custom message to display during maintenance..."
                    rows={3}
                    disabled={maintenanceMutation.isPending}
                  />
                  <p className="text-xs text-slate-500">This message will be shown to users when maintenance mode is active.</p>
                </div>
                {maintenanceQuery.data?.enabled && (
                  <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 border border-amber-200">
                    <AlertTriangle className="h-5 w-5 text-amber-700 flex-shrink-0" />
                    <div className="text-sm text-amber-900">
                      <strong>Maintenance mode is ACTIVE</strong> — All non-Super Admin users are currently blocked from accessing the system.
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
          <div className="space-y-5">
            <section className="rounded-xl border border-[#e5ebe6] bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Configuration guidance</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">Review school identity and regional defaults before they affect official reports and portals.</p>
              <p className="mt-4 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">This single-school installation stores its official profile and academic year range on the school record.</p>
            </section>
            <section className="rounded-xl border border-[#e5ebe6] bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Profile details</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-slate-500">School</dt><dd className="text-right font-medium text-slate-700">{selectedSchool?.name ?? "Not selected"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Currency</dt><dd className="font-medium text-slate-700">{form?.currency ?? "—"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-500">Timezone</dt><dd className="font-medium text-slate-700">{form?.timezone ?? "—"}</dd></div>
              </dl>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
