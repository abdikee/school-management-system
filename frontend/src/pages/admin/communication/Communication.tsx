import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, Mail, Bell, Megaphone, MessageSquare, Send, FileText, Users, Download } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface Announcement {
  id: string;
  title: string;
  content: string;
  targetAudience: "all" | "teachers" | "students" | "parents" | "staff";
  priority: "low" | "normal" | "high" | "urgent";
  publishDate: string;
  expiryDate?: string;
  isPublished: boolean;
  createdBy: string;
}

interface Message {
  id: string;
  subject: string;
  sender: string;
  recipients: string;
  recipientCount: number;
  sentDate: string;
  status: "sent" | "scheduled" | "draft" | "failed";
  priority: "low" | "normal" | "high";
}

const mockAnnouncements: Announcement[] = [
  { id: "1", title: "School Reopening", content: "School will reopen on September 1st for the 2024-2025 academic year.", targetAudience: "all", priority: "high", publishDate: "2024-08-15", expiryDate: "2024-09-15", isPublished: true, createdBy: "Principal" },
  { id: "2", title: "Parent-Teacher Conference", content: "Parent-teacher conferences scheduled for October 15-16.", targetAudience: "parents", priority: "normal", publishDate: "2024-09-20", expiryDate: "2024-10-16", isPublished: true, createdBy: "Academic Director" },
  { id: "3", title: "Staff Meeting", content: "Monthly staff meeting on Friday at 3 PM.", targetAudience: "staff", priority: "normal", publishDate: "2024-11-10", isPublished: false, createdBy: "Principal" },
];

const mockMessages: Message[] = [
  { id: "1", subject: "Welcome to New Academic Year", sender: "Principal", recipients: "All Parents", recipientCount: 450, sentDate: "2024-09-01", status: "sent", priority: "high" },
  { id: "2", subject: "Midterm Exam Schedule", sender: "Academic Director", recipients: "Grade 9-12 Students", recipientCount: 800, sentDate: "2024-11-10", status: "sent", priority: "high" },
  { id: "3", subject: "Staff Development Day", sender: "HR", recipients: "All Staff", recipientCount: 120, sentDate: "2024-11-15", status: "scheduled", priority: "normal" },
];

