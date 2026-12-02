import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormField } from "@/components/forms/FormField";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Bell, Mail, Globe, Database, Users, Key, Palette, Save, RefreshCw, Download, Upload, Trash2, Eye, Lock, Unlock, DollarSign, Clock, Calendar, FileText, Award, BarChart2, Receipt, Calculator, GraduationCap } from "lucide-react";
import { useToast } from "@/hooks/useToast";

export function AdminSettingsPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("general");
  const [schoolName, setSchoolName] = useState("Ethiopian High School");
  const [schoolCode, setSchoolCode] = useState("EHS-001");
  const [academicYear, setAcademicYear] = useState("2024-2025");
  const [currency, setCurrency] = useState("ETB");
  const [language, setLanguage] = useState("en");
  const [timezone, setTimezone] = useState("Africa/Addis_Ababa");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(false);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [inAppNotifications, setInAppNotifications] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState(60);
  const [passwordMinLength, setPasswordMinLength] = useState(8);
  const [requireSpecialChars, setRequireSpecialChars] = useState(true);
  const [requireNumbers, setRequireNumbers] = useState(true);
  const [requireUppercase, setRequireUppercase] = useState(true);
  const [maxLoginAttempts, setMaxLoginAttempts] = useState(5);
  const [lockoutDuration, setLockoutDuration] = useState(15);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [primaryColor, setPrimaryColor] = useState("#059669");
  const [secondaryColor, setSecondaryColor] = useState("#10b981");
  const [darkMode, setDarkMode] = useState("system");
  const [compactMode, setCompactMode] = useState(false);

  const handleSave = (section: string) => {
    toast.success(`${section} settings saved`);
  };

  const tabs = [
    { id: "general", label: "General", icon: Globe },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "security", label: "Security", icon: Shield },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "academic", label: "Academic", icon: Users },
    { id: "finance", label: "Finance", icon: DollarSign },
    { id: "system", label: "System", icon: Database },
    { id: "backup", label: "Backup", icon: Download },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        description="Configure system-wide settings, preferences, and policies"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 md:grid-cols-8">
          {tabs.map(tab => (
            <TabsTrigger key={tab.id} value={tab.id}>
              <tab.icon className="h-4 w-4 mr-2" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="general">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>School Information</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField label="School Name" name="schoolName" value={schoolName} onChange={(e)=>setSchoolName(e.target.value)} required icon={<Globe className="h-4 w-4" />} />
                <FormField label="School Code" name="schoolCode" value={schoolCode} onChange={(e)=>setSchoolCode(e.target.value)} required icon={<Globe className="h-4 w-4" />} />
                <FormField label="Default Academic Year" name="academicYear" as="select" value={academicYear} onChange={(e)=>setAcademicYear(e.target.value)} required options={[{value:"2024-2025",label:"2024-2025"},{value:"2023-2024",label:"2023-2024"},{value:"2025-2026",label:"2025-2026"}]} icon={<Globe className="h-4 w-4" />} />
                <FormField label="Currency" name="currency" as="select" value={currency} onChange={(e)=>setCurrency(e.target.value)} required options={[{value:"ETB",label:"Ethiopian Birr (ETB)"},{value:"USD",label:"US Dollar (USD)"}]} icon={<Globe className="h-4 w-4" />} />
                <FormField label="Default Language" name="language" as="select" value={language} onChange={(e)=>setLanguage(e.target.value)} required options={[{value:"en",label:"English"},{value:"am",label:"Amharic"},{value:"om",label:"Oromo"}]} icon={<Globe className="h-4 w-4" />} />
                <FormField label="Timezone" name="timezone" as="select" value={timezone} onChange={(e)=>setTimezone(e.target.value)} required options={[{value:"Africa/Addis_Ababa",label:"Africa/Addis_Ababa (EAT)"},{value:"UTC",label:"UTC"}]} icon={<Globe className="h-4 w-4" />} />
                <FormField label="Date Format" name="dateFormat" as="select" value={dateFormat} onChange={(e)=>setDateFormat(e.target.value)} required options={[{value:"DD/MM/YYYY",label:"DD/MM/YYYY"},{value:"MM/DD/YYYY",label:"MM/DD/YYYY"},{value:"YYYY-MM-DD",label:"YYYY-MM-DD"}]} icon={<Globe className="h-4 w-4" />} />
                <Button onClick={()=>handleSave("General")}><Save className="h-4 w-4 mr-2"/>Save General Settings</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="notifications">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Notification Channels</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div><p className="font-medium">Email Notifications</p><p className="text-sm text-gray-500">Send emails for announcements, alerts, and reminders</p></div>
                  <Button variant={emailNotifications?"default":"outline"} onClick={()=>setEmailNotifications(!emailNotifications)}>{emailNotifications?<Lock className="h-4 w-4"/>:<Unlock className="h-4 w-4"/>}{emailNotifications?" Enabled":" Disabled"}</Button>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div><p className="font-medium">SMS Notifications</p><p className="text-sm text-gray-500">Send SMS for urgent alerts and critical notifications</p></div>
                  <Button variant={smsNotifications?"default":"outline"} onClick={()=>setSmsNotifications(!smsNotifications)}>{smsNotifications?<Lock className="h-4 w-4"/>:<Unlock className="h-4 w-4"/>}{smsNotifications?" Enabled":" Disabled"}</Button>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div><p className="font-medium">Push Notifications</p><p className="text-sm text-gray-500">Send push notifications to mobile app</p></div>
                  <Button variant={pushNotifications?"default":"outline"} onClick={()=>setPushNotifications(!pushNotifications)}>{pushNotifications?<Lock className="h-4 w-4"/>:<Unlock className="h-4 w-4"/>}{pushNotifications?" Enabled":" Disabled"}</Button>
                </div>
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div><p className="font-medium">In-App Notifications</p><p className="text-sm text-gray-500">Show notifications within the application</p></div>
                  <Button variant={inAppNotifications?"default":"outline"} onClick={()=>setInAppNotifications(!inAppNotifications)}>{inAppNotifications?<Lock className="h-4 w-4"/>:<Unlock className="h-4 w-4"/>}{inAppNotifications?" Enabled":" Disabled"}</Button>
                </div>
                <Button onClick={()=>handleSave("Notifications")}><Save className="h-4 w-4 mr-2"/>Save Notification Settings</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Notification Templates</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><Mail className="h-4 w-4 mr-2"/>Configure Email Templates</Button>
                <Button variant="outline" className="w-full justify-start"><Mail className="h-4 w-4 mr-2"/>Configure SMS Templates</Button>
                <Button variant="outline" className="w-full justify-start"><Bell className="h-4 w-4 mr-2"/>Configure Push Templates</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="security">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Session & Authentication</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField label="Session Timeout (minutes)" name="sessionTimeout" type="number" value={sessionTimeout} onChange={(e)=>setSessionTimeout(parseInt(e.target.value))} required min={5} max={480} icon={<Clock className="h-4 w-4" />} />
                <FormField label="Max Login Attempts" name="maxLoginAttempts" type="number" value={maxLoginAttempts} onChange={(e)=>setMaxLoginAttempts(parseInt(e.target.value))} required min={3} max={10} icon={<Key className="h-4 w-4" />} />
                <FormField label="Lockout Duration (minutes)" name="lockoutDuration" type="number" value={lockoutDuration} onChange={(e)=>setLockoutDuration(parseInt(e.target.value))} required min={5} max={60} icon={<Key className="h-4 w-4" />} />
                <FormField label="Two-Factor Authentication" name="twoFactorEnabled" type="checkbox" checked={twoFactorEnabled} onChange={(e)=>setTwoFactorEnabled(e.target.checked)} icon={<Shield className="h-4 w-4" />} />
                <Button onClick={()=>handleSave("Security")}><Save className="h-4 w-4 mr-2"/>Save Security Settings</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Password Policy</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField label="Minimum Length" name="passwordMinLength" type="number" value={passwordMinLength} onChange={(e)=>setPasswordMinLength(parseInt(e.target.value))} required min={6} max={32} icon={<Key className="h-4 w-4" />} />
                <FormField label="Require Special Characters" name="requireSpecialChars" type="checkbox" checked={requireSpecialChars} onChange={(e)=>setRequireSpecialChars(e.target.checked)} icon={<Key className="h-4 w-4" />} />
                <FormField label="Require Numbers" name="requireNumbers" type="checkbox" checked={requireNumbers} onChange={(e)=>setRequireNumbers(e.target.checked)} icon={<Key className="h-4 w-4" />} />
                <FormField label="Require Uppercase" name="requireUppercase" type="checkbox" checked={requireUppercase} onChange={(e)=>setRequireUppercase(e.target.checked)} icon={<Key className="h-4 w-4" />} />
                <Button onClick={()=>handleSave("Security")}><Save className="h-4 w-4 mr-2"/>Save Password Policy</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>API & Integration</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><Key className="h-4 w-4 mr-2"/>Manage API Keys</Button>
                <Button variant="outline" className="w-full justify-start"><Shield className="h-4 w-4 mr-2"/>Manage OAuth Clients</Button>
                <Button variant="outline" className="w-full justify-start"><Database className="h-4 w-4 mr-2"/>Webhook Configuration</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="appearance">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Theme Colors</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField label="Primary Color (hex)" name="primaryColor" type="text" value={primaryColor} onChange={(e)=>setPrimaryColor(e.target.value)} icon={<Palette className="h-4 w-4" />} />
                <FormField label="Secondary Color (hex)" name="secondaryColor" type="text" value={secondaryColor} onChange={(e)=>setSecondaryColor(e.target.value)} icon={<Palette className="h-4 w-4" />} />
                <FormField label="Dark Mode" name="darkMode" as="select" value={darkMode} onChange={(e)=>setDarkMode(e.target.value)} required options={[{value:"light",label:"Light"},{value:"dark",label:"Dark"},{value:"system",label:"System Preference"}]} icon={<Palette className="h-4 w-4" />} />
                <FormField label="Compact Mode" name="compactMode" type="checkbox" checked={compactMode} onChange={(e)=>setCompactMode(e.target.checked)} icon={<Palette className="h-4 w-4" />} />
                <Button onClick={()=>handleSave("Appearance")}><Save className="h-4 w-4 mr-2"/>Save Appearance Settings</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Branding</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><Upload className="h-4 w-4 mr-2"/>Upload Logo</Button>
                <Button variant="outline" className="w-full justify-start"><Upload className="h-4 w-4 mr-2"/>Upload Favicon</Button>
                <Button variant="outline" className="w-full justify-start"><Palette className="h-4 w-4 mr-2"/>Custom CSS</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="academic">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Academic Configuration</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><GraduationCap className="h-4 w-4 mr-2"/>Manage Grade Levels</Button>
                <Button variant="outline" className="w-full justify-start"><GraduationCap className="h-4 w-4 mr-2"/>Manage Subjects</Button>
                <Button variant="outline" className="w-full justify-start"><GraduationCap className="h-4 w-4 mr-2"/>Manage Streams</Button>
                <Button variant="outline" className="w-full justify-start"><Award className="h-4 w-4 mr-2"/>Grading Policies</Button>
                <Button variant="outline" className="w-full justify-start"><Award className="h-4 w-4 mr-2"/>Promotion Policies</Button>
                <Button variant="outline" className="w-full justify-start"><Calendar className="h-4 w-4 mr-2"/>Academic Calendar</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Assessment Settings</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><FileText className="h-4 w-4 mr-2"/>Assessment Types</Button>
                <Button variant="outline" className="w-full justify-start"><Calculator className="h-4 w-4 mr-2"/>Weight Configuration</Button>
                <Button variant="outline" className="w-full justify-start"><BarChart2 className="h-4 w-4 mr-2"/>Grade Boundaries</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="finance">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Finance Configuration</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><DollarSign className="h-4 w-4 mr-2"/>Fee Structures</Button>
                <Button variant="outline" className="w-full justify-start"><DollarSign className="h-4 w-4 mr-2"/>Discount Policies</Button>
                <Button variant="outline" className="w-full justify-start"><Award className="h-4 w-4 mr-2"/>Scholarship Rules</Button>
                <Button variant="outline" className="w-full justify-start"><RefreshCw className="h-4 w-4 mr-2"/>Payment Methods</Button>
                <Button variant="outline" className="w-full justify-start"><FileText className="h-4 w-4 mr-2"/>Invoice Templates</Button>
                <Button variant="outline" className="w-full justify-start"><Receipt className="h-4 w-4 mr-2"/>Receipt Templates</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Accounting</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><Database className="h-4 w-4 mr-2"/>Chart of Accounts</Button>
                <Button variant="outline" className="w-full justify-start"><Calendar className="h-4 w-4 mr-2"/>Fiscal Year Settings</Button>
                <Button variant="outline" className="w-full justify-start"><DollarSign className="h-4 w-4 mr-2"/>Tax Configuration</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="system">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>System Maintenance</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><RefreshCw className="h-4 w-4 mr-2"/>Clear Cache</Button>
                <Button variant="outline" className="w-full justify-start"><Database className="h-4 w-4 mr-2"/>Database Optimization</Button>
                <Button variant="outline" className="w-full justify-start"><Trash2 className="h-4 w-4 mr-2"/>Cleanup Temporary Files</Button>
                <Button variant="outline" className="w-full justify-start"><Eye className="h-4 w-4 mr-2"/>View System Logs</Button>
                <Button variant="outline" className="w-full justify-start"><Key className="h-4 w-4 mr-2"/>Audit Logs</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Integrations</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start"><Globe className="h-4 w-4 mr-2"/>LMS Integration</Button>
                <Button variant="outline" className="w-full justify-start"><Globe className="h-4 w-4 mr-2"/>SMS Gateway</Button>
                <Button variant="outline" className="w-full justify-start"><Globe className="h-4 w-4 mr-2"/>Email Provider</Button>
                <Button variant="outline" className="w-full justify-start"><Globe className="h-4 w-4 mr-2"/>Payment Gateway</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="backup">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Backup & Restore</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <p className="font-medium">Last Backup</p>
                  <p className="text-sm text-gray-500">2024-11-18 02:00 AM (Automated)</p>
                </div>
                <Button variant="default" className="w-full"><Download className="h-4 w-4 mr-2"/>Create Backup Now</Button>
                <Button variant="outline" className="w-full"><Upload className="h-4 w-4 mr-2"/>Restore from Backup</Button>
                <Button variant="outline" className="w-full"><Download className="h-4 w-4 mr-2"/>Download Backup</Button>
                <Button variant="outline" className="w-full"><Trash2 className="h-4 w-4 mr-2"/>Delete Old Backups</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Backup Schedule</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField label="Auto Backup" name="autoBackup" type="checkbox" checked={true} onChange={()=>{}} icon={<Database className="h-4 w-4" />} />
                <FormField label="Backup Frequency" name="backupFrequency" as="select" value="daily" onChange={()=>{}} required options={[{value:"daily",label:"Daily"},{value:"weekly",label:"Weekly"},{value:"monthly",label:"Monthly"}]} icon={<Calendar className="h-4 w-4" />} />
                <FormField label="Backup Time" name="backupTime" type="time" value="02:00" onChange={()=>{}} icon={<Clock className="h-4 w-4" />} />
                <FormField label="Retention Period (days)" name="retentionPeriod" type="number" value="30" onChange={()=>{}} min={7} max={365} icon={<Calendar className="h-4 w-4" />} />
                <Button onClick={()=>handleSave("Backup")}><Save className="h-4 w-4 mr-2"/>Save Backup Settings</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}