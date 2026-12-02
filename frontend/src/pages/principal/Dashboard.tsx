import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Users, GraduationCap, Award, DollarSign, TrendingUp, ClipboardList, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function PrincipalDashboard() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ["principal-dashboard"],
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
      title: "Total Staff",
      value: overview?.counts?.teachers || 0,
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Attendance Rate",
      value: `${overview?.attendance?.rate || 0}%`,
      icon: <Award className="h-6 w-6" />,
      color: "violet",
    },
    {
      title: "Revenue",
      value: `ETB ${(overview?.finance?.collectedAmount || 0).toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "amber",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Principal Dashboard"
        description="School-wide overview and key metrics"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/principal/approvals">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-green-600" />
            <span className="font-medium">Approval Queue</span>
            <span className="text-sm text-gray-500">Pending approvals</span>
          </Button>
        </Link>
        <Link to="/principal/reports">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Reports</span>
            <span className="text-sm text-gray-500">School analytics</span>
          </Button>
        </Link>
        <Link to="/principal/finance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Finance</span>
            <span className="text-sm text-gray-500">Financial approvals</span>
          </Button>
        </Link>
        <Link to="/principal/staff">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Staff Monitor</span>
            <span className="text-sm text-gray-500">Performance & attendance</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pending Approvals</h3>
          <EmptyState
            title="No pending approvals"
            description="Items requiring your approval will appear here"
            illustration="inbox"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Alerts</h3>
          <EmptyState
            title="No active alerts"
            description="System alerts will appear here"
            illustration="inbox"
          />
        </div>
      </div>
    </div>
  );
}