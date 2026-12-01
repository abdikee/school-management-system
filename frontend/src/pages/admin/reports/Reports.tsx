import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Users, GraduationCap, DollarSign, Calendar, BarChart2, PieChart, Download, Upload, Printer, Filter } from "lucide-react";

export function AdminReportsPage() {
  const [activeTab, setActiveTab] = useState("academic");

  const reportCategories = [
    { id: "academic", label: "Academic", icon: GraduationCap, color: "text-blue-600", reports: [
      { name: "Student Performance Report", description: "Individual and class-level academic performance", icon: BarChart2 },
      { name: "Grade Distribution Report", description: "Distribution of grades across subjects and classes", icon: PieChart },
      { name: "Assessment Results Summary", description: "Summary of quiz, exam, and assignment results", icon: FileText },
      { name: "Promotion Eligibility Report", description: "Students eligible for promotion to next grade", icon: GraduationCap },
      { name: "Subject-wise Analysis", description: "Performance analysis by subject", icon: BarChart2 },
      { name: "Teacher Performance Report", description: "Teacher effectiveness based on student outcomes", icon: Users },
    ]},
    { id: "attendance", label: "Attendance", icon: Calendar, color: "text-green-600", reports: [
      { name: "Daily Attendance Report", description: "Daily attendance for all classes", icon: Calendar },
      { name: "Monthly Attendance Summary", description: "Monthly attendance trends and patterns", icon: BarChart2 },
      { name: "Low Attendance Alerts", description: "Students with attendance below threshold", icon: Filter },
      { name: "Class Attendance Comparison", description: "Compare attendance across classes", icon: BarChart2 },
      { name: "Student Attendance History", description: "Individual student attendance records", icon: FileText },
      { name: "Term Attendance Report", description: "End-of-term attendance summary", icon: Calendar },
    ]},
    { id: "finance", label: "Finance", icon: DollarSign, color: "text-amber-600", reports: [
      { name: "Revenue Collection Report", description: "Total revenue collected by period", icon: DollarSign },
      { name: "Outstanding Balances Report", description: "Students with unpaid fees", icon: Filter },
      { name: "Fee Structure Report", description: "All fee structures and amounts", icon: FileText },
      { name: "Payment History Report", description: "Detailed payment transaction history", icon: FileText },
      { name: "Scholarship & Discount Report", description: "Summary of scholarships and discounts awarded", icon: PieChart },
      { name: "Financial Audit Trail", description: "Complete audit trail of financial transactions", icon: FileText },
    ]},
    { id: "enrollment", label: "Enrollment", icon: Users, color: "text-purple-600", reports: [
      { name: "Enrollment Statistics", description: "Current enrollment by grade, class, stream", icon: BarChart2 },
      { name: "Admission Applications", description: "New admission applications status", icon: FileText },
      { name: "Transfer & Withdrawal Report", description: "Student transfers and withdrawals", icon: Users },
      { name: "Guardian Contact List", description: "Emergency contacts for all students", icon: FileText },
      { name: "Class Size Report", description: "Current class sizes vs capacity", icon: BarChart2 },
      { name: "Demographics Report", description: "Student demographics breakdown", icon: PieChart },
    ]},
    { id: "custom", label: "Custom Reports", icon: FileText, color: "text-gray-600", reports: [
      { name: "Report Builder", description: "Create custom reports with drag-and-drop", icon: FileText },
      { name: "Saved Reports", description: "Access your saved custom reports", icon: FileText },
      { name: "Scheduled Reports", description: "Reports scheduled for automatic generation", icon: Calendar },
      { name: "Export Templates", description: "Manage export templates and formats", icon: Download },
    ]},
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Generate, view, and manage all system reports"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          {reportCategories.map(cat => (
            <TabsTrigger key={cat.id} value={cat.id}>
              <cat.icon className={`h-4 w-4 mr-2 ${cat.color}`} />
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {reportCategories.map(category => (
          <TabsContent key={category.id} value={category.id}>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {category.reports.map((report, index) => (
                <div key={index} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 hover:border-blue-500 dark:hover:border-blue-500 transition-colors cursor-pointer group">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-lg bg-gray-100 dark:bg-gray-800 ${category.color} group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 transition-colors`}>
                      <report.icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {report.name}
                      </h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{report.description}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                    <Button variant="outline" size="sm" className="flex-1">
                      <FileText className="h-4 w-4 mr-2" />
                      View
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      <Download className="h-4 w-4 mr-2" />
                      Export
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      <Printer className="h-4 w-4 mr-2" />
                      Print
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h3>
        <div className="grid gap-4 md:grid-cols-4">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
            <FileText className="h-8 w-8" />
            <span>Build Custom Report</span>
          </Button>
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
            <Calendar className="h-8 w-8" />
            <span>Schedule Report</span>
          </Button>
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
            <Upload className="h-8 w-8" />
            <span>Import Data</span>
          </Button>
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2">
            <Filter className="h-8 w-8" />
            <span>Advanced Filters</span>
          </Button>
        </div>
      </div>
    </div>
  );
}