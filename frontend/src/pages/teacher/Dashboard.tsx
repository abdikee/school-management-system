import { useQuery } from "@tanstack/react-query";
import { reportsApi } from "@/services/api";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Users, ClipboardList, Award, FileText, Calendar, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function TeacherDashboard() {
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["teacher-dashboard"],
    queryFn: () => reportsApi.getTeacherDashboard(),
    staleTime: 2 * 60 * 1000,
  });

  if (isLoading) {
    return <LoadingState message="Loading dashboard..." />;
  }

  const stats: StatCardProps[] = [
    {
      title: "My Students",
      value: dashboard?.counts?.students || 0,
      icon: <Users className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "My Classes",
      value: dashboard?.counts?.classes || 0,
      icon: <ClipboardList className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Attendance Rate",
      value: `${dashboard?.attendance?.rate || 0}%`,
      icon: <Award className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Dashboard"
        description="Overview of your classes, students, and upcoming tasks"
      />

      <div className="grid gap-4 md:grid-cols-3">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/teacher/classes">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-green-600" />
            <span className="font-medium">My Classes</span>
            <span className="text-sm text-gray-500">View assigned classes</span>
          </Button>
        </Link>
        <Link to="/teacher/attendance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Attendance</span>
            <span className="text-sm text-gray-500">Mark attendance</span>
          </Button>
        </Link>
        <Link to="/teacher/marks">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Marks Entry</span>
            <span className="text-sm text-gray-500">Enter student grades</span>
          </Button>
        </Link>
        <Link to="/teacher/assignments">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Assignments</span>
            <span className="text-sm text-gray-500">Create & manage</span>
          </Button>
        </Link>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Today's Schedule</h3>
        <EmptyState
          title="No classes scheduled today"
          description="Your timetable will appear here"
          illustration="calendar"
        />
      </div>
    </div>
  );
}