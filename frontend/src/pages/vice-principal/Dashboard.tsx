import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { AlertTriangle, ClipboardList, Users, Award, Calendar, FileText, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function VicePrincipalDashboard() {
  const stats = [
    {
      title: "Discipline Cases",
      value: 0,
      icon: <AlertTriangle className="h-6 w-6" />,
      color: "red",
    },
    {
      title: "Attendance Issues",
      value: 0,
      icon: <ClipboardList className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Pending Approvals",
      value: 0,
      icon: <FileText className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Students Monitored",
      value: 0,
      icon: <Users className="h-6 w-6" />,
      color: "green",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vice Principal Dashboard"
        description="Discipline management, attendance monitoring, and delegated approvals"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/vice-principal/discipline">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <AlertTriangle className="h-8 w-8 text-red-600" />
            <span className="font-medium">Discipline</span>
            <span className="text-sm text-gray-500">Manage cases</span>
          </Button>
        </Link>
        <Link to="/vice-principal/attendance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Attendance</span>
            <span className="text-sm text-gray-500">Monitor attendance</span>
          </Button>
        </Link>
        <Link to="/vice-principal/approvals">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Approvals</span>
            <span className="text-sm text-gray-500">Delegated approvals</span>
          </Button>
        </Link>
        <Link to="/principal/students">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-green-600" />
            <span className="font-medium">Students</span>
            <span className="text-sm text-gray-500">Monitor students</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Discipline Cases</h3>
          <EmptyState
            title="No recent cases"
            description="Discipline cases will appear here"
            illustration="alert"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Low Attendance Alerts</h3>
          <EmptyState
            title="No attendance alerts"
            description="Students with low attendance will appear here"
            illustration="calendar"
          />
        </div>
      </div>
    </div>
  );
}