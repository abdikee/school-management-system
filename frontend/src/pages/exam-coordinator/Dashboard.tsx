import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { ClipboardList, Calendar, Award, FileText, Settings, Users, TrendingUp, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function ExamCoordinatorDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Exams This Term",
      value: 0,
      icon: <ClipboardList className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Marks Pending",
      value: 0,
      icon: <Award className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Schedules Active",
      value: 0,
      icon: <Calendar className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Validation Status",
      value: "OK",
      icon: <AlertTriangle className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examination Coordinator Dashboard"
        description="Examination scheduling, marks monitoring, and validation"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/exam-coordinator/examinations">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-green-600" />
            <span className="font-medium">Examinations</span>
            <span className="text-sm text-gray-500">Manage exams</span>
          </Button>
        </Link>
        <Link to="/exam-coordinator/schedules">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Calendar className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Schedules</span>
            <span className="text-sm text-gray-500">Exam timetables</span>
          </Button>
        </Link>
        <Link to="/exam-coordinator/marks-status">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Marks Status</span>
            <span className="text-sm text-gray-500">Track submissions</span>
          </Button>
        </Link>
        <Link to="/exam-coordinator/validation">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <AlertTriangle className="h-8 w-8 text-red-600" />
            <span className="font-medium">Validation</span>
            <span className="text-sm text-gray-500">Verify completion</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Exams</h3>
          <EmptyState
            title="No scheduled exams"
            description="Examination schedule will appear here"
            illustration="calendar"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Marks Submission Status</h3>
          <EmptyState
            title="All marks submitted"
            description="Pending marks submissions will appear here"
            illustration="document"
          />
        </div>
      </div>
    </div>
  );
}