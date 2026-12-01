import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save } from "lucide-react";

interface SystemSettingsForm {
  schoolName: string;
  timezone: string;
  academicCalendar: string;
  logoUrl: string;
}

const TIMEZONES = [
  "Africa/Addis_Ababa",
  "UTC",
  "Africa/Nairobi",
  "Africa/Cairo",
];

export function SuperAdminSystemSettings() {
  const [form, setForm] = useState<SystemSettingsForm>({
    schoolName: "",
    timezone: "Africa/Addis_Ababa",
    academicCalendar: "Ethiopian",
    logoUrl: "",
  });

  const saveMutation = useMutation({
    mutationFn: async (_data: SystemSettingsForm) => {
      await new Promise((r) => setTimeout(r, 300));
    },
    onSuccess: () => toast.success("Settings saved"),
    onError: () => toast.error("Failed to save settings"),
  });

  const handleChange = (field: keyof SystemSettingsForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        description="Configure global school system settings"
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 max-w-2xl space-y-6">
        <div className="space-y-2">
          <Label htmlFor="schoolName">School Name</Label>
          <Input
            id="schoolName"
            value={form.schoolName}
            onChange={(e) => handleChange("schoolName", e.target.value)}
            placeholder="e.g. Addis Ababa Secondary School"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="logoUrl">Logo URL</Label>
          <Input
            id="logoUrl"
            value={form.logoUrl}
            onChange={(e) => handleChange("logoUrl", e.target.value)}
            placeholder="https://..."
          />
        </div>

        <div className="space-y-2">
          <Label>Timezone</Label>
          <Select value={form.timezone} onValueChange={(v) => handleChange("timezone", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Academic Calendar</Label>
          <Select
            value={form.academicCalendar}
            onValueChange={(v) => handleChange("academicCalendar", v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Ethiopian">Ethiopian</SelectItem>
              <SelectItem value="Gregorian">Gregorian</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="pt-2">
          <Button
            onClick={() => saveMutation.mutate(form)}
            disabled={saveMutation.isPending}
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
