import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicApi } from "@/services/api";
import type { School } from "@/types/api";
import { Save } from "lucide-react";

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

  const schools = schoolsQuery.data?.data ?? [];
  const update = (key: keyof SchoolSettings, value: string | number) => setForm((current) => current ? { ...current, [key]: value } : current);

  return (
    <div className="space-y-6">
      <PageHeader title="System Settings" description="Manage the school profile and system-wide academic defaults" />
      {schools.length === 0 ? (
        <div className="max-w-3xl space-y-5 rounded-lg border bg-card p-6">
          <div><h2 className="font-semibold">Create school profile</h2><p className="mt-1 text-sm text-muted-foreground">Set the school identity and academic defaults to initialize the system.</p></div>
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
        <div className="max-w-3xl space-y-6 rounded-lg border bg-card p-6">
          <div className="space-y-2">
            <Label htmlFor="school-select">School</Label>
            <Select value={schoolId || undefined} onValueChange={setSchoolId}>
              <SelectTrigger id="school-select"><SelectValue placeholder="Select a school" /></SelectTrigger>
              <SelectContent>{schools.map((school) => <SelectItem key={school.id} value={school.id}>{school.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {form && (
            <form className="grid gap-5 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); saveMutation.mutate(); }}>
              <div className="space-y-2 sm:col-span-2"><Label htmlFor="school-name">School name</Label><Input id="school-name" required value={form.name} onChange={(event) => update("name", event.target.value)} /></div>
              <div className="space-y-2 sm:col-span-2"><Label htmlFor="school-address">Address</Label><Input id="school-address" value={form.address ?? ""} onChange={(event) => update("address", event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="school-phone">Phone</Label><Input id="school-phone" value={form.phone ?? ""} onChange={(event) => update("phone", event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="school-email">Email</Label><Input id="school-email" type="email" value={form.email ?? ""} onChange={(event) => update("email", event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="school-website">Website</Label><Input id="school-website" type="url" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="school-logo">Logo URL</Label><Input id="school-logo" type="url" value={form.logo ?? ""} onChange={(event) => update("logo", event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="school-timezone">Timezone</Label><Input id="school-timezone" required value={form.timezone} onChange={(event) => update("timezone", event.target.value)} placeholder="Africa/Addis_Ababa" /></div>
              <div className="space-y-2"><Label htmlFor="school-currency">Currency</Label><Input id="school-currency" required maxLength={3} value={form.currency} onChange={(event) => update("currency", event.target.value.toUpperCase())} /></div>
              <div className="space-y-2"><Label htmlFor="year-start">Academic year start</Label><Input id="year-start" type="number" required value={form.academicYearStart} onChange={(event) => update("academicYearStart", Number(event.target.value))} /></div>
              <div className="space-y-2"><Label htmlFor="year-end">Academic year end</Label><Input id="year-end" type="number" required value={form.academicYearEnd} onChange={(event) => update("academicYearEnd", Number(event.target.value))} /></div>
              <div className="sm:col-span-2"><Button type="submit" disabled={saveMutation.isPending}><Save className="mr-2 h-4 w-4" />{saveMutation.isPending ? "Saving..." : "Save settings"}</Button></div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
