import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Users, ClipboardList, Calendar, DollarSign, TrendingUp, Award, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function HRDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Total Employees",
      value: 0,
      icon: <Users className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Attendance Rate",
      value: "0%",
      icon: <ClipboardList className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Pending Leave",
      value: 0,
      icon: <Calendar className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Payroll This Month",
      value: "ETB 0",
      icon: <DollarSign className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR Dashboard"
        description="Employee management, attendance, leave, and payroll"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/hr/employees">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-green-600" />
            <span className="font-medium">Employees</span>
            <span className="text-sm text-gray-500">Manage staff</span>
          </Button>
        </Link>
        <Link to="/hr/attendance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Attendance</span>
            <span className="text-sm text-gray-500">Staff attendance</span>
          </Button>
        </Link>
        <Link to="/hr/leave">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Calendar className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Leave</span>
            <span className="text-sm text-gray-500">Leave requests</span>
          </Button>
        </Link>
        <Link to="/hr/payroll">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Payroll</span>
            <span className="text-sm text-gray-500">Salary management</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pending Leave Requests</h3>
          <EmptyState
            title="No pending leave requests"
            description="Leave requests will appear here"
            illustration="inbox"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Hires</h3>
          <EmptyState
            title="No recent hires"
            description="New employees will appear here"
            illustration="users"
          />
        </div>
      </div>
    </div>
  );
}