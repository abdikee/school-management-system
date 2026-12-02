import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Save, Globe, Languages, Calendar, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/context/AuthContext";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";

const supportedLanguages = [
  { code: "en", name: "English", nativeName: "English", flag: "🇺🇸" },
  { code: "am", name: "Amharic", nativeName: "አማርኛ", flag: "🇪🇹" },
  { code: "om", name: "Afaan Oromoo", nativeName: "Afaan Oromoo", flag: "🇪🇹" },
];

const dateFormats = [
  { value: "gregorian", label: "Gregorian (MM/DD/YYYY)", example: "12/31/2024" },
  { value: "ethiopian", label: "Ethiopian (DD/MM/YYYY)", example: "23/04/2017" },
  { value: "both", label: "Both (Gregorian / Ethiopian)", example: "12/31/2024 / 23/04/2017" },
];

const timeFormats = [
  { value: "12h", label: "12-hour (hh:mm AM/PM)", example: "02:30 PM" },
  { value: "24h", label: "24-hour (HH:mm)", example: "14:30" },
];

const numberFormats = [
  { value: "western", label: "Western (1,234.56)", example: "1,234.56" },
  { value: "ethiopic", label: "Ethiopic (፲፳፴.፶፷)", example: "፲፳፴.፶፷" },
];

