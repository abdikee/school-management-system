import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/charts/Charts";
import { LoadingState, EmptyState, ErrorState } from "@/components/feedback/Feedback";
import { Users, GraduationCap, Award, DollarSign, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function AdminDashboard() {
  const { data: overview, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) return <LoadingState message="Loading dashboard..." />;
  if (error || !overview) return <ErrorState message="Could not load school metrics." onRetry={() => void refetch()} />;

  const stats: Array<{ title: string; value: string | number; icon: React.ReactNode; color: "green" | "blue" | "amber" | "red" | "violet" | "pink" | "cyan" | "lime"; change?: number; changeLabel?: string }> = [
    {
      title: "Total Students",
      value: overview?.counts?.students || 0,
      icon: <GraduationCap className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Total Teachers",
      value: overview?.counts?.teachers || 0,
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Total Classes",
      value: overview?.counts?.classes || 0,
      icon: <Award className="h-6 w-6" />,
      color: "violet",
    },
    {
      title: "Revenue This Month",
      value: `ETB ${(overview?.finance?.collectedAmount || 0).toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "amber",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Overview of school metrics and key indicators"
        action={<Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>{isFetching ? "Refreshing…" : "Refresh"}</Button>}
      />

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/users">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-green-600" />
            <span className="font-medium">User Management</span>
            <span className="text-sm text-gray-500">Manage users & roles</span>
          </Button>
        </Link>
        <Link to="/admin/academic/years">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <GraduationCap className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Academic Config</span>
            <span className="text-sm text-gray-500">Years, semesters, grades</span>
          </Button>
        </Link>
        <Link to="/admin/finance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Finance</span>
            <span className="text-sm text-gray-500">Fees, invoices, payments</span>
          </Button>
        </Link>
        <Link to="/admin/reports">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Reports</span>
            <span className="text-sm text-gray-500">Analytics & exports</span>
          </Button>
        </Link>
      </div>

      {/* Recent Activity */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Activity</h3>
        {overview.recentEnrollments?.length ? (
          <div className="space-y-3">
            {overview.recentEnrollments.slice(0, 5).map((enrollment: any, index: number) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <GraduationCap className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{enrollment.user?.firstName} {enrollment.user?.lastName}</p>
                    <p className="text-sm text-gray-500">{enrollment.class?.name || "No class assigned"} · Enrolled</p>
                  </div>
                </div>
                <time className="text-sm text-gray-500" dateTime={enrollment.enrollmentDate}>{new Date(enrollment.enrollmentDate).toLocaleDateString()}</time>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No recent activity"
            description="Activity will appear here as users interact with the system"
            illustration="inbox"
          />
        )}
      </div>
    </div>
  );
}
