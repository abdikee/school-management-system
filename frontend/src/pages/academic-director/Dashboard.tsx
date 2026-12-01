import { useQuery } from "@tanstack/react-query";
import { reportsApi, academicApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { GraduationCap, ClipboardList, Award, FileText, Calendar, TrendingUp, Settings, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function AcademicDirectorDashboard() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ["academic-director-dashboard"],
    queryFn: () => reportsApi.getDashboardOverview(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const stats: Array<{ title: string; value: string | number; icon: React.ReactNode; color: "green" | "blue" | "amber" | "red" | "violet" | "pink" | "cyan" | "lime"; change?: number; changeLabel?: string }> = [
    {
      title: "Academic Years",
      value: overview?.counts?.students || 0, // placeholder
      icon: <Calendar className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Subjects",
      value: overview?.counts?.teachers || 0, // placeholder
      icon: <FileText className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Exams This Term",
      value: 0, // placeholder
      icon: <ClipboardList className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Results Pending",
      value: 0, // placeholder
      icon: <Award className="h-6 w-6" />,
      color: "red",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Director Dashboard"
        description="Academic configuration, examinations, and results oversight"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/academic-director/config">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Settings className="h-8 w-8 text-green-600" />
            <span className="font-medium">Academic Config</span>
            <span className="text-sm text-gray-500">Years, grades, subjects</span>
          </Button>
        </Link>
        <Link to="/academic-director/examinations">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Examinations</span>
            <span className="text-sm text-gray-500">Manage exams</span>
          </Button>
        </Link>
        <Link to="/academic-director/marks">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Marks Monitoring</span>
            <span className="text-sm text-gray-500">Track submissions</span>
          </Button>
        </Link>
        <Link to="/academic-director/results">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Results Approval</span>
            <span className="text-sm text-gray-500">Review & approve</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Marks Submission Status</h3>
          <EmptyState
            title="No pending marks"
            description="Teacher marks submissions will appear here"
            illustration="document"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Examinations</h3>
          <EmptyState
            title="No scheduled exams"
            description="Examination schedule will appear here"
            illustration="calendar"
          />
        </div>
      </div>
    </div>
  );
}