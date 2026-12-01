import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Edit, Trash2, DollarSign, Receipt, FileText, CreditCard, Banknote, Calculator, BarChart2, Upload, Download, Award } from "lucide-react";
import { useToast } from "@/hooks/useToast";

interface FeeStructure {
  id: string;
  name: string;
  gradeLevel: string;
  amount: number;
  currency: string;
  frequency: "one-time" | "monthly" | "semester" | "annual";
  isActive: boolean;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  className: string;
  feeStructureName: string;
  amount: number;
  paidAmount: number;
  balance: number;
  status: "pending" | "partial" | "paid" | "overdue" | "cancelled";
  dueDate: string;
  issuedDate: string;
}

interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  studentName: string;
  amount: number;
  method: "cash" | "card" | "bank" | "mobile";
  reference: string;
  date: string;
  receivedBy: string;
  status: "completed" | "pending" | "failed" | "refunded";
}

const mockFeeStructures: FeeStructure[] = [
  { id: "1", name: "Tuition - Grade 9", gradeLevel: "Grade 9", amount: 15000, currency: "ETB", frequency: "semester", isActive: true },
  { id: "2", name: "Tuition - Grade 10", gradeLevel: "Grade 10", amount: 15000, currency: "ETB", frequency: "semester", isActive: true },
  { id: "3", name: "Tuition - Grade 11 Science", gradeLevel: "Grade 11", amount: 18000, currency: "ETB", frequency: "semester", isActive: true },
  { id: "4", name: "Tuition - Grade 12 Science", gradeLevel: "Grade 12", amount: 18000, currency: "ETB", frequency: "semester", isActive: true },
  { id: "5", name: "Uniform", gradeLevel: "All", amount: 2500, currency: "ETB", frequency: "one-time", isActive: true },
  { id: "6", name: "Textbooks", gradeLevel: "All", amount: 3000, currency: "ETB", frequency: "annual", isActive: true },
];

const mockInvoices: Invoice[] = [
  { id: "1", invoiceNumber: "INV-2024-001", studentId: "s1", studentName: "Abebe Kebede", className: "9A", feeStructureName: "Tuition - Grade 9", amount: 15000, paidAmount: 15000, balance: 0, status: "paid", dueDate: "2024-10-01", issuedDate: "2024-09-01" },
  { id: "2", invoiceNumber: "INV-2024-002", studentId: "s2", studentName: "Mekdes Alemu", className: "9A", feeStructureName: "Tuition - Grade 9", amount: 15000, paidAmount: 7500, balance: 7500, status: "partial", dueDate: "2024-10-01", issuedDate: "2024-09-01" },
  { id: "3", invoiceNumber: "INV-2024-003", studentId: "s3", studentName: "Tadesse Lemma", className: "9B", feeStructureName: "Tuition - Grade 9", amount: 15000, paidAmount: 0, balance: 15000, status: "overdue", dueDate: "2024-10-01", issuedDate: "2024-09-01" },
];

const mockPayments: Payment[] = [
  { id: "1", invoiceId: "1", invoiceNumber: "INV-2024-001", studentName: "Abebe Kebede", amount: 15000, method: "cash", reference: "RCPT-001", date: "2024-09-15", receivedBy: "Cashier 1", status: "completed" },
  { id: "2", invoiceId: "2", invoiceNumber: "INV-2024-002", studentName: "Mekdes Alemu", amount: 7500, method: "bank", reference: "BNK-001", date: "2024-09-20", receivedBy: "Cashier 2", status: "completed" },
];

const invoiceStatusColors = {
  pending: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  partial: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  paid: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  overdue: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
};