const currencyOptions = [
  { code: "ETB", name: "Ethiopian Birr", symbol: "Br" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
];

export function AdminLocalizationSettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const schoolId = user?.schoolId;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("languages");

  // Fetch current settings
  const { data: settingsResponse, isLoading, error, refetch } = useSettings(schoolId || "");
  const updateMutation = useUpdateSettings();

  const settings = settingsResponse?.data || {
    defaultLanguage: "en",
    supportedLanguages: ["en", "am", "om"],
    dateFormat: "both",
    timeFormat: "12h",
    numberFormat: "western",
    currency: "ETB",
    ethiopianCalendarEnabled: true,
    gregorianCalendarEnabled: true,
    weekStartDay: 0, // 0 = Sunday, 1 = Monday
    firstDayOfYear: "09-11", // Ethiopian New Year (Enkutatash) - September 11
  };

  const [formData, setFormData] = useState({
    defaultLanguage: settings.defaultLanguage || "en",
    supportedLanguages: settings.supportedLanguages || ["en", "am", "om"],
    dateFormat: settings.dateFormat || "both",
    timeFormat: settings.timeFormat || "12h",
    numberFormat: settings.numberFormat || "western",
    currency: settings.currency || "ETB",
    ethiopianCalendarEnabled: settings.ethiopianCalendarEnabled ?? true,
    gregorianCalendarEnabled: settings.gregorianCalendarEnabled ?? true,
    weekStartDay: settings.weekStartDay ?? 0,
    firstDayOfYear: settings.firstDayOfYear || "09-11",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      toast("Error", { description: "School ID not found." });
      return;
    }

    setIsSubmitting(true);
    try {
      await updateMutation.mutateAsync({ schoolId, data: formData });
      toast("Settings saved", { description: "Localization settings have been updated." });
      refetch();
    } catch (err: any) {
      toast("Error", { description: err?.response?.data?.message || "Failed to save settings" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleLanguage = (langCode: string) => {
    setFormData((prev) => {
      const languages = prev.supportedLanguages.includes(langCode)
        ? prev.supportedLanguages.filter((l) => l !== langCode)
        : [...prev.supportedLanguages, langCode];
      // Ensure default language is always supported
      if (!languages.includes(prev.defaultLanguage)) {
        return { ...prev, supportedLanguages: [...languages, prev.defaultLanguage] };
      }
      return { ...prev, supportedLanguages: languages };
    });
  };

  const handleChange = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const getLanguageStatus = (langCode: string) => {
    const isSupported = formData.supportedLanguages.includes(langCode);
    const isDefault = formData.defaultLanguage === langCode;
    return { isSupported, isDefault };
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
        title="Localization Settings"
        description="Configure languages, date/time formats, calendar, and regional preferences for your school"
        action={
          <Button onClick={handleSubmit} disabled={isSubmitting || isLoading}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Save Changes
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="languages">
            <Globe className="h-4 w-4 mr-2" />
            Languages
          </TabsTrigger>
          <TabsTrigger value="formats">
            <Calendar className="h-4 w-4 mr-2" />
            Date & Time
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <Calendar className="h-4 w-4 mr-2" />
            Calendar
          </TabsTrigger>
          <TabsTrigger value="regional">
            <Languages className="h-4 w-4 mr-2" />
            Regional
          </TabsTrigger>
        </TabsList>

        {/* Languages Tab */}
        <TabsContent value="languages">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Default Language</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                The primary language used across the system. Users can override this in their profile.
              </p>
              <FormField
                label="Default Language"
                name="defaultLanguage"
                as="select"
                value={formData.defaultLanguage}
                onChange={(e) => handleChange("defaultLanguage", e.target.value)}
                options={supportedLanguages.map((l) => ({ value: l.code, label: `${l.flag} ${l.name} (${l.nativeName})` }))}
                icon={<Globe className="h-4 w-4" />}
              />
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Supported Languages</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Select which languages are available for users to choose from. At least one language must be enabled.
              </p>
              <div className="grid gap-4 md:grid-cols-3">
                {supportedLanguages.map((lang) => {
                  const { isSupported, isDefault } = getLanguageStatus(lang.code);
                  return (
                    <label
                      key={lang.code}
                      className={`relative cursor-pointer p-4 rounded-lg border-2 transition-colors ${
                        isSupported
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
                          : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSupported}
                        onChange={() => toggleLanguage(lang.code)}
                        disabled={isDefault}
                        className="sr-only"
                      />
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-4xl">{lang.flag}</span>
                        <div className="font-medium">{lang.name}</div>
                        <div className="text-sm text-gray-500">{lang.nativeName}</div>
                        {isDefault && (
                          <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded-full">
                            Default
                          </span>
                        )}
                        <CheckCircle2
                          className={`absolute top-2 right-2 h-5 w-5 ${isSupported ? "text-blue-500" : "text-transparent"}`}
                        />
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Language Settings
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* Date & Time Formats Tab */}
        <TabsContent value="formats">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Date Format</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Choose how dates are displayed throughout the system.
              </p>
              <FormField
                label="Date Format"
                name="dateFormat"
                as="select"
                value={formData.dateFormat}
                onChange={(e) => handleChange("dateFormat", e.target.value)}
                options={dateFormats.map((f) => ({ value: f.value, label: `${f.label} — Example: ${f.example}` }))}
                icon={<Calendar className="h-4 w-4" />}
              />
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Time Format</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Choose how time is displayed throughout the system.
              </p>
              <FormField
                label="Time Format"
                name="timeFormat"
                as="select"
                value={formData.timeFormat}
                onChange={(e) => handleChange("timeFormat", e.target.value)}
                options={timeFormats.map((f) => ({ value: f.value, label: `${f.label} — Example: ${f.example}` }))}
                icon={<Calendar className="h-4 w-4" />}
              />
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Number Format</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Choose how numbers are formatted (thousands separators, decimal points).
              </p>
              <FormField
                label="Number Format"
                name="numberFormat"
                as="select"
                value={formData.numberFormat}
                onChange={(e) => handleChange("numberFormat", e.target.value)}
                options={numberFormats.map((f) => ({ value: f.value, label: `${f.label} — Example: ${f.example}` }))}
                icon={<Calendar className="h-4 w-4" />}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Format Settings
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* Calendar Tab */}
        <TabsContent value="calendar">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Calendar Systems</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Enable the calendar systems to display. Both Gregorian and Ethiopian calendars can be shown simultaneously.
              </p>
              <div className="space-y-4">
                <label className="flex items-center gap-3 p-4 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <input
                    type="checkbox"
                    checked={formData.gregorianCalendarEnabled}
                    onChange={(e) => handleChange("gregorianCalendarEnabled", e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-medium">Gregorian Calendar</div>
                    <div className="text-sm text-gray-500">Standard international calendar (January - December)</div>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-4 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <input
                    type="checkbox"
                    checked={formData.ethiopianCalendarEnabled}
                    onChange={(e) => handleChange("ethiopianCalendarEnabled", e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-medium">Ethiopian Calendar</div>
                    <div className="text-sm text-gray-500">Ethiopian calendar with 13 months (Mäskäräm - Paguemain)</div>
                  </div>
                </label>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Week & Year Settings</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  label="First Day of Week"
                  name="weekStartDay"
                  as="select"
                  value={formData.weekStartDay.toString()}
                  onChange={(e) => handleChange("weekStartDay", parseInt(e.target.value))}
                  options={[
                    { value: "0", label: "Sunday" },
                    { value: "1", label: "Monday" },
                    { value: "6", label: "Saturday" },
                  ]}
                  icon={<Calendar className="h-4 w-4" />}
                />
                <FormField
                  label="Ethiopian New Year (Enkutatash)"
                  name="firstDayOfYear"
                  type="date"
                  value={formData.firstDayOfYear}
                  onChange={(e) => handleChange("firstDayOfYear", e.target.value)}
                  icon={<Calendar className="h-4 w-4" />}
                />
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Ethiopian New Year typically falls on September 11 (or 12 in leap years). This date is used for calendar conversions.
              </p>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Calendar Settings
              </Button>
            </div>
          </form>
        </TabsContent>

        {/* Regional Tab */}
        <TabsContent value="regional">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Currency</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Default currency for financial operations.
              </p>
              <FormField
                label="Default Currency"
                name="currency"
                as="select"
                value={formData.currency}
                onChange={(e) => handleChange("currency", e.target.value)}
                options={currencyOptions.map((c) => ({ value: c.code, label: `${c.symbol} ${c.name} (${c.code})` }))}
                icon={<Globe className="h-4 w-4" />}
              />
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold mb-4">Preview</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                See how dates, times, numbers, and currency will appear with current settings.
              </p>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-sm text-gray-500">Date</div>
                  <div className="font-mono text-lg">{getPreviewDate()}</div>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-sm text-gray-500">Time</div>
                  <div className="font-mono text-lg">{getPreviewTime()}</div>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-sm text-gray-500">Number</div>
                  <div className="font-mono text-lg">{getPreviewNumber()}</div>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="text-sm text-gray-500">Currency</div>
                  <div className="font-mono text-lg">{getPreviewCurrency()}</div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Regional Settings
              </Button>
            </div>
          </form>
        </TabsContent>
      </Tabs>

      {error && (
        <div className="text-red-500 text-center py-4">
          Failed to load settings: {error.message}
        </div>
      )}
    </div>
  );

  function getPreviewDate(): string {
    const date = new Date("2024-12-31");
    switch (formData.dateFormat) {
      case "gregorian":
        return date.toLocaleDateString("en-US");
      case "ethiopian":
        return toEthiopianDate(date);
      case "both":
      default:
        return `${date.toLocaleDateString("en-US")} / ${toEthiopianDate(date)}`;
    }
  }

  function getPreviewTime(): string {
    const date = new Date("2024-12-31T14:30:00");
    switch (formData.timeFormat) {
      case "24h":
        return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
      case "12h":
      default:
        return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    }
  }

  function getPreviewNumber(): string {
    const num = 1234.56;
    switch (formData.numberFormat) {
      case "ethiopic":
        return toEthiopicNumber(num);
      case "western":
      default:
        return num.toLocaleString("en-US");
    }
  }

  function getPreviewCurrency(): string {
    const currency = currencyOptions.find((c) => c.code === formData.currency);
    const symbol = currency?.symbol || "Br";
    const num = 1234.56;
    const formatted = formData.numberFormat === "ethiopic" ? toEthiopicNumber(num) : num.toLocaleString("en-US");
    return `${symbol} ${formatted}`;
  }

  function toEthiopianDate(date: Date): string {
    // Simplified Ethiopian date conversion for preview
    // In production, use a proper library like ethiopic-calendar
    const year = date.getFullYear() - 8;
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${day.toString().padStart(2, "0")}/${month.toString().padStart(2, "0")}/${year}`;
  }

  function toEthiopicNumber(num: number): string {
    // Simplified Ethiopic number conversion for preview
    const ethiopicDigits = ["፩", "፪", "፫", "፬", "፭", "፮", "፯", "፰", "፱", "፲"];
    return num.toString().replace(/\d/g, (d) => ethiopicDigits[parseInt(d)] || d);
  }
}