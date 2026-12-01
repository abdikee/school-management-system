import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Edit } from "lucide-react";
import { Link } from "react-router-dom";

export function AcademicDirectorPromotionPolicies() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const { data: academicYears, isLoading, error } = useQuery({
    queryKey: ["promotion-policies-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const currentYear = (academicYears?.data ?? []).find((y: any) => y.isCurrent);
  const policy = (currentYear as any)?.promotionPolicies?.[0];

  if (isLoading) return <LoadingState message="Loading promotion policy..." />;
  if (error) return <ErrorState message="Failed to load promotion policy" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotion Policies"
        description="Minimum requirements for student promotion to the next grade"
        action={
          <Link to="/admin/academic-years">
            <Button variant="outline">
              <Edit className="h-4 w-4 mr-2" /> Edit Policy
            </Button>
          </Link>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {currentYear ? `${currentYear.name} Promotion Policy` : "Promotion Policy"}
        </h2>

        {!policy ? (
          <EmptyState
            title="No promotion policy configured"
            description="Configure a promotion policy in the academic year settings"
            illustration="document"
          />
        ) : (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Minimum Pass Mark
              </dt>
              <dd className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                {policy.minPassMark ?? 50}%
              </dd>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Subjects Required to Pass
              </dt>
              <dd className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                {policy.minSubjectsToPass ?? "All"}
              </dd>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Minimum Attendance
              </dt>
              <dd className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                {policy.minAttendancePercent ?? 75}%
              </dd>
            </div>
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">
                Max Subjects to Fail
              </dt>
              <dd className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
                {policy.maxFailedSubjects ?? 1}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