const paymentStatusColors = {
  completed: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  failed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  refunded: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

const feeColumns: Column<FeeStructure>[] = [
  { key: "name", header: "Fee Structure" },
  { key: "gradeLevel", header: "Grade Level" },
  { key: "amount", header: "Amount", render: (v) => `${v.toLocaleString()} ETB` },
  { key: "frequency", header: "Frequency" },
  { key: "isActive", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${v ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>{v ? "Active" : "Inactive"}</span> },
];

const invoiceColumns: Column<Invoice>[] = [
  { key: "invoiceNumber", header: "Invoice #" },
  { key: "studentName", header: "Student" },
  { key: "className", header: "Class" },
  { key: "feeStructureName", header: "Fee Type" },
  { key: "amount", header: "Total", render: (v) => `${v.toLocaleString()} ETB` },
  { key: "paidAmount", header: "Paid", render: (v) => `${v.toLocaleString()} ETB` },
  { key: "balance", header: "Balance", render: (v) => `${v.toLocaleString()} ETB` },
  { key: "status", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${invoiceStatusColors[v as keyof typeof invoiceStatusColors]}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</span> },
  { key: "dueDate", header: "Due Date" },
];

const paymentColumns: Column<Payment>[] = [
  { key: "date", header: "Date" },
  { key: "invoiceNumber", header: "Invoice #" },
  { key: "studentName", header: "Student" },
  { key: "amount", header: "Amount", render: (v) => `${v.toLocaleString()} ETB` },
  { key: "method", header: "Method", render: (v) => v.charAt(0).toUpperCase() + v.slice(1) },
  { key: "reference", header: "Reference" },
  { key: "receivedBy", header: "Received By" },
  { key: "status", header: "Status", render: (v) => <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${paymentStatusColors[v as keyof typeof paymentStatusColors]}`}>{v.charAt(0).toUpperCase() + v.slice(1)}</span> },
];

export function AdminFinancePage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("fee-structures");
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formData, setFormData] = useState({ name: "", gradeLevel: "Grade 9", amount: 0, frequency: "semester", isActive: true });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast(editingItem ? "Updated" : "Created", { description: `${formData.name} has been ${editingItem ? "updated" : "created"}.` });
    setIsDialogOpen(false);
    setEditingItem(null);
    setFormData({ name: "", gradeLevel: "Grade 9", amount: 0, frequency: "semester", isActive: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Management"
        description="Manage fee structures, invoices, payments, and financial reports"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="fee-structures">Fee Structures</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="discounts">Discounts/Scholarships</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="fee-structures">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input placeholder="Search fee structures..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 w-64" />
                </div>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Fee Structure
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{editingItem ? "Edit Fee Structure" : "Add Fee Structure"}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <FormField label="Name" name="name" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required placeholder="e.g., Tuition - Grade 9" />
                    <FormField label="Grade Level" name="gradeLevel" type="select" value={formData.gradeLevel} onChange={(e) => setFormData({...formData, gradeLevel: e.target.value})} required options={[{value:"Grade 9",label:"Grade 9"},{value:"Grade 10",label:"Grade 10"},{value:"Grade 11",label:"Grade 11"},{value:"Grade 12",label:"Grade 12"},{value:"All",label:"All Grades"}]} />
                    <FormField label="Amount (ETB)" name="amount" type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: parseFloat(e.target.value)})} required />
                    <FormField label="Frequency" name="frequency" type="select" value={formData.frequency} onChange={(e) => setFormData({...formData, frequency: e.target.value})} required options={[{value:"one-time",label:"One-time"},{value:"monthly",label:"Monthly"},{value:"semester",label:"Per Semester"},{value:"annual",label:"Annual"}]} />
                    <FormField label="Status" name="isActive" type="select" value={formData.isActive.toString()} onChange={(e) => setFormData({...formData, isActive: e.target.value==="true"})} required options={[{value:"true",label:"Active"},{value:"false",label:"Inactive"}]} />
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={()=>{setIsDialogOpen(false);setEditingItem(null);}}>Cancel</Button>
                      <Button type="submit">{editingItem?"Update":"Create"}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            <DataTable
                data={mockFeeStructures.filter(f => f.name.toLowerCase().includes(search.toLowerCase()))}
                columns={feeColumns}
                keyExtractor={(row) => row.id}
                pagination={{
                  page: 1,
                  pageSize: 10,
                  total: mockFeeStructures.filter(f => f.name.toLowerCase().includes(search.toLowerCase())).length,
                  onPageChange: () => {},
                  onPageSizeChange: () => {},
                  pageSizeOptions: [10, 25, 50, 100],
                }}
                actions={(row) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingItem(row);
                        setFormData({ name: row.name, gradeLevel: row.gradeLevel, amount: row.amount, frequency: row.frequency, isActive: row.isActive });
                        setIsDialogOpen(true);
                      }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        if (confirm(`Delete ${row.name}?`)) toast("Deleted", { description: `${row.name} removed.` });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                emptyMessage="No fee structures found"
              />
          </div>
        </TabsContent>

        <TabsContent value="invoices">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search invoices..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
                <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2"/>Export</Button>
              </div>
            </div>
            <DataTable
                data={mockInvoices.filter(i => i.studentName.toLowerCase().includes(search.toLowerCase()) || i.invoiceNumber.toLowerCase().includes(search.toLowerCase()))}
                columns={invoiceColumns}
                keyExtractor={(row) => row.id}
                pagination={{
                  page: 1,
                  pageSize: 10,
                  total: mockInvoices.filter(i => i.studentName.toLowerCase().includes(search.toLowerCase()) || i.invoiceNumber.toLowerCase().includes(search.toLowerCase())).length,
                  onPageChange: () => {},
                  onPageSizeChange: () => {},
                  pageSizeOptions: [10, 25, 50, 100],
                }}
                actions={(row) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => {}}>
                      <FileText className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => {}}>
                      <CreditCard className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                emptyMessage="No invoices found"
              />
          </div>
        </TabsContent>

        <TabsContent value="payments">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 items-center justify-between">
              <div className="flex gap-2">
                <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" /><Input placeholder="Search payments..." value={search} onChange={(e)=>setSearch(e.target.value)} className="pl-10 w-64"/></div>
                <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2"/>Export</Button>
              </div>
            </div>
            <DataTable
                data={mockPayments.filter(p => p.studentName.toLowerCase().includes(search.toLowerCase()) || p.invoiceNumber.toLowerCase().includes(search.toLowerCase()))}
                columns={paymentColumns}
                keyExtractor={(row) => row.id}
                pagination={{
                  page: 1,
                  pageSize: 10,
                  total: mockPayments.filter(p => p.studentName.toLowerCase().includes(search.toLowerCase()) || p.invoiceNumber.toLowerCase().includes(search.toLowerCase())).length,
                  onPageChange: () => {},
                  onPageSizeChange: () => {},
                  pageSizeOptions: [10, 25, 50, 100],
                }}
                actions={(row) => (
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => {}}>
                      <Receipt className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                emptyMessage="No payments found"
              />
          </div>
        </TabsContent>

        <TabsContent value="discounts">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Discounts & Scholarships</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><Award className="h-8 w-8"/><span>Create Scholarship</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Sibling Discount</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Early Payment</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Merit Based</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><DollarSign className="h-8 w-8"/><span>Need Based</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>View All</span></Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="reports">
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold mb-4">Financial Reports</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><BarChart2 className="h-8 w-8"/><span>Revenue Report</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><BarChart2 className="h-8 w-8"/><span>Collection Report</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><BarChart2 className="h-8 w-8"/><span>Outstanding Balances</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Fee Structure Report</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Payment History</span></Button>
              <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2"><FileText className="h-8 w-8"/><span>Audit Trail</span></Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}