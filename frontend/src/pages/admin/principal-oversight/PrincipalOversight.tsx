import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, FileText, Users, GraduationCap, DollarSign, Calendar, Clock, AlertTriangle, CheckCircle, XCircle, Shield, Eye, Mail } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface ApprovalRequest {
  id: string;
  type: "leave" | "expense" | "grade_change" | "schedule_change" | "policy" | "other";
  title: string;
  description: string;
  requestedBy: string;
  requestedByRole: string;
  date: string;
  status: "pending" | "approved" | "rejected" | "needs_info";
  priority: "low" | "normal" | "high" | "urgent";
  reviewedBy?: string;
  reviewedDate?: string;
  comments?: string;
}

const mockApprovals: ApprovalRequest[] = [
  {
    id: "1",
    type: "leave",
    title: "Teacher Leave Request - Annual Leave",
    description: "Requesting 5 days annual leave from Dec 15-19",
    requestedBy: "Mr. Yohannes Bekele",
    requestedByRole: "Teacher",
    date: "2024-11-15",
    status: "pending",
    priority: "normal",
  },
  {
    id: "2",
    type: "grade_change",
    title: "Grade Change Request - Student Abebe Kebede",
    description: "Request to change Mathematics midterm grade from 72 to 85 due to grading error",
    requestedBy: "Mr. Yohannes Bekele",
    requestedByRole: "Teacher",
    date: "2024-11-18",
    status: "pending",
    priority: "high",
  },
  {
    id: "3",
    type: "expense",
    title: "Science Lab Equipment Purchase",
    description: "Request for approval to purchase new microscopes for Grade 11-12 labs",
    requestedBy: "Dr. Selamawit Haile",
    requestedByRole: "Department Head",
    date: "2024-11-10",
    status: "approved",
    priority: "high",
    reviewedBy: "Principal",
    reviewedDate: "2024-11-12",
  },
];

const typeIcons = {
  leave: Calendar,
  expense: DollarSign,
  grade_change: FileText,
  schedule_change: Clock,
  policy: Shield,
  other: AlertTriangle,
};

const statusColors = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  needs_info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const priorityColors = {
  low: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  normal: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  high: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  urgent: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const approvalColumns: Column<ApprovalRequest>[] = [
  {
    key: "type",
    header: "Type",
    render: (value) => {
      const Icon = typeIcons[value as keyof typeof typeIcons];
      return <Icon className="h-4 w-4" />;
    },
  },
  { key: "title", header: "Title" },
  { key: "requestedBy", header: "Requested By", render: (v, row) => `${v} (${row.requestedByRole})` },
  { key: "date", header: "Date" },
  {
    key: "status",
    header: "Status",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[value as keyof typeof statusColors]}`}>
        {value.charAt(0).toUpperCase() + value.slice(1).replace("_", " ")}
      </span>
    ),
  },
  {
    key: "priority",
    header: "Priority",
    render: (value) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${priorityColors[value as keyof typeof priorityColors]}`}>
        {value.charAt(0).toUpperCase() + value.slice(1)}
      </span>
    ),
  },
];

interface StaffMonitoring {
  id: string;
  name: string;
  role: string;
  department: string;
  attendanceRate: number;
  classesTaught: number;
  performanceRating: number;
  lastEvaluation: string;
  status: "active" | "on_leave" | "probation";
}

const mockStaff: StaffMonitoring[] = [
  { id: "1", name: "Mr. Yohannes Bekele", role: "Teacher", department: "Mathematics", attendanceRate: 98, classesTaught: 4, performanceRating: 4.5, lastEvaluation: "2024-10-15", status: "active" },
  { id: "2", name: "Ms. Tigist Haile", role: "Teacher", department: "Languages", attendanceRate: 95, classesTaught: 3, performanceRating: 4.2, lastEvaluation: "2024-10-10", status: "active" },
  { id: "3", name: "Dr. Alemayehu Tadesse", role: "Teacher", department: "Natural Sciences", attendanceRate: 92, classesTaught: 4, performanceRating: 4.7, lastEvaluation: "2024-09-20", status: "active" },
];

