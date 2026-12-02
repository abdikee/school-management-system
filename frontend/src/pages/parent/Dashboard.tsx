import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Users, Award, Calendar, DollarSign, FileText, BookOpen, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function ParentDashboard() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["parent-dashboard"],
    queryFn: () => reportsApi.getParentDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const childrenCount = dashboard?.children?.length || 0;

  const stats: StatCardProps[] = [
    {
      title: "Linked Children",
      value: childrenCount,
      icon: <Users className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Avg Attendance",
      value: dashboard?.children?.length > 0
        ? `${Math.round(dashboard.children.reduce((sum: number, c: any) => sum + c.attendance.rate, 0) / dashboard.children.length)}%`
        : "0%",
      icon: <Award className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Avg Grade",
      value: dashboard?.children?.length > 0
        ? `${Math.round(dashboard.children.reduce((sum: number, c: any) => sum + c.grades.overall, 0) / dashboard.children.length)}%`
        : "0%",
      icon: <ClipboardList className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Dashboard"
        description="Overview of your children's academic progress"
      />

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      {dashboard?.children && dashboard.children.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {dashboard.children.map((child: any, index: number) => (
            <Link key={child.id || index} to={`/parent/children/${child.studentId || child.id}`} className="block">
              <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4 hover:border-green-300 dark:hover:border-green-600 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <span className="text-green-700 dark:text-green-300 font-medium text-lg">
                      {child.student?.firstName?.[0] || "S"}{child.student?.lastName?.[0] || "T"}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white truncate">
                      {child.student?.firstName} {child.student?.lastName}
                    </p>
                    <p className="text-sm text-gray-500">{child.class?.name || "No class assigned"}</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-green-600">{child.attendance.rate}%</p>
                    <p className="text-xs text-gray-500">Attendance</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-blue-600">{child.grades.overall}%</p>
                    <p className="text-xs text-gray-500">Avg Grade</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-amber-600">{child.fees.pendingInvoices}</p>
                    <p className="text-xs text-gray-500">Pending Fees</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/parent/children">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-green-600" />
            <span className="font-medium">My Children</span>
            <span className="text-sm text-gray-500">View all children</span>
          </Button>
        </Link>
        <Link to="/parent/attendance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Calendar className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Attendance</span>
            <span className="text-sm text-gray-500">View records</span>
          </Button>
        </Link>
        <Link to="/parent/results">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Results</span>
            <span className="text-sm text-gray-500">Academic performance</span>
          </Button>
        </Link>
        <Link to="/parent/fees">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Fees</span>
            <span className="text-sm text-gray-500">Payments & balance</span>
          </Button>
        </Link>
      </div>
    </div>
  );
}