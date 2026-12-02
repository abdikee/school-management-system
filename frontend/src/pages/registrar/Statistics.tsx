import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState } from "@/components/feedback/Feedback";
import { StatCard } from "@/components/charts/Charts";
import { usersApi, academicApi, reportsApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Users, UserCheck, ClipboardList, ArrowRightLeft, LogOut, GraduationCap } from "lucide-react";

export function RegistrarStatistics() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const { data: studentsData, isLoading: sLoading } = useQuery({
    queryKey: ["stats-students"],
    queryFn: () => usersApi.getStudents({ take: 1 }),
  });

  const { data: admissionsData, isLoading: aLoading } = useQuery({
    queryKey: ["stats-admissions"],
    queryFn: () => usersApi.getAdmissions({ take: 1 }),
  });

  const { data: submittedData } = useQuery({
    queryKey: ["stats-submitted"],
    queryFn: () => usersApi.getAdmissions({ status: "SUBMITTED", take: 1 }),
  });

  const { data: approvedData } = useQuery({
    queryKey: ["stats-approved"],
    queryFn: () => usersApi.getAdmissions({ status: "APPROVED", take: 1 }),
  });

  const { data: transferData } = useQuery({
    queryKey: ["stats-transfers"],
    queryFn: () => usersApi.getTransferRequests({ take: 1 }),
  });

  const { data: withdrawalData } = useQuery({
    queryKey: ["stats-withdrawals"],
    queryFn: () => usersApi.getWithdrawalRequests({ take: 1 }),
  });

  const { data: parentsData } = useQuery({
    queryKey: ["stats-parents"],
    queryFn: () => usersApi.getParents({ take: 1 }),
  });

  const { data: enrollmentData } = useQuery({
    queryKey: ["stats-enrollment"],
    queryFn: () => usersApi.getEnrollmentHistory({ take: 1 }),
  });

  const { data: gradeLevelsData } = useQuery({
    queryKey: ["grade-levels-stats", schoolId],
    queryFn: () => academicApi.getGradeLevels(schoolId),
    enabled: !!schoolId,
  });

  const isLoading = sLoading || aLoading;

  if (isLoading) return <LoadingState message="Loading statistics…" />;

  const stats = [
    { title: "Total Students", value: String(studentsData?.meta?.total ?? 0), icon: <Users className="h-6 w-6" />, color: "blue" as const },
    { title: "Total Guardians", value: String((parentsData as any)?.meta?.total ?? 0), icon: <UserCheck className="h-6 w-6" />, color: "green" as const },
    { title: "Total Applications", value: String(admissionsData?.total ?? 0), icon: <ClipboardList className="h-6 w-6" />, color: "violet" as const },
    { title: "Pending Review", value: String(submittedData?.total ?? 0), icon: <ClipboardList className="h-6 w-6" />, color: "amber" as const },
    { title: "Approved This Year", value: String(approvedData?.total ?? 0), icon: <GraduationCap className="h-6 w-6" />, color: "green" as const },
    { title: "Transfer Requests", value: String(transferData?.total ?? 0), icon: <ArrowRightLeft className="h-6 w-6" />, color: "blue" as const },
    { title: "Withdrawal Requests", value: String(withdrawalData?.total ?? 0), icon: <LogOut className="h-6 w-6" />, color: "red" as const },
    { title: "Enrollment Records", value: String(enrollmentData?.total ?? 0), icon: <Users className="h-6 w-6" />, color: "violet" as const },
  ];

  const gradeLevels = (gradeLevelsData as any)?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title="Registrar Statistics" description="Overview of admissions, enrollment, and student records" />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => <StatCard key={i} {...s} />)}
      </div>

      {gradeLevels.length > 0 && (
        <div className="rounded-lg border bg-white dark:bg-gray-900 p-6">
          <h3 className="text-lg font-semibold mb-4">Grade Levels</h3>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {gradeLevels.map((g: any) => (
              <div key={g.id} className="rounded-lg border p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">{g._count?.students ?? "—"}</p>
                <p className="text-sm text-gray-600 mt-1">{g.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border bg-white dark:bg-gray-900 p-6">
        <h3 className="text-lg font-semibold mb-4">Application Status Breakdown</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Submitted / Under Review", value: submittedData?.total ?? 0, color: "bg-blue-100 text-blue-800" },
            { label: "Approved", value: approvedData?.total ?? 0, color: "bg-green-100 text-green-800" },
            { label: "Total Applications", value: admissionsData?.total ?? 0, color: "bg-purple-100 text-purple-800" },          ].map((item, i) => (
            <div key={i} className={`rounded-lg p-4 ${item.color}`}>
              <p className="text-3xl font-bold">{item.value}</p>
              <p className="text-sm mt-1">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
