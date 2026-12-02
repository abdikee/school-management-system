import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Award, ClipboardList, Calendar, DollarSign, FileText, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function StudentDashboard() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: () => reportsApi.getStudentDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const stats: StatCardProps[] = [
    {
      title: "Attendance Rate",
      value: `${dashboard?.attendance?.rate || 0}%`,
      icon: <Award className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Overall Grade",
      value: `${dashboard?.grades?.overall || 0}%`,
      icon: <ClipboardList className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Pending Fees",
      value: `ETB ${(dashboard?.fees?.pendingInvoices || 0).toLocaleString()}`,
      icon: <DollarSign className="h-6 w-6" />,
      color: "amber",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Dashboard"
        description="Your academic overview and upcoming activities"
      />

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/student/timetable">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Calendar className="h-8 w-8 text-green-600" />
            <span className="font-medium">Timetable</span>
            <span className="text-sm text-gray-500">View schedule</span>
          </Button>
        </Link>
        <Link to="/student/assignments">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Assignments</span>
            <span className="text-sm text-gray-500">View & submit</span>
          </Button>
        </Link>
        <Link to="/student/results">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Results</span>
            <span className="text-sm text-gray-500">View grades</span>
          </Button>
        </Link>
        <Link to="/student/fees">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Fees</span>
            <span className="text-sm text-gray-500">Payments & balance</span>
          </Button>
        </Link>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Exams</h3>
        <EmptyState
          title="No upcoming exams"
          description="Your exam schedule will appear here"
          illustration="calendar"
        />
      </div>
    </div>
  );
}