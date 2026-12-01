import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, EmptyState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { academicApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Edit } from "lucide-react";
import { Link } from "react-router-dom";

interface GradeBoundary {
  letter: string;
  min: number;
  max: number;
  gpa: number;
}

const DEFAULT_BOUNDARIES: GradeBoundary[] = [
  { letter: "A+", min: 95, max: 100, gpa: 4.0 },
  { letter: "A", min: 90, max: 94, gpa: 4.0 },
  { letter: "B+", min: 85, max: 89, gpa: 3.5 },
  { letter: "B", min: 80, max: 84, gpa: 3.0 },
  { letter: "C+", min: 75, max: 79, gpa: 2.5 },
  { letter: "C", min: 70, max: 74, gpa: 2.0 },
  { letter: "D", min: 50, max: 69, gpa: 1.0 },
  { letter: "F", min: 0, max: 49, gpa: 0.0 },
];

export function AcademicDirectorGradingPolicies() {
  const { user } = useAuth();
  const schoolId = (user as any)?.schoolId ?? "";

  const { data: academicYears, isLoading, error } = useQuery({
    queryKey: ["grading-policies-years", schoolId],
    queryFn: () => academicApi.getAcademicYears(schoolId),
    enabled: !!schoolId,
  });

  const currentYear = (academicYears?.data ?? []).find((y: any) => y.isCurrent);
  const gradingPolicy = (currentYear as any)?.gradingPolicies?.[0];
  const boundaries: GradeBoundary[] =
    (gradingPolicy?.bands ?? []).length > 0 ? gradingPolicy.bands : DEFAULT_BOUNDARIES;

  if (isLoading) return <LoadingState message="Loading grading policy..." />;
  if (error) return <ErrorState message="Failed to load grading policy" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grading Policies"
        description="Current grading boundaries and letter grade mapping"
        action={
          <Link to="/admin/academic-years">
            <Button variant="outline">
              <Edit className="h-4 w-4 mr-2" /> Edit Policy
            </Button>
          </Link>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
          {currentYear ? `${currentYear.name} Grading Policy` : "Default Grading Scale"}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          Ethiopian HSMIS standard grading boundaries (Grades 9–12)
        </p>

        {boundaries.length === 0 ? (
          <EmptyState
            title="No grading policy configured"
            description="Configure a grading policy in the academic year settings"
            illustration="document"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left py-3 px-4 font-semibold text-gray-600 dark:text-gray-300">
                    Letter Grade
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-600 dark:text-gray-300">
                    Score Range
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-600 dark:text-gray-300">
                    GPA Points
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {boundaries.map((b) => (
                  <tr key={b.letter} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="py-3 px-4 font-bold text-gray-900 dark:text-white">{b.letter}</td>
                    <td className="py-3 px-4 text-gray-700 dark:text-gray-300">
                      {b.min} – {b.max}
                    </td>
                    <td className="py-3 px-4 text-gray-700 dark:text-gray-300">{b.gpa.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
