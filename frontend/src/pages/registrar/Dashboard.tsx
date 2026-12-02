import { useQuery } from "@tanstack/react-query";
import { reportsApi, usersApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { UserPlus, Users, GraduationCap, FileText, Calendar, ClipboardList, TrendingUp, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function RegistrarDashboard() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ["registrar-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const stats: StatCardProps[] = [
    {
      title: "Total Students",
      value: overview?.counts?.students || 0,
      icon: <GraduationCap className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Pending Admissions",
      value: 0, // placeholder
      icon: <UserPlus className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Enrolled This Year",
      value: overview?.counts?.students || 0, // placeholder
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Transfers/Withdrawals",
      value: 0, // placeholder
      icon: <ClipboardList className="h-6 w-6" />,
      color: "red",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registrar Dashboard"
        description="Student admissions, enrollment, and records management"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/registrar/admissions">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <UserPlus className="h-8 w-8 text-green-600" />
            <span className="font-medium">Admissions</span>
            <span className="text-sm text-gray-500">Review applications</span>
          </Button>
        </Link>
        <Link to="/registrar/students">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <GraduationCap className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Students</span>
            <span className="text-sm text-gray-500">Manage records</span>
          </Button>
        </Link>
        <Link to="/registrar/enrollment">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Enrollment</span>
            <span className="text-sm text-gray-500">Class assignments</span>
          </Button>
        </Link>
        <Link to="/registrar/guardians">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Guardians</span>
            <span className="text-sm text-gray-500">Manage relationships</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pending Admissions</h3>
          <EmptyState
            title="No pending applications"
            description="New admission applications will appear here"
            illustration="inbox"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Enrollments</h3>
          <EmptyState
            title="No recent enrollments"
            description="New student enrollments will appear here"
            illustration="users"
          />
        </div>
      </div>
    </div>
  );
}