const priorityColors = {
  low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  normal: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  high: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  urgent: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const statusColors = {
  sent: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  draft: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  failed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const announcementColumns: Column<Announcement>[] = [
  { key: "title", header: "Title" },
  { key: "targetAudience", header: "Audience", render: (v) => v.charAt(0).toUpperCase() + v.slice(1) },
  { key: "priority", header: "Priority", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${priorityColors[v as keyof typeof priorityColors]}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</span> },
  { key: "publishDate", header: "Published" },
  { key: "expiryDate", header: "Expires" },
  { key: "isPublished", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${v ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>{v ? "Published" : "Draft"}</span> },
  { key: "createdBy", header: "Created By" },
];

const messageColumns: Column<Message>[] = [
  { key: "subject", header: "Subject" },
  { key: "sender", header: "Sender" },
  { key: "recipients", header: "Recipients" },
  { key: "recipientCount", header: "Count" },
  { key: "sentDate", header: "Date" },
  { key: "status", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[v as keyof typeof statusColors]}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</span> },
  { key: "priority", header: "Priority", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${priorityColors[v as keyof typeof priorityColors]}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</span> },
];

export function AdminCommunicationPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("announcements");
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formData, setFormData] = useState({ title: "", content: "", targetAudience: "all", priority: "normal", publishDate: new Date().toISOString().split("T")[0], expiryDate: "", isPublished: false });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast(editingItem ? "Updated" : "Created", { description: `${formData.title} has been ${editingItem ? "updated" : "created"}.` });
    setIsDialogOpen(false);
    setEditingItem(null);
    setFormData({ title: "", content: "", targetAudience: "all", priority: "normal", publishDate: new Date().toISOString().split("T")[0], expiryDate: "", isPublished: false });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication Center"
        description="Manage announcements, messages, and notifications"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="announcements">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search announcements..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
                <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2"/>Export</Button>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button><Plus className="h-4 w-4 mr-2"/>Create Announcement</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader><DialogTitle>{editingItem?"Edit":"Create"} Announcement</DialogTitle></DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <FormField label="Title" name="title" value={formData.title} onChange={(e)=>setFormData({...formData,title:e.target.value})} required placeholder="Announcement title" icon={<Megaphone className="h-4 w-4" />} />
                    <FormField label="Content" name="content" as="textarea" value={formData.content} onChange={(e)=>setFormData({...formData,content:e.target.value})} required rows={4} placeholder="Announcement content" icon={<Megaphone className="h-4 w-4" />} />
                    <div className="grid gap-4 md:grid-cols-2">
                      <FormField label="Target Audience" name="targetAudience" as="select" value={formData.targetAudience} onChange={(e)=>setFormData({...formData,targetAudience:e.target.value})} required options={[{value:"all",label:"All"},{value:"teachers",label:"Teachers"},{value:"students",label:"Students"},{value:"parents",label:"Parents"},{value:"staff",label:"Staff"}]} icon={<Users className="h-4 w-4" />} />
                      <FormField label="Priority" name="priority" as="select" value={formData.priority} onChange={(e)=>setFormData({...formData,priority:e.target.value})} required options={[{value:"low",label:"Low"},{value:"normal",label:"Normal"},{value:"high",label:"High"},{value:"urgent",label:"Urgent"}]} icon={<Bell className="h-4 w-4" />} />
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <FormField label="Publish Date" name="publishDate" type="date" value={formData.publishDate} onChange={(e)=>setFormData({...formData,publishDate:e.target.value})} required icon={<Mail className="h-4 w-4" />} />
                      <FormField label="Expiry Date (Optional)" name="expiryDate" type="date" value={formData.expiryDate} onChange={(e)=>setFormData({...formData,expiryDate:e.target.value})} icon={<Mail className="h-4 w-4" />} />
                    </div>
                    <FormField label="Publish Immediately" name="isPublished" as="checkbox" checked={formData.isPublished} onChange={(e)=>setFormData({...formData,isPublished:e.target.checked})} icon={<Bell className="h-4 w-4" />} />
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={()=>{setIsDialogOpen(false);setEditingItem(null);}}>Cancel</Button>
                      <Button type="submit">{editingItem?"Update":"Publish"}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            <DataTable data={mockAnnouncements.filter(a=>a.title.toLowerCase().includes(search.toLowerCase()))} columns={announcementColumns} rowKey="id" pagination={{pageSize:10,showPageSizeSelector:true}} actions={[{label:"Edit",icon:<Edit className="h-4 w-4"/>,onClick:(a)=>{setEditingItem(a);setFormData({title:a.title,content:a.content,targetAudience:a.targetAudience,priority:a.priority,publishDate:a.publishDate,expiryDate:a.expiryDate||"",isPublished:a.isPublished});setIsDialogOpen(true);}},{label:"Delete",icon:<Trash2 className="h-4 w-4"/>,variant:"destructive",onClick:(a)=>{if(confirm(`Delete ${a.title}?`))toast({title:"Deleted",description:`${a.title} removed.`})}}]} emptyState={<div className="py-12 text-center"><p className="text-gray-500">No announcements found</p></div>} />
          </div>
        </TabsContent>

        <TabsContent value="messages">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search messages..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
                <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2"/>Export</Button>
              </div>
              <Button><Plus className="h-4 w-4 mr-2"/><Send className="h-4 w-4 mr-2"/>Compose Message</Button>
            </div>
            <DataTable data={mockMessages.filter(m=>m.subject.toLowerCase().includes(search.toLowerCase()))} columns={messageColumns} rowKey="id" pagination={{pageSize:10,showPageSizeSelector:true}} actions={[{label:"View",icon:<FileText className="h-4 w-4"/>,onClick:()=>{}}]} emptyState={<div className="py-12 text-center"><p className="text-gray-500">No messages found</p></div>} />
          </div>
        </TabsContent>

        <TabsContent value="notifications">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Notification Settings</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div><p className="font-medium">Email Notifications</p><p className="text-sm text-gray-500">Send email for announcements and messages</p></div>
                <Button variant="outline">Enabled</Button>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div><p className="font-medium">SMS Notifications</p><p className="text-sm text-gray-500">Send SMS for urgent announcements</p></div>
                <Button variant="outline">Disabled</Button>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div><p className="font-medium">In-App Notifications</p><p className="text-sm text-gray-500">Show notifications in the app</p></div>
                <Button variant="outline">Enabled</Button>
              </div>
              <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div><p className="font-medium">Push Notifications</p><p className="text-sm text-gray-500">Send push notifications to mobile app</p></div>
                <Button variant="outline">Enabled</Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="templates">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Message Templates</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Welcome Template</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Exam Schedule</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Fee Reminder</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Absence Alert</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Event Invitation</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><Plus className="h-8 w-8"/><span>Create Template</span></Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}