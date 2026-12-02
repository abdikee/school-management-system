import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Users, Award, ClipboardList, Calendar, MessageSquare, AlertTriangle, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function HomeroomTeacherDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Class Size",
      value: 0,
      icon: <Users className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Attendance Rate",
      value: "0%",
      icon: <Award className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Pending Referrals",
      value: 0,
      icon: <AlertTriangle className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Parent Messages",
      value: 0,
      icon: <MessageSquare className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Homeroom Teacher Dashboard"
        description="Class overview, attendance, and parent communication"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/homeroom-teacher/attendance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <ClipboardList className="h-8 w-8 text-green-600" />
            <span className="font-medium">Class Attendance</span>
            <span className="text-sm text-gray-500">Daily tracking</span>
          </Button>
        </Link>
        <Link to="/homeroom-teacher/performance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Performance</span>
            <span className="text-sm text-gray-500">Student progress</span>
          </Button>
        </Link>
        <Link to="/homeroom-teacher/comments">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Comments</span>
            <span className="text-sm text-gray-500">Student notes</span>
          </Button>
        </Link>
        <Link to="/homeroom-teacher/parents">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <MessageSquare className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Parents</span>
            <span className="text-sm text-gray-500">Communication</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Today's Attendance</h3>
          <EmptyState
            title="No attendance marked today"
            description="Mark attendance for your homeroom class"
            illustration="calendar"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Students Needing Attention</h3>
          <EmptyState
            title="All students on track"
            description="Students with low attendance or grades will appear here"
            illustration="inbox"
          />
        </div>
      </div>
    </div>
  );
}