const staffColumns: Column<StaffMonitoring>[] = [
  { key: "name", header: "Staff Member" },
  { key: "role", header: "Role" },
  { key: "department", header: "Department" },
  { key: "attendanceRate", header: "Attendance", render: (v) => `${v}%` },
  { key: "classesTaught", header: "Classes" },
  { key: "performanceRating", header: "Rating", render: (v) => `${v}/5.0` },
  { key: "lastEvaluation", header: "Last Eval" },
  { key: "status", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${v==="active"?"bg-green-100 text-green-800":"bg-amber-100 text-amber-800"}`}>{v.replace("_"," ")}</span> },
];

export function AdminPrincipalOversightPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("approvals");
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingApproval, setEditingApproval] = useState<ApprovalRequest | null>(null);
  const [formData, setFormData] = useState({ comments: "", action: "approve" });

  const handleApprove = (approval: ApprovalRequest) => {
    setEditingApproval(approval);
    setFormData({ comments: "", action: "approve" });
    setIsDialogOpen(true);
  };

  const handleReject = (approval: ApprovalRequest) => {
    setEditingApproval(approval);
    setFormData({ comments: "", action: "reject" });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingApproval) {
      toast({ title: formData.action === "approve" ? "Approved" : "Rejected", description: `${editingApproval.title} has been ${formData.action}d.` });
    }
    setIsDialogOpen(false);
    setEditingApproval(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Principal Oversight"
        description="Approval workflows, staff monitoring, and delegated authority"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="staff">Staff Monitoring</TabsTrigger>
          <TabsTrigger value="students">Student Monitoring</TabsTrigger>
          <TabsTrigger value="finance">Financial Approvals</TabsTrigger>
        </TabsList>

        <TabsContent value="approvals">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search approvals..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
              </div>
            </div>
            <DataTable
              data={mockApprovals.filter(a=>a.title.toLowerCase().includes(search.toLowerCase())||a.requestedBy.toLowerCase().includes(search.toLowerCase()))}
              columns={approvalColumns}
              rowKey="id"
              pagination={{pageSize:10,showPageSizeSelector:true}}
              actions={[
                {label:"View",icon:<Eye className="h-4 w-4"/>,onClick:()=>{}},
                {label:"Approve",icon:<CheckCircle className="h-4 w-4 text-green-600"/>,variant:"outline",onClick:handleApprove},
                {label:"Reject",icon:<XCircle className="h-4 w-4 text-red-600"/>,variant:"outline",onClick:handleReject},
              ]}
              emptyState={<div className="py-12 text-center"><p className="text-gray-500">No pending approvals</p></div>}
            />
          </div>

          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{formData.action === "approve" ? "Approve Request" : "Reject Request"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {editingApproval && (
                  <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <p className="font-medium">{editingApproval.title}</p>
                    <p className="text-sm text-gray-500">{editingApproval.description}</p>
                    <p className="text-sm text-gray-500">Requested by: {editingApproval.requestedBy} ({editingApproval.requestedByRole})</p>
                  </div>
                )}
                <FormField label="Comments" name="comments" as="textarea" value={formData.comments} onChange={(e)=>setFormData({...formData,comments:e.target.value})} rows={3} placeholder="Add comments (required for rejection)" icon={<Mail className="h-4 w-4" />} />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={()=>{setIsDialogOpen(false);setEditingApproval(null);}}>Cancel</Button>
                  <Button type="submit" variant={formData.action==="approve"?"default":"destructive"}>
                    {formData.action === "approve" ? "Approve" : "Reject"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="staff">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search staff..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
              </div>
            </div>
            <DataTable
              data={mockStaff.filter(s=>s.name.toLowerCase().includes(search.toLowerCase())||s.department.toLowerCase().includes(search.toLowerCase()))}
              columns={staffColumns}
              rowKey="id"
              pagination={{pageSize:10,showPageSizeSelector:true}}
              actions={[
                {label:"View Profile",icon:<Eye className="h-4 w-4"/>,onClick:()=>{}},
                {label:"View Details",icon:<FileText className="h-4 w-4"/>,onClick:()=>{}},
              ]}
              emptyState={<div className="py-12 text-center"><p className="text-gray-500">No staff found</p></div>}
            />
          </div>
        </TabsContent>

        <TabsContent value="students">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Student Monitoring</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><Users className="h-8 w-8"/><span>At-Risk Students</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><AlertTriangle className="h-8 w-8"/><span>Discipline Cases</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><GraduationCap className="h-8 w-8"/><span>Academic Probation</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><Calendar className="h-8 w-8"/><span>Attendance Issues</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Fee Defaulters</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>All Students</span></Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="finance">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Financial Approvals</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Expense Approvals</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Budget Requests</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Purchase Orders</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Refund Requests</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Scholarship Awards</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><BarChart2 className="h-8 w-8"/><span>Financial Reports</span></Